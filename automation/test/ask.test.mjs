/* 座標や写真が足りないときの、Slack での確認のやりとり */

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { HOUR, World, caption, picture } from "./world.mjs";

let w;
before(async () => { w = await World.open(); await w.run(); });
after(() => w.close());
const next = async (hours = 1) => { w.now += hours * HOUR; const r = await w.run(""); assert.equal(r.code, 0, r.out); return r; };

test("座標がなければスレッドで聞き、返信があれば載せる", async () => {
  const m = await w.slack(caption(152, { coords: false }), await picture(152));
  await w.instagram("9152", caption(152, { coords: false }), await picture(152));
  await next();
  assert.equal(w.find(152).length, 0);
  assert.equal(w.marksOf(m), "warning");
  assert.equal(w.said.length, 1);
  assert.equal(w.said[0].thread, m.ts);
  assert.match(w.said[0].text, /No\.152.*座標が見つかりません.*長押し/s);
  await next();
  assert.equal(w.said.length, 1, "同じことを二度言わない");
  await w.slack("ここです 37.4021, 136.9012", [], { thread: m, user: "UTEAM" });
  await next();
  assert.deepEqual([w.find(152)[0].lat, w.find(152)[0].lng], [37.4021, 136.9012]);
  assert.equal(w.marksOf(m), "white_check_mark");
});

test("Instagram に座標がなくても、Slack に書いてあれば使う", async () => {
  await w.slack(caption(153, { place: "珠洲" }), await picture(153));
  await w.instagram("9153", caption(153, { place: "珠洲", coords: false }), await picture(153));
  await next();
  assert.equal(w.find(153)[0].municipality.ja, "珠洲市");
  assert.equal(w.find(153)[0].locationText, "37°26'09.6\"N 137°15'39.9\"E");
});

test("Slack に元の投稿がない相談は、チャンネルに1回だけ送る", async () => {
  const n = w.said.length;
  await w.instagram("9154", caption(154, { coords: false }), await picture(154));
  await w.instagram("9155", caption(155).replace("136°53", "126°53"), await picture(155));
  await next();
  await next();
  assert.equal(w.said.length, n + 2);
  assert.ok(w.said.slice(n).every((s) => !s.thread));
  assert.match(w.said.slice(n).map((s) => s.text).join(), /No\.154.*座標が見つかりません.*No\.155.*範囲の外/s);
  w.posts.find((p) => p.id === "9154").caption = caption(154);
  await next();
  assert.equal(w.find(154).length, 1, "本文を直せば載る");
});
