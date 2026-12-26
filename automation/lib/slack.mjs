/* Slack から作品を読み、進み具合を絵文字で返す。
   読むのは、取り込み係（ボット）が招待されたチャンネルだけ。 */

import { numbersIn, splitWorks, takeRelease } from "./caption.mjs";
import { ConnectionError, parseJson, request } from "./net.mjs";

const API = process.env.SLACK_API || "https://slack.com/api";
const WHO = "Slack";
const BESIDE = 10 * 60; /* 本文と写真が別々に届いたとき、ひと組とみなす間隔（秒） */
const SYSTEM = /^(channel_|group_|bot_add|bot_remove|pinned_item|unpinned_item|reminder_add|tombstone)/;

const SCOPES = ["channels:history", "channels:read", "groups:history", "groups:read", "files:read", "reactions:write", "chat:write"];

const FIX = {
  missing_scope: "Slack アプリの権限が足りません。手引き（automation/README.md）の設定で作り直してください。",
  not_in_channel: "Slack のチャンネルに取り込み係が招待されていません。",
};
const DEAD = /^(invalid_auth|not_authed|account_inactive|token_revoked|token_expired|missing_scope|no_permission|org_login_required|ekm_access_denied|not_allowed_token_type)$/;

export class Slack {
  constructor(token, marks) {
    this.token = token;
    this.marks = marks;
    this.cache = new Map();
  }

