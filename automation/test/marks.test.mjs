/* Slack の絵文字での指示 */

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { DAY, HOUR, World, caption, picture } from "./world.mjs";

let w;
before(async () => { w = await World.open(); await w.run(); });
after(() => w.close());
const iso = (t) => new Date(t).toISOString();
const next = async (hours = 1) => { w.now += hours * HOUR; const r = await w.run(""); assert.equal(r.code, 0, r.out); return r; };

test("🗺️ を付けると先に載り、公式に出たら公式の内容にそろう", async () => {
  const m = await w.slack(caption(148, { poem: "下書きの、\n波。" }), await picture(148));
  await next();
  assert.equal(w.find(148).length, 0);
  assert.equal(w.marksOf(m), "eyes");
  w.react(m, "world_map");
  await next();
  const [early] = w.find(148);
  assert.equal(early.title.ja, "下書きの、 波。");
  assert.equal(early.createdAt, iso(w.now));
  assert.equal(w.marksOf(m), "white_check_mark");

  await next();
  assert.equal(w.find(148).length, 1, "次の回に重ねて載せない");

  w.now += 5 * DAY;
  await w.instagram("9148", caption(148, { poem: "仕上げた、\n波。" }), await picture(148));
  await next();
  const [official] = w.find(148);
  assert.equal(w.find(148).length, 1);
  assert.equal(official.id, early.id, "共有したリンクはそのまま使える");
  assert.equal(official.title.ja, "仕上げた、 波。");
  assert.equal(official.createdAt, iso(w.now - HOUR));
  const n = w.commits();
  await next();
  assert.equal(w.commits(), n);
});

test("先に載せた作品を手で直していたら、公式に出ても書き換えない", async () => {
  const m = await w.slack(caption(149), await picture(149));
  w.react(m, "world_map");
  await next();
  w.editMap((rows) => { const p = rows.find((x) => /Archive 149/.test(x.description.ja)); p.title.ja = "手で直した題名"; });
  await w.instagram("9149", caption(149), await picture(149));
  await next();
  await next();
  assert.equal(w.find(149).length, 1);
  assert.equal(w.find(149)[0].title.ja, "手で直した題名");
});

test("先に載せて消した作品は、🗺️ が残っていても戻らず、公式に出たら載る", async () => {
  const m = await w.slack(caption(150), await picture(150));
  w.react(m, "world_map");
  await next();
  w.editMap((rows) => rows.filter((p) => !/Archive 150/.test(p.description.ja)));
  await next();
  assert.equal(w.find(150).length, 0);
  await w.instagram("9150", caption(150), await picture(150));
  await next();
  assert.equal(w.find(150).length, 1);
});

test("🚫 を付けると、Instagram に出ても載せない", async () => {
  const m = await w.slack(caption(151), await picture(151));
  w.react(m, "no_entry_sign");
  await w.instagram("9151", caption(151), await picture(151));
  await next();
  assert.equal(w.find(151).length, 0);
  assert.equal(w.marksOf(m), "");
  m.marks.delete("no_entry_sign");
  await next();
  assert.equal(w.find(151).length, 1, "外せば載る");
});

test("番号が違っていても、🚫 を付けた絵は載せない", async () => {
  const photo = await picture(170);
  const m = await w.slack(caption(170, { poem: "見送った、\n絵。", name: "見送り【Withdrawn】" }), photo);
  w.react(m, "no_entry_sign");
  await w.instagram("9171", caption(171), photo);
  await next();
  assert.equal(w.find(171).length, 0);
});
