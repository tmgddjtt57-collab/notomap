/* 本文の読み取り */

import assert from "node:assert/strict";
import { test } from "node:test";
import config from "../config.mjs";
import { agree, clean, identical, numbersIn, readWork, splitWorks, takeRelease } from "../lib/caption.mjs";
import { planSlack } from "../lib/plan.mjs";
import { Slack, findWorks, plainText } from "../lib/slack.mjs";
import { newState, seal, unseal } from "../lib/state.mjs";
import { app, caption } from "./world.mjs";

const read = (t) => readWork(t, app, config.bounds);

test("番号", () => {
  const cases = { "Archive 148": [148], "Archive 068": [68], "ＡＲＣＨＩＶＥ　No.１４８": [148], "archive148 #a": [148], "アーカイブ 148": [148],
    "新作 Archive 148 です": [148], "Archive 12 の続きです\n\nArchive 148\n#a": [148], "Archives of 2026": [], "148": [], "": [] };
  for (const [text, want] of Object.entries(cases)) assert.deepEqual(numbersIn(text), want, text);
});

test("題名", () => {
  assert.equal(read(caption(1, { poem: "光と、\n影と、\n♡" })).title, "光と、 影と、 ♡");
  assert.equal(read(`Archive 9\n\n${caption(9).replace("Archive 9\n\n", "")}`).title, "波9が、 歌9う。");
  assert.equal(read("Water\nswims.\n\n水槽【Aquarium】\n\nArchive 126").title, "水槽");
  assert.equal(read("Water\nswims.\n\nArchive 126").title, "Water swims.");
  assert.equal(read("――FM Sodegahama、\n今日の、\nお天気。\n\nArchive 17").title, "――FM Sodegahama、 今日の、 お天気。");
});

test("座標は、間違えようのない書き方だけを読む", () => {
  const at = (t) => { const { lat, lng, far } = read(t); return lat === null ? (far ? "遠い" : "なし") : `${lat.toFixed(3)},${lng.toFixed(3)}`; };
  const cases = { "36°33’39.8”N 136°39’33.2”E": "36.561,136.659", "36°33'39.8\"N\n136°39'33.2\"E": "36.561,136.659", "37.4021, 136.9012": "37.402,136.901",
    "https://www.google.com/maps/place/X/@37.1,136.1,17z/data=!3d37.4021!4d136.9012": "37.402,136.901", "2026 12 26": "なし", "0768-22-1234": "なし", "10 20": "なし",
    "35.6812, 139.7671": "遠い", "37°24'10.1\"N 126°54'02.2\"E": "遠い" };
  for (const [text, want] of Object.entries(cases)) assert.equal(at(text), want, text);
});

test("見えない文字と、改行代わりの記号を取り除く", () => {
  assert.equal(clean("波が、\u200b\r\n.\r\n・\r\n\u2800\r\n歌う。  \n"), "波が、\n\n歌う。");
});

test("複数の作品を分ける", () => {
  const [a, b, c] = [caption(1), caption(2), caption(3)];
  assert.deepEqual(splitWorks([a, b, c].join("\n\n")), [a, b, c]);
  assert.deepEqual(splitWorks("Archive 1\n詩\n\nArchive 2\n詩"), ["Archive 1\n詩", "Archive 2\n詩"]);
  assert.equal(splitWorks(a).length, 1);
});

test("同じ作品かどうか", () => {
  const poem = "夜の海に、\n灯りがひとつ。";
  assert.ok(agree(caption(5, { poem }), caption(5, { poem: "夜の海に、\n灯りが、ひとつ。" })));
  assert.ok(agree("Archive 5", caption(5)), "本文がなければ番号を信じる");
  assert.ok(!agree(caption(5, { poem, name: "灯り【Light】" }), caption(5, { poem: "雪は、\nまだ残っていた。", name: "雪【Snow】", place: "氷見" })));
  assert.ok(!identical(caption(5), caption(6)), "似た言葉の連作を取り違えない");
  assert.ok(identical(caption(5, { poem, name: "灯り【Light】" }), caption(6, { poem, name: "灯り【Light】" })));
});

test("公開日", () => {
  const near = Date.parse("2026-12-26T00:00:00Z");
  const at = (t) => { const r = takeRelease(t, near).release; return r && new Date(r).toISOString(); };
  assert.equal(at("公開日: 2026-12-30"), "2026-12-29T15:00:00.000Z");
  assert.equal(at("公開日：2027/1/5 18:00"), "2027-01-05T09:00:00.000Z");
  assert.equal(at("公開予定日 1月8日(金) 18時"), "2027-01-08T09:00:00.000Z", "年がなければ近いほう");
  assert.equal(at("公開日は未定です"), null);
  assert.equal(at("公開日: 2026-02-30"), null);
  assert.equal(takeRelease("波が、\n公開日: 12/30\n歌う。", near).body, "波が、\n歌う。");
});

test("Slack の装飾・絵文字・転送を、もとの文字に戻す", () => {
  const rich = (...elements) => ({ blocks: [{ type: "rich_text", elements: [{ type: "rich_text_section", elements }] }] });
  assert.equal(plainText(rich({ type: "user", user_id: "U1" }, { type: "text", text: "光と、" }, { type: "emoji", name: "heart", unicode: "2764-fe0f" }, { type: "text", text: " A&B" })), "光と、❤️ A&B");
  assert.equal(plainText({ text: "<@U1> 光 &amp; 影 <https://a.example|リンク>" }), " 光 & 影 リンク");
  const slack = new Slack("x", config.marks);
  const m = slack.toMessage("C1", { ts: "1.0", user: "U", text: "", attachments: [{ is_share: true, text: "Archive 148", files: [{ id: "F", mimetype: "image/png", url_private: "https://files.slack.com/a" }] }] });
  assert.deepEqual([m.text, m.images.length], ["Archive 148", 1]);
});

test("鍵を送る相手は Slack だけ", async () => {
  const slack = new Slack("x", config.marks);
  for (const url of ["https://evil.example/files.slack.com/a", "https://files.slack.com.evil.example/a", "http://files.slack.com/a"]) {
    await assert.rejects(slack.download(url), /Slack の外/, url);
  }
});

test("届いたらすぐ載せる設定", () => {
  const image = { id: "F", name: "a.png", url: "u", small: "u", large: "" };
  const message = { channel: "C", ts: "1.0", time: 1, user: "U", text: caption(148), images: [image], replies: 0, marks: new Set(), mine: new Set() };
  const items = findWorks([message, { ...message, ts: "2.0", text: caption(120) }], config.marks);
  const plan = (timing) => planSlack({ rows: [], state: newState(147, 0), items, now: 10, timing, read });
  assert.deepEqual(plan("official").add.length, 0);
  assert.deepEqual(plan("arrival").add.map((a) => a.n), [148], "始める前の番号には触れない");
});

test("鍵の暗号化", () => {
  const box = seal("IGAA-new", "secret");
  assert.equal(unseal(box, "secret"), "IGAA-new");
  assert.equal(unseal(box, "other"), null);
  assert.ok(!box.includes("IGAA"));
});