  async call(method, params = {}) {
    const res = await request(WHO, `${API}/${method}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
    });
    const json = parseJson(WHO, res);
    this.scopes = res.headers.get("x-oauth-scopes") || "";
    if (json.ok) return json;
    if (DEAD.test(json.error)) {
      throw new ConnectionError(FIX[json.error] || `Slack の鍵が使えません（${json.error}）。GitHub の SLACK_TOKEN を入れ替えてください。`);
    }
    throw Object.assign(new Error(FIX[json.error] || `Slack から読み取れませんでした（${json.error}）`), { code: json.error });
  }

  async all(method, params, key) {
    const out = [];
    let cursor = "";
    do {
      const json = await this.call(method, { ...params, limit: "200", ...(cursor && { cursor }) });
      out.push(...(json[key] || []));
      cursor = json.response_metadata?.next_cursor || "";
    } while (cursor);
    return out;
  }

  async connect() {
    this.me = (await this.call("auth.test")).user_id;
    /* 権限が足りなくても、写真は「開けない」としか返ってこない。ここで先に確かめる */
    const granted = this.scopes.split(/[\s,]+/);
    const missing = this.scopes ? SCOPES.filter((s) => !granted.includes(s)) : [];
    if (missing.length) throw new ConnectionError(`${FIX.missing_scope}（足りない権限: ${missing.join("、")}）`);
    this.channels = (await this.all("users.conversations", { types: "public_channel,private_channel", exclude_archived: "true" }, "channels")).map((c) => c.id);
  }

  /* 招待されたチャンネルの投稿を、古い順に読む */
  async read(since) {
    const out = [];
    for (const channel of this.channels) {
      const rows = await this.all("conversations.history", { channel, oldest: String(since / 1000) }, "messages");
      out.push(...rows.filter((m) => !SYSTEM.test(m.subtype || "") && m.user !== this.me).map((m) => this.toMessage(channel, m)));
    }
    return out.sort((a, b) => a.time - b.time);
  }

  toMessage(channel, m) {
    const marks = new Set();
    const mine = new Set();
    for (const r of m.reactions || []) {
      const own = r.users?.includes(this.me);
      if (own) mine.add(r.name);
      if (r.count > (own ? 1 : 0)) marks.add(r.name);
    }
    /* ほかのチャンネルから転送された投稿は、中身が attachments に入る */
    const shared = (m.attachments || []).filter((a) => a.is_share || a.is_msg_unfurl);
    return {
      channel,
      ts: m.ts,
      time: Number(m.ts),
      user: m.user || m.bot_id || "",
      text: [plainText(m), ...shared.map((a) => unescape(a.text))].filter((t) => t?.trim()).join("\n\n"),
      images: [m, ...shared].flatMap((x) => x.files || []).filter(isImage).map(toImage),
      replies: m.reply_count || 0,
      marks,
      mine,
    };
  }

  /* スレッドの返信から、写真・座標・公開日を補う */
  async readThread(item) {
    const rows = await this.all("conversations.replies", { channel: item.channel, ts: item.ts }, "messages");
    const said = rows.filter((m) => m.ts !== item.ts && m.user !== this.me).map((m) => this.toMessage(item.channel, m));
    const texts = said.map((m) => takeRelease(m.text, m.time * 1000));
    item.release = texts.map((t) => t.release).filter((t) => t !== null).pop() ?? item.release;
    item.thread = texts.map((t) => t.body).join("\n");
    const images = said.flatMap((m) => m.images);
    if (!item.photos.length && images.length) Object.assign(item, { photos: images, sure: true });
  }

  /* 写真を取り出す。鍵を付けて送るので、相手が Slack であることを必ず確かめる。 */
  async download(url) {
    const { hostname, protocol, origin } = new URL(url);
    const ours = (protocol === "https:" && /(^|\.)slack\.com$/.test(hostname)) || origin === new URL(API).origin;
    if (!ours) throw new Error("Slack の外にある写真は読み取れません");
    const res = await request(WHO, url, { headers: { Authorization: `Bearer ${this.token}` } });
    /* 見せてもらえない写真では、代わりにログイン画面（HTML）が返ってくる */
    if (res.status !== 200 || res.type.startsWith("text/html")) throw new Error(`Slack の写真を開けませんでした（${res.status}）`);
    return res.body;
  }

  /* 取り込み係が付ける絵文字を、いまの状態の1つだけにする */
  async setMark(message, state) {
    const { waiting, done, trouble } = this.marks;
    const want = { waiting, done, trouble }[state];
    for (const name of [waiting, done, trouble]) {
      const has = message.mine.has(name);
      if (has === (name === want)) continue;
      const method = has ? "reactions.remove" : "reactions.add";
      await this.call(method, { channel: message.channel, timestamp: message.ts, name })
        .catch((e) => { if (!["already_reacted", "no_reaction", "message_not_found"].includes(e.code)) throw e; });
    }
  }

  async say(channel, text, thread) {
    await this.call("chat.postMessage", { channel, text, unfurl_links: "false", ...(thread && { thread_ts: thread }) });
  }
}

function isImage(f) {
  return f && !f.is_external && f.mode !== "tombstone" && f.mode !== "hidden_by_limit"
    && /^image\//.test(f.mimetype || "") && (f.url_private_download || f.url_private);
}

function toImage(f) {
  const thumbs = [1024, 960, 800, 720, 480, 360].map((s) => f[`thumb_${s}`]).filter(Boolean);
  return {
    id: f.id,
    name: f.name || "",
    url: f.url_private_download || f.url_private,
    large: thumbs[0] || "", /* 原寸を開けない形式（HEIC など）のときに使う */
    small: f.thumb_360 || f.thumb_480 || thumbs[0] || f.url_private,
  };
}

/* 本文を、入力したときの見た目どおりの文字に戻す */
export function plainText(m) {
  const rich = (m.blocks || []).filter((b) => b.type === "rich_text");
  if (rich.length) return rich.flatMap((b) => b.elements || []).map(section).join("\n");
  return unescape(m.text);
}

function section(e) {
  if (e.type === "rich_text_list") return (e.elements || []).map(section).join("\n");
  return (e.elements || []).map((x) => {
    if (x.type === "text") return x.text;
    if (x.type === "link") return x.text || x.url;
    if (x.type === "color") return x.value;
    if (x.type === "emoji" && x.unicode) return String.fromCodePoint(...x.unicode.split("-").map((c) => parseInt(c, 16)));
    return ""; /* 宛先やチャンネル名は作品の本文ではない */
  }).join("");
}

function unescape(text) {
  return String(text || "")
    .replace(/<[@#!][^>]*>/g, "")
    .replace(/<[^>|]+\|([^>]+)>/g, "$1")
    .replace(/<([^>]+)>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

/* ---- 投稿の並びから作品を拾う ----
   本文と写真が1つの投稿にまとまっているとは限らない。
   sure が false のものは、写真がどの作品のものか決められなかったもの。 */
export function findWorks(messages, marks) {
  const list = messages.map((m) => {
    const { body, release } = takeRelease(m.text, m.time * 1000);
    return { ...m, release, texts: splitWorks(body).filter((t) => numbersIn(t).length === 1) };
  });
  const claims = new Map();
  const groups = list.flatMap((m, i) => {
    if (!m.texts.length) return [];
    const [before, after] = m.images.length ? [[], []] : [beside(list, i, -1), beside(list, i, 1)];
    [...before, ...after].forEach((x) => claims.set(x, (claims.get(x) || 0) + 1));
    return [{ m, before, after }];
  });
  return groups.flatMap(({ m, before, after }) => {
    const from = m.images.length ? [] : [...before, ...after];
    const photos = m.images.length ? m.images : from.flatMap((x) => x.images);
    const clear = m.images.length > 0 || (!(before.length && after.length) && from.every((x) => claims.get(x) === 1));
    const shares = m.texts.length === 1 ? [photos] : share(m.texts, photos);
    const all = [m, ...(clear ? from : [])];
    return m.texts.map((text, k) => ({
      key: `${m.channel}:${m.ts}:${k}`,
      id: `spot-sl-${m.ts.replace(".", "")}${m.texts.length > 1 ? `-${k + 1}` : ""}`,
      channel: m.channel,
      ts: m.ts,
      message: m,
      n: numbersIn(text)[0],
      text,
      release: m.release,
      thread: "",
      replies: m.replies,
      photos: shares ? shares[k] : photos,
      sure: clear && !!shares,
      publish: all.some((x) => x.marks.has(marks.publish)),
      skip: all.some((x) => x.marks.has(marks.skip)),
    }));
  });
}

/* 同じ人が前後に続けて送った、番号のない写真だけの投稿 */
function beside(list, i, step) {
  const out = [];
  let last = list[i].time;
  for (let j = i + step; j >= 0 && j < list.length; j += step) {
    const x = list[j];
    if (Math.abs(x.time - last) > BESIDE) break;
    if (x.user !== list[i].user || x.channel !== list[i].channel) continue;
    if (x.texts.length) break;
    if (x.images.length) out.push(x);
    last = x.time;
  }
  return out;
}

/* 1つの投稿に複数の作品があるとき、写真を分ける。ファイル名の番号（147a.png など）を優先し、
   番号がなければ、数がそろっているときだけ順番に割り当てる。 */
function share(texts, photos) {
  const numbers = texts.map((t) => numbersIn(t)[0]);
  const named = photos.map((p) => numbers.filter((n) => new RegExp(`(?<!\\d)0*${n}(?!\\d)`).test(p.name)));
  if (photos.length && named.every((x) => x.length === 1)) return numbers.map((n) => photos.filter((_, i) => named[i][0] === n));
  return photos.length === texts.length ? photos.map((p) => [p]) : null;
}
