/* 作品の自動取り込み。GitHub Actions(.github/workflows/auto-import.yml)から動く。

     1. Instagram の投稿と、Slack に届いた作品を読む
     2. 何を載せるか決める（lib/plan.mjs）
     3. 写真を用意し、地図のデータに足す
     4. Slack の投稿に、進み具合の絵文字を付ける

   実行の記録（ログ）は誰でも読める。公開前の作品については、番号しか書かない。 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "./config.mjs";
import { loadApp } from "./lib/app.mjs";
import { agree, numbersIn, readWork } from "./lib/caption.mjs";
import * as instagram from "./lib/instagram.mjs";
import { ConnectionError, request } from "./lib/net.mjs";
import { compare, isSamePicture, sketch, toMapJpeg } from "./lib/photo.mjs";
import { REASONS, bodyOf, highest, planOfficial, planSlack } from "./lib/plan.mjs";
import { Repo } from "./lib/repo.mjs";
import { Slack, findWorks } from "./lib/slack.mjs";
import { STATE, fingerprint, newState, seal, unseal } from "./lib/state.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DAY = 24 * 60 * 60 * 1000;
const env = process.env;
const now = Number(env.TEST_NOW) || Date.now();
const mode = /確認/.test(env.MODE || "") ? "check" : /過去/.test(env.MODE || "") ? "backfill" : "import";

const app = loadApp(path.join(ROOT, "app.js"));
const repo = new Repo(ROOT, app.BRANCH);
const read = (text) => readWork(text, app, config.bounds);
const size = { maxSide: app.MAX_SIDE, quality: Math.round(app.JPEG_Q * 100) };
const site = `https://${app.REPO.split("/")[0]}.github.io/${app.REPO.split("/")[1]}/`;

/* ---- 記録 ---- */

const lines = [];
const broken = []; /* 人が直さないと動かない失敗 */
const later = []; /* 次の回にやり直せる失敗 */

