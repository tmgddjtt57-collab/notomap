/* 公開日の指定と、Slack での書き方の違い */

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { HOUR, World, caption, picture } from "./world.mjs";

let w;
before(async () => { w = await World.open(); await w.run(); });
after(() => w.close());
const iso = (t) => new Date(t).toISOString();
const next = async (hours = 1) => { w.now += hours * HOUR; const r = await w.run(""); assert.equal(r.code, 0, r.out); return r; };

test("公開日を書いておくと、その日に載る", async () => {
  const at = Date.parse("2027-01-10T09:00:00Z"); /* 日本時間 18:00 */
  const m = await w.slack(`公開日: 2027-01-10 18:00\n${caption(160)}`, await picture(160));
  w.now = at - HOUR;
  await next(0);
  assert.equal(w.find(160).length, 0);
  assert.equal(w.marksOf(m), "eyes");
  await next(5);
  assert.equal(w.find(160)[0].createdAt, iso(at));
  assert.doesNotMatch(w.find(160)[0].description.ja, /公開日/);
});

test("本文と写真が別々に届いても、組み合わせて読む", async () => {
  const text = await w.slack(caption(161), []);
  w.now += 60e3;
  await w.slack("", await picture(161));
  w.react(text, "world_map");
  await next();
  assert.equal(w.find(161)[0].photos.length, 1);
});

test("1つの投稿に2作品あれば、ファイル名の番号で写真を分ける", async () => {
  const [a, b] = [await picture(162, 1000, 800), await picture(163, 800, 1000)];
  const m = await w.slack(`${caption(162)}\n\n${caption(163)}`, [b, a], { names: ["163a.png", "162a.png"] });
  w.react(m, "world_map");
  await next();
  const shape = async (n) => (await sharp(w.show(w.find(n)[0].photos[0].path)).metadata()).width;
  assert.deepEqual([await shape(162), await shape(163)], [1000, 800]);
});

test("写真を決められないときは、載せずに聞く", async () => {
  const m = await w.slack(`${caption(164)}\n\n${caption(165)}`, [await picture(164), await picture(165), await picture(166)]);
  w.react(m, "world_map");
  await next();
  assert.equal(w.find(164).length + w.find(165).length, 0);
  assert.equal(w.marksOf(m), "warning");
  assert.match(w.said.at(-1).text, /No\.164.*どの写真.*No\.165/s);
});

test("雑談や写真だけの投稿には反応しない", async () => {
  const a = await w.slack("明日の打ち合わせは 10 時です");
  const b = await w.slack("", await picture(777), { user: "UTEAM" });
  const c = await w.slack(caption(146), await picture(146));
  await next();
  assert.equal(w.marksOf(a) + w.marksOf(b) + w.marksOf(c), "");
});

test("そのままでは開けない写真（iPhone の HEIC など）は、Slack が作った控えを使う", async () => {
  const photo = await picture(148, 1500, 2000);
  const m = await w.slack(caption(148), photo);
  const { id } = m.files[0];
  w.files.set(`/slack/files/${id}/full`, ["image/heic", Buffer.from("ftypheic: not readable here")]);
  w.files.set(`/slack/files/${id}/large`, ["image/jpeg", await sharp(photo).resize(1024, 1024, { fit: "inside" }).jpeg().toBuffer()]);
  Object.assign(m.files[0], { name: "IMG_0148.HEIC", mimetype: "image/heic", thumb_1024: `${w.base}/slack/files/${id}/large` });
  w.react(m, "world_map");
  const r = await w.run();
  assert.equal(r.code, 0, r.out);
  const { width, height } = await sharp(w.show(w.find(148)[0].photos[0].path)).metadata();
  assert.deepEqual([width, height], [768, 1024]);
});
