/* Slack に届く時期と、Instagram に出る時期のずれ */

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { DAY, HOUR, START, World, caption, picture } from "./world.mjs";

let w;
before(async () => { w = await World.open(); });
after(() => w.close());
const iso = (t) => new Date(t).toISOString();

test("届いた順と公開の順が違っても、公式の順に並ぶ", async (t) => {
  const tall = await picture(148, 900, 1600); /* 縦長。Instagram では切り抜かれる */
  const p149 = await picture(149);
  const p150 = await picture(150);
  const m150 = await w.slack(caption(150, { poem: "秘密の月が、\n昇る。", name: "未公開の月【Unreleased Moon】", place: "珠洲" }), p150, { at: START - 9 * DAY });
  const m148 = await w.slack(caption(148), tall, { at: START - 5 * DAY });
  await w.instagram("9148", caption(148), tall, START - 2 * DAY);
  await w.instagram("9149", caption(149, { place: "氷見" }), p149, START - 1 * DAY);
  await w.instagram("9000", "お知らせ: 展示は年末年始もお休みしません", p149, START - 1 * DAY);

  await t.test("確認だけでは、地図も Slack も変わらない", async () => {
    const n = w.commits();
    const r = await w.run("確認だけ（地図は変わりません）");
    assert.equal(r.code, 0, r.out);
    assert.equal(w.commits(), n);
    assert.equal(w.marksOf(m148) + w.marksOf(m150), "");
    assert.ok(!w.calls.some((c) => /reactions|postMessage|refresh/.test(c)));
    assert.match(r.out, /No\.148 波148が、 歌148う。（Instagram 2026\/11\/29）/);
    assert.match(r.out, /No\.149/);
    assert.match(r.out, /待っている作品: No\.150/);
  });

  await t.test("公式に出た作品だけが、公式の日時で載る", async () => {
    const r = await w.run();
    assert.equal(r.code, 0, r.out);
    const [a] = w.find(148);
    const [b] = w.find(149);
    assert.equal(a.createdAt, iso(START - 2 * DAY));
    assert.equal(a.title.ja, "波148が、 歌148う。");
    assert.equal(a.description.ja, caption(148));
    assert.equal(a.municipality.ja, "輪島市");
    assert.equal(b.municipality.ja, "氷見市");
    assert.deepEqual(w.rows().slice(0, 2).map((p) => p.id), ["spot-ig-9149", "spot-ig-9148"]);
    assert.equal(w.find(150).length, 0);
    assert.ok(w.untouched(), "これまでの投稿は変わらない");
  });

  await t.test("写真は、Slack にあれば切り抜かれていない原寸を使う", async () => {
    const shape = async (n) => { const m = await sharp(w.show(w.find(n)[0].photos[0].path)).metadata(); return [m.format, m.width, m.height]; };
    assert.deepEqual(await shape(148), ["jpeg", 720, 1280]);
    assert.deepEqual(await shape(149), ["jpeg", 1080, 810]);
  });

  await t.test("公開前の作品は、誰でも読める場所に出ない", () => {
    assert.equal(w.marksOf(m150), "eyes");
    assert.equal(w.marksOf(m148), "white_check_mark");
    assert.doesNotMatch(w.publicText(), /秘密の月|未公開の月|Unreleased Moon|37°26'09/);
  });

  await t.test("feed と sitemap も新しくなり、サイトの作り直しを頼む", () => {
    assert.match(w.show("feed.xml").toString(), /spot-ig-9149/);
    assert.match(w.show("sitemap.xml").toString(), /spot-ig-9148/);
    assert.ok(w.calls.some((c) => c.startsWith("/github/") && c.endsWith("/pages/builds")));
  });

  await t.test("変化がなければ、何も書き込まない", async () => {
    const n = w.commits();
    w.now += HOUR;
    const r = await w.run("");
    assert.equal(r.code, 0, r.out);
    assert.equal(w.commits(), n);
    assert.ok(!w.calls.some((c) => /reactions|postMessage/.test(c)));
  });

  await t.test("待っていた作品は、Instagram に出たら載る", async () => {
    w.now += 3 * DAY;
    await w.instagram("9150", caption(150, { poem: "秘密の月が、\n昇る。", name: "未公開の月【Unreleased Moon】", place: "珠洲" }), p150);
    await w.run("");
    assert.equal(w.find(150)[0].createdAt, iso(w.now));
    assert.equal(w.rows()[0].id, "spot-ig-9150");
    assert.equal(w.marksOf(m150), "white_check_mark");
  });

  await t.test("載せたあとに手で消した作品は、戻さない", async () => {
    w.editMap((rows) => rows.filter((p) => p.id !== "spot-ig-9149"));
    w.now += HOUR;
    await w.run("");
    assert.equal(w.find(149).length, 0);
  });

  await t.test("先に手で載せた作品は、重ねて載せない", async () => {
    w.editMap((rows) => [{ ...rows[0], id: "spot-hand", description: { ja: caption(151) } }, ...rows]);
    const m = await w.slack(caption(151), await picture(151));
    await w.instagram("9151", caption(151), await picture(151));
    w.now += HOUR;
    await w.run("");
    assert.equal(w.find(151).length, 1);
    assert.equal(w.marksOf(m), "white_check_mark");
  });
});

test("番号が付け替えられても、公開前の写真を載せない", async () => {
  const x = await picture(900);
  const y = await picture(901);
  const mx = await w.slack(caption(152, { poem: "まだ秘密の、\n灯り。", name: "内緒の灯り【Hidden Light】" }), x);
  await w.instagram("9152", caption(152, { poem: "公開した、\n風。", name: "春の風【Spring Wind】" }), y, w.now + HOUR);
  w.now += 2 * HOUR;
  await w.run("");
  const [spot] = w.find(152);
  assert.equal(spot.title.ja, "公開した、 風。");
  const got = await sharp(w.show(spot.photos[0].path)).resize(8, 8, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const want = await sharp(y).resize(8, 8, { fit: "fill" }).removeAlpha().raw().toBuffer();
  assert.ok(got.every((v, i) => Math.abs(v - want[i]) < 25), "Instagram の写真が使われる");
  assert.equal(w.marksOf(mx), "eyes", "Slack の作品は待ったまま");
  assert.doesNotMatch(w.publicText(), /まだ秘密の|内緒の灯り|Hidden Light/);

  await w.instagram("9153", caption(153, { poem: "まだ秘密の、\n灯り。", name: "内緒の灯り【Hidden Light】" }), x, w.now + HOUR);
  w.now += 2 * HOUR;
  await w.run("");
  assert.equal((await sharp(w.show(w.find(153)[0].photos[0].path)).metadata()).width, 1200, "番号が違っても、同じ絵なら原寸を使う");
  assert.equal(w.marksOf(mx), "white_check_mark");
});