function say(line = "") {
  lines.push(line);
  console.log(line.replace(/^#+ /, "\n■ ").replace(/\*\*/g, ""));
}
function sayList(title, list) {
  if (!list.length) return;
  say(`### ${title}（${list.length}件）`);
  list.forEach((x) => say(`- ${x}`));
  say();
}
const numbers = (list) => [...new Set(list)].map((n) => `No.${n}`).join("、");
const day = (at) => new Date(Date.parse(at) + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "/");
const mask = (text) => { if (text && env.GITHUB_ACTIONS === "true") console.log(`::add-mask::${text}`); };

/* つながらないだけなら次の回に任せ、鍵や権限の問題なら知らせる */
function note(who, e) {
  (e instanceof ConnectionError ? broken : later).push(`${who}: ${e.message}`);
  return null;
}

/* ---- 読む ---- */

async function openInstagram(state, rows) {
  const secret = env.INSTAGRAM_TOKEN?.trim();
  if (!secret) return null;
  const key = fingerprint(secret);
  if (state.instagram?.key !== key) state.instagram = { key, renewedAt: new Date(now).toISOString(), token: null };
  const id = (env.INSTAGRAM_ID || "").replace(/\D/g, "");
  const token = (state.instagram.token && unseal(state.instagram.token, secret)) || secret;
  mask(token);

  let account;
  try {
    account = await instagram.connect(token, id);
  } catch (e) {
    /* 延ばした鍵が使えなくなっていたら、登録されている鍵でやり直す */
    if (!(e instanceof ConnectionError) || token === secret) throw e;
    state.instagram.token = null;
    account = await instagram.connect(secret, id);
  }

  /* 延ばす必要のない鍵でも、控えの日付は週に1回書き換える。
     GitHub は、60日のあいだ何も更新がないと定期実行を止めてしまうため。 */
  if (mode !== "check" && now - Date.parse(state.instagram.renewedAt) >= 7 * DAY) {
    try {
      account.token = await instagram.renew(account.token);
      mask(account.token);
      state.instagram = { key, renewedAt: new Date(now).toISOString(), token: account.token === secret ? null : seal(account.token, secret) };
    } catch (e) {
      later.push(`Instagram の鍵の期限を延ばせませんでした（${e.message}）`);
    }
  }

  /* 新しい作品がなく、もう載せた作品の並ぶところまで来たら、そこで読むのをやめる */
  const seen = new Set(rows.flatMap((p) => numbersIn(bodyOf(p))));
  const isDone = (n) => n <= state.baseline || seen.has(n) || !!state.works[n];
  const reached = (page) => { const all = page.flatMap((p) => numbersIn(p.caption)); return all.length > 0 && all.every(isDone); };
  const posts = await instagram.readPosts(account, (page) => mode === "import" && reached(page));
  return { name: account.name, posts };
}

async function openSlack(state, rows) {
  const token = env.SLACK_TOKEN?.trim();
  if (!token) return null;
  const slack = new Slack(token, config.marks);
  await slack.connect();
  const messages = await slack.read(now - config.slackDays * DAY);
  const items = findWorks(messages, config.marks);
  for (const item of items) {
    const waiting = (item.n > state.baseline || item.publish) && !item.skip
      && !rows.some((p) => numbersIn(bodyOf(p)).includes(item.n) && agree(bodyOf(p), item.text));
    if (item.replies && waiting) await slack.readThread(item);
  }
  return { slack, messages, items };
}

/* ---- 写真 ---- */

/* Instagram に出た写真と同じ1枚を Slack から探す。番号ではなく絵で確かめるので、
   番号が付け替えられても、まだ公開していない写真を載せることはない。 */
async function findOriginal(photo, { slack, messages, items }, partner) {
  const face = await sketch(photo);
  const first = partner?.photos || [];
  const all = [...messages.flatMap((m) => m.images), ...items.flatMap((i) => i.photos)].reverse();
  const rest = [...new Map(all.map((x) => [x.id, x])).values()].filter((x) => !first.some((f) => f.id === x.id));
  const lookAt = async (image) => {
    if (!slack.cache.has(image.id)) {
      slack.cache.set(image.id, slack.download(image.small).then(sketch).catch((e) => { if (e instanceof ConnectionError) throw e; return null; }));
    }
    const other = await slack.cache.get(image.id);
    return other && { image, ...compare(face, other) };
  };
  for (const pool of [first, rest]) {
    const hits = [];
    for (let i = 0; i < pool.length; i += 6) hits.push(...await Promise.all(pool.slice(i, i + 6).map(lookAt)));
    const best = hits.filter((h) => h && isSamePicture(h)).sort((a, b) => b.score - a.score)[0];
    if (best) return best.image;
  }
  return null;
}

/* 原寸を開けない形式（HEIC など）なら、Slack が作った大きめの控えを使う */
async function fromSlack(slack, image) {
  try {
    return await toMapJpeg(await slack.download(image.url), size);
  } catch (e) {
    if (e instanceof ConnectionError || !image.large) throw e;
    return toMapJpeg(await slack.download(image.large), size);
  }
}

async function officialShots(entry, feed) {
  const shots = [];
  for (const url of entry.photos) {
    const photo = await instagram.download(url);
    const shot = await toMapJpeg(photo, size);
    const image = feed && config.preferSlackPhoto
      ? await findOriginal(photo, feed, entry.partner).catch((e) => note("Slack", e)) : null;
    const original = image && await fromSlack(feed.slack, image).catch((e) => note("Slack", e));
    const better = original && Math.max(original.width, original.height) >= 0.9 * Math.max(shot.width, shot.height);
    shots.push(better ? { ...original, image } : { ...shot, image });
  }
  return shots;
}

/* ---- 載せる形にする ---- */

function makeSpot({ id, n, at, work }, shots) {
  const files = {};
  const photos = shots.map((shot, i) => {
    const file = `${app.MEDIA}/${now}-${id}-${i + 1}-archive-${n}.jpg`;
    files[file] = shot.data;
    return { src: `https://raw.githubusercontent.com/${app.REPO}/${app.BRANCH}/${file}?v=${now}`, alt: `Archive ${n}`, path: file };
  });
  const title = work.title || `Archive ${n}`;
  const municipality = app.inferMunicipality([title, work.body, work.locationText].join("\n"), work.lat, work.lng);
  const spot = {
    id,
    createdAt: at,
    updatedAt: at,
    title: app.titleObj(title, work.body),
    description: app.bodyObj(work.body),
    municipality,
    group: municipality.ja,
    locationText: work.locationText,
    lat: work.lat,
    lng: work.lng,
    photos,
  };
  return { spot: JSON.parse(JSON.stringify(spot)), files };
}

/* 新しい順の並びを崩さずに差し込む */
function insert(rows, spot) {
  const at = (p) => Date.parse(p.updatedAt || p.createdAt || "") || 0;
  const i = rows.findIndex((p) => at(p) <= at(spot));
  return i < 0 ? [...rows, spot] : [...rows.slice(0, i), spot, ...rows.slice(i)];
}

/* ---- 書き込む ---- */

async function save(made, state, before) {
  let landed = [];
  const message = made.length ? `Add ${made.map((m) => `No.${m.n}`).join(", ")} from ${[...new Set(made.map((m) => m.from))].join(" and ")}` : "Update the auto-import record";
  const sha = await repo.commit(message, () => {
    let rows = JSON.parse(repo.read(app.DATA));
    const next = structuredClone(state);
    const files = {};
    landed = [];
    for (const m of made) {
      const old = rows.find((p) => p.id === m.spot.id);
      if (m.align !== undefined) {
        if (!old || fingerprint(old) !== m.print) continue; /* その間に手で直された */
        rows = insert(rows.filter((p) => p !== old), m.spot);
        delete next.works[m.align];
      } else {
        if (old || rows.some((p) => numbersIn(bodyOf(p)).includes(m.n) && agree(bodyOf(p), bodyOf(m.spot)))) continue; /* その間に手で載せられた */
        rows = insert(rows, m.spot);
      }
      Object.assign(files, m.files);
      next.works[m.n] = m.record;
      landed.push(m);
    }
    if (landed.length) {
      files[app.DATA] = `${JSON.stringify(rows, null, 2)}\n`;
      for (const [file, text] of app.feedFiles(rows, site)) files[file] = text;
    }
    const record = `${JSON.stringify(next, null, 2)}\n`;
    if (record !== before) files[STATE] = record;
    return Object.keys(files).length ? files : null;
  });
  return { sha, landed };
}

/* 写真とデータはそのまま読まれるが、feed.xml と sitemap.xml はサイトの作り直しで反映される。
   Actions からの書き込みでは作り直しが始まらないことがあるので、頼んでおく。 */
async function rebuildSite() {
  if (!env.GITHUB_TOKEN) return;
  const url = `${env.GITHUB_API_URL || "https://api.github.com"}/repos/${app.REPO}/pages/builds`;
  await request("GitHub", url, { method: "POST", headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" } }).catch(() => null);
}

/* ---- Slack に返す ---- */

const HOW_PLACE = "Google マップで場所を長押しすると出る数字（例: 37.1234, 136.5678）を、このスレッドに返信してください。次の確認（30分おき）で載せます。";
const HOW = {
  place: HOW_PLACE,
  far: `${HOW_PLACE} 範囲の外で正しいときは、地図の編集画面から手で載せてください。`,
  photo: "このスレッドに写真を送ってください。次の確認（30分おき）で載せます。",
  pair: "本文と写真を1作品ずつ、1つの投稿にまとめて送り直してください。",
  taken: "番号を確かめてください。正しければ、地図の編集画面から手で載せてください。",
};

async function answer(feed, slackPlan, official) {
  const { slack, items } = feed;
  const byMessage = new Map();
  for (const item of items) {
    const trouble = official.problems.find((p) => p.partner?.key === item.key) || slackPlan.problems.find((p) => p.item?.key === item.key);
    const status = trouble ? "trouble" : slackPlan.status.get(item.key);
    if (!status) continue;
    const key = `${item.channel}:${item.ts}`;
    const group = byMessage.get(key) || { message: item.message, states: new Set(), troubles: [] };
    group.states.add(status);
    if (trouble) group.troubles.push(trouble);
    byMessage.set(key, group);
  }
  for (const { message, states, troubles } of byMessage.values()) {
    const state = ["trouble", "waiting", "done", "none"].find((s) => states.has(s));
    /* 知らせるのは最初の1回だけ。⚠️ が付いているあいだは黙っている */
    if (state === "trouble" && !message.mine.has(config.marks.trouble)) {
      const text = troubles.map((t) => `No.${t.n} を地図に載せられません。${REASONS[t.reason]}。${HOW[t.reason]}`).join("\n");
      await slack.say(message.channel, text, message.ts);
    }
    await slack.setMark(message, state);
  }
}

/* ---- 全体の流れ ---- */

async function main() {
  if (mode !== "check" && env.GITHUB_ACTIONS !== "true") {
    throw new Error("手元の作業を消さないよう、GitHub Actions の外では「確認だけ」しか動きません（MODE=確認）");
  }
  const rows = JSON.parse(repo.read(app.DATA));
  const before = repo.read(STATE);
  const state = before ? JSON.parse(before) : newState(highest(rows), now);

  const ig = await openInstagram(state, rows).catch((e) => note("Instagram", e));
  let slackDown = false;
  const feed = await openSlack(state, rows).catch((e) => { slackDown = !(e instanceof ConnectionError); return note("Slack", e); });
  const items = feed?.items || [];
  const official = planOfficial({ rows, state, posts: ig?.posts || [], items, backfill: mode === "backfill", read });

  if (mode === "check") return check({ rows, state, before, ig, feed, official });

  /* Slack が一時的に読めないときは待つ。載せないでほしいという印や、原寸の写真を見落とすため */
  if (slackDown) Object.assign(official, { add: [], align: [] });

  const made = [];
  for (const entry of [...official.add, ...official.align.filter((a) => !a.keep)]) {
    try {
      const shots = await officialShots(entry, feed);
      const { spot, files } = makeSpot(entry, shots);
      const used = shots.map((s) => s.image?.id);
      const origin = items.filter((i) => i === entry.partner || (i.sure && i.photos.some((p) => used.includes(p.id))));
      if (origin.some((i) => i.skip)) continue; /* 番号は違うが、絵が「載せない」と言われたもの */
      const was = entry.was === undefined ? null : state.works[entry.was];
      const slack = [...new Set([...(was?.slack || []), ...origin.map((i) => fingerprint(i.key))])];
      made.push({ ...entry, spot, files, from: "Instagram", align: entry.was, print: was?.print,
        source: shots.every((s) => s.image) ? "Slack の原寸" : "Instagram",
        record: { id: entry.id, from: was ? "slack" : "instagram", ...(was && { official: entry.post }), ...(slack.length && { slack }) } });
    } catch (e) {
      note(`No.${entry.n}`, e);
    }
  }
  for (const a of official.align.filter((x) => x.keep)) {
    state.works[a.n] = { ...state.works[a.was], official: a.post };
    if (a.was !== a.n) delete state.works[a.was];
  }

  const works = { ...state.works, ...Object.fromEntries(made.map((m) => [m.n, m.record])) };
  const rowsNow = [...rows.filter((p) => !made.some((m) => m.id === p.id)), ...made.map((m) => m.spot)];
  const slackPlan = planSlack({ rows: rowsNow, state, works, items, now, timing: config.slackTiming, read });
  for (const entry of slackPlan.add) {
    try {
      const shots = [];
      for (const image of entry.item.photos) shots.push(await fromSlack(feed.slack, image));
      const { spot, files } = makeSpot(entry, shots);
      made.push({ ...entry, spot, files, from: "Slack", source: "Slack の原寸",
        record: { id: entry.id, from: "slack", print: fingerprint(spot), slack: [fingerprint(entry.item.key)] } });
    } catch (e) {
      slackPlan.status.delete(entry.item.key);
      note(`No.${entry.n}`, e);
    }
  }

  /* Slack に元の投稿がない作品の相談と、Instagram の鍵切れは、チャンネルに1回だけ知らせる */
  const news = [];
  if (feed?.slack.channels.length) {
    const first = (key) => {
      const fresh = !state.told[key];
      if (fresh) state.told[key] = new Date(now).toISOString();
      return fresh;
    };
    const lost = official.problems.filter((p) => !p.partner && first(`${p.id}:${p.reason}`));
    if (lost.length) {
      news.push(["Instagram に出た次の作品を、地図に載せられません。", ...lost.map((p) => `・No.${p.n} ${REASONS[p.reason]}`),
        "Instagram の本文を直すか、地図の編集画面から手で載せてください。"].join("\n"));
    }
    const cut = broken.find((b) => b.startsWith("Instagram:"));
    if (cut && first("instagram-key")) news.push(`地図の自動取り込みが止まっています。${cut.slice(11)}`);
    if (ig) delete state.told["instagram-key"];
  }

  const { sha, landed } = await save(made, state, before);
  if (sha && landed.length) await rebuildSite();
  if (feed) {
    try {
      await answer(feed, slackPlan, official);
      for (const text of news) await feed.slack.say(items.at(-1)?.channel || feed.slack.channels[0], text);
    } catch (e) {
      note("Slack", e);
    }
  }

  say(landed.length ? `## 地図に ${landed.length} 件を反映しました` : "## 新しく載せる作品はありませんでした");
  say();
  sayList("載せた作品", landed.map((m) => `No.${m.n} ${m.spot.title.ja}（${m.align !== undefined ? "公式の内容にそろえた" : m.from === "Slack" ? "Slack から先に公開" : `Instagram ${day(m.at)}`}・写真: ${m.source}）`));
  sayRest(state, official, slackPlan);
}

function sayRest(state, official, slackPlan) {
  sayList("確認が要る作品", [...official.problems, ...slackPlan.problems].map((p) => `No.${p.n} ${REASONS[p.reason]}`));
  if (slackPlan.waiting.length) say(`Slack に届いていて、Instagram に出るのを待っている作品: ${numbers(slackPlan.waiting.map((i) => i.n))}\n`);
  if (official.missing.length) say(`Instagram にあって地図にない過去の作品: ${numbers(official.missing)}（「過去の抜けもまとめて取り込む」で載せられます）\n`);
}

/* つながり方と、次に載る作品だけを見せる。地図も Slack も変えない */
async function check({ rows, state, before, ig, feed, official }) {
  say("## 確認の結果（地図は変わっていません）");
  say();
  if (ig) {
    const read = ig.posts.filter((p) => p.caption);
    const numbered = ig.posts.filter((p) => numbersIn(p.caption).length);
    say(`**Instagram** つながりました（@${ig.name}）。投稿 ${ig.posts.length} 件のうち、Archive 番号のあるもの ${numbered.length} 件`);
    if (ig.posts.length && !read.length) broken.push("Instagram: 投稿の本文が1件も読めません。番号と座標を読めないので、取り込めません。");
    const shot = ig.posts.find((p) => p.photos.length);
    if (shot) await instagram.download(shot.photos[0]).catch((e) => note("Instagram", e));
  } else if (!env.INSTAGRAM_TOKEN?.trim()) {
    say("**Instagram** 鍵が登録されていません（INSTAGRAM_TOKEN）");
  }
  if (feed) {
    const { channels } = feed.slack;
    const pictured = feed.messages.filter((m) => m.images.length).length;
    say(`**Slack** つながりました。招待されているチャンネル ${channels.length}、最近${config.slackDays}日の投稿 ${feed.messages.length} 件（写真つき ${pictured} 件）のうち、Archive 番号のある作品 ${feed.items.length} 件`);
    if (!channels.length) broken.push("Slack: 取り込み係がどのチャンネルにも招待されていません。作品が届くチャンネルで「/invite @notomap」と送ってください。");
    const image = feed.messages.flatMap((m) => m.images).at(-1);
    if (image) await feed.slack.download(image.small).catch((e) => note("Slack", e));
  } else if (!env.SLACK_TOKEN?.trim()) {
    say("**Slack** 鍵が登録されていません（SLACK_TOKEN）");
  }
  say();
  say(before
    ? `自動取り込みは ${day(state.startedAt)} から動いています。No.${state.baseline} より新しい作品を載せます。`
    : `地図にある、いちばん大きい番号は No.${state.baseline} です。「取り込みを始める」を選ぶと、これより新しい作品が載ります。`);
  say();
  const rowsAfter = [...rows, ...official.add.map((a) => ({ id: a.id, description: a.work.body }))];
  const slackPlan = planSlack({ rows: rowsAfter, state, items: feed?.items || [], now, timing: config.slackTiming, read });
  sayList("次の取り込みで載る作品", [
    ...official.add.map((a) => `No.${a.n} ${a.work.title}（Instagram ${day(a.at)}）`),
    ...official.align.filter((a) => !a.keep).map((a) => `No.${a.n} 先に載せた内容を、公式の内容にそろえます`),
    ...slackPlan.add.map((a) => `No.${a.n}（Slack の指示で先に載せる）`),
  ]);
  sayRest(state, official, slackPlan);
}

/* 失敗の知らせ。定期実行のたびに失敗にすると、GitHub から1日に何十通もメールが届く。
   定期実行では朝9時台（日本時間）の回だけ失敗にして、1日1〜2通にとどめる。 */
function finish() {
  sayList("直す必要があること", broken);
  sayList("次の回にやり直すこと", later);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  if (!broken.length) return;
  const quiet = env.GITHUB_EVENT_NAME === "schedule" && new Date(now).getUTCHours() !== 0;
  broken.forEach((b) => console.log(`::${quiet ? "warning" : "error"}::${b}`));
  if (!quiet) process.exitCode = 1;
}

await main().catch((e) => broken.push(e.message));
finish();
