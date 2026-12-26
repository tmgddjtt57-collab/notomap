/* 何を載せるかを決める。通信も書き込みもしないので、ここだけで確かめられる。

   公開の合図は Instagram。Slack に先に届いた作品は、同じ作品が Instagram に出るまで待ち、
   出たら Instagram の公開日時で載せる。こうすると、地図の並びが公式の順番と必ずそろう。 */

import { agree, identical, numbersIn, splitWorks } from "./caption.mjs";
import { fingerprint } from "./state.mjs";

export const bodyOf = (spot) => (typeof spot.description === "string" ? spot.description : spot.description?.ja) || "";

export const highest = (rows) => rows.reduce((max, p) => Math.max(max, ...numbersIn(bodyOf(p))), 0);

/* 確認が要る理由。Slack への返信と、実行の記録に使う */
export const REASONS = {
  place: "座標が見つかりません",
  far: "座標が能登・氷見の範囲の外にあります",
  photo: "写真が見つかりません",
  pair: "どの写真がどの作品のものか決められません",
  taken: "同じ番号の別の作品が、すでに地図にあります",
};

function byNumber(rows) {
  const out = new Map();
  rows.forEach((p) => numbersIn(bodyOf(p)).forEach((n) => out.set(n, [...(out.get(n) || []), p])));
  return out;
}

/* ---- Instagram に出た作品 ---- */

export function planOfficial({ rows, state, posts, items, backfill, read }) {
  const onMap = byNumber(rows);
  const done = Object.values(state.works);
  const known = new Set([...rows, ...done].map((p) => p.id));
  const early = rows.filter((p) => done.some((w) => w.id === p.id && w.from === "slack" && !w.official));
  const plan = { add: [], align: [], problems: [], missing: [] };

  for (const post of [...posts].sort((a, b) => a.at.localeCompare(b.at))) {
    const texts = splitWorks(post.caption).filter((t) => numbersIn(t).length);
    texts.forEach((text, k) => {
      const work = read(text);
      const id = `spot-ig-${post.id}${texts.length > 1 ? `-${k + 1}` : ""}`;
      if (known.has(id)) return;
      const photos = texts.length === 1 ? post.photos : post.photos.length === texts.length ? [post.photos[k]] : null;
      const entry = { id, n: work.n, work, at: post.at, photos, post: post.id };

      /* Slack から先に載せた作品が公式に出た。手で直されていなければ、公式の内容にそろえる */
      const twin = early.find((p) => (numbersIn(bodyOf(p)).includes(work.n) ? agree : identical)(bodyOf(p), work.body));
      if (twin) {
        const was = Object.keys(state.works).find((n) => state.works[n].id === twin.id);
        const touched = state.works[was].print !== fingerprint(twin);
        plan.align.push({ ...entry, id: twin.id, was: Number(was), keep: touched || !photos?.length || work.lat === null });
        return;
      }

      const here = onMap.get(work.n);
      if (here) {
        const same = here.some((p) => agree(bodyOf(p), work.body));
        if (!same && post.at > state.startedAt) plan.problems.push({ ...entry, reason: "taken" });
        return;
      }
      /* 一度載せたのに地図に無いのは、手で消された作品。戻さない */
      const past = state.works[work.n];
      if (past && (past.from === "instagram" || past.official)) return;

      const partner = items.find((i) => i.n === work.n && agree(i.text, work.body)) || items.find((i) => identical(i.text, work.body));
      if (partner?.skip) return;
      if (work.n <= state.baseline && !backfill) return plan.missing.push(work.n);
      if (work.lat === null && partner) Object.assign(work, placeOf(partner, read) || {});

      const reason = texts.length > 1 && !photos ? "pair" : numbersIn(text).length > 1 ? "pair"
        : work.lat === null ? (work.far ? "far" : "place") : !photos.length ? "photo" : "";
      if (reason) return plan.problems.push({ ...entry, reason, partner });
      plan.add.push({ ...entry, partner });
      onMap.set(work.n, [{ description: work.body }]);
    });
  }
  plan.missing.sort((a, b) => a - b);
  return plan;
}

function placeOf(item, read) {
  const own = read(item.text);
  if (own.lat !== null) return pick(own);
  const said = read(item.thread);
  return said.lat !== null ? pick(said) : null;
}

const pick = ({ lat, lng, locationText }) => ({ lat, lng, locationText, far: false });

/* ---- Slack に届いた作品 ----
   works には、この回に Instagram から載せた分も入れて渡す。 */

export function planSlack({ rows, state, works = state.works, items, now, timing, read }) {
  const onMap = byNumber(rows);
  const ids = new Set(rows.map((p) => p.id));
  const plan = { add: [], waiting: [], problems: [], status: new Map() };
  const mark = (item, status) => plan.status.set(item.key, status);

  for (const item of items) {
    const fresh = item.n > state.baseline;
    if (!fresh && !item.publish && !item.message.mine.size) continue;
    if (item.skip) { mark(item, "none"); continue; }

    const linked = Object.values(works).find((w) => w.slack?.includes(fingerprint(item.key)));
    const here = (linked && ids.has(linked.id))
      || (onMap.get(item.n) || []).some((p) => agree(bodyOf(p), item.text))
      || rows.some((p) => identical(bodyOf(p), item.text));
    if (here) { mark(item, "done"); continue; }
    /* 一度載せたのに地図に無いのは、手で消された作品。戻さない */
    const past = linked || works[item.n];
    if (past && !ids.has(past.id)) { mark(item, "none"); continue; }

    const due = item.publish || (item.release !== null && item.release <= now) || (timing === "arrival" && fresh);
    if (!due) {
      mark(item, fresh ? "waiting" : "none");
      if (fresh) plan.waiting.push(item);
      continue;
    }
    const work = read(item.text);
    if (work.lat === null) Object.assign(work, placeOf(item, read) || {});
    const reason = work.lat === null ? (work.far ? "far" : "place")
      : !item.photos.length ? "photo" : !item.sure ? "pair" : onMap.has(item.n) ? "taken" : "";
    if (reason) {
      mark(item, "trouble");
      plan.problems.push({ item, n: item.n, reason });
      continue;
    }
    const at = new Date(item.release !== null && item.release <= now ? item.release : now).toISOString();
    plan.add.push({ id: item.id, n: item.n, work, at, item });
    mark(item, "done");
    onMap.set(item.n, [{ description: item.text }]);
  }
  return plan;
}
