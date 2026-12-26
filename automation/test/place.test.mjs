/* 手動の投稿と自動の取り込みで同じように使う、市町の判定と、貼り付けた文章の読み取り */

import assert from "node:assert/strict";
import { test } from "node:test";
import { app } from "./world.mjs";

const town = (lat, lng, text = "") => app.inferMunicipality(text, lat, lng).ja;

test("座標がある市町に入れる。役所が近いだけの隣の市町には入れない", () => {
  assert.equal(town(36.5621, 136.6627), "金沢市");
  assert.equal(town(36.8931, 136.7792), "羽咋市");
  assert.equal(town(37.1493, 136.9829), "七尾市"); /* 能登島 */
  assert.equal(town(37.4013, 137.2437), "珠洲市"); /* 見附島 */
});

test("海岸のすぐ沖は、近い市町に入れる", () => {
  assert.equal(town(37.413, 136.9), "輪島市");
});

test("能登と氷見の外は、どの市町にも入れない", () => {
  assert.equal(town(36.7412, 137.0146), "能登半島"); /* 高岡駅 */
  assert.equal(town(36.394, 136.408), "能登半島"); /* 小松空港 */
});

test("市境のそばでは、本文に書いてある市町を採る", () => {
  assert.equal(town(36.86486, 136.758), "宝達志水町");
  assert.equal(town(36.86486, 136.758, "Hakui, Noto Peninsula, Japan"), "羽咋市");
});

test("市境から離れていれば、本文にほかの市町の名前があっても座標を採る", () => {
  assert.equal(town(36.5621, 136.6627, "輪島市から来た人と"), "金沢市");
});

const work = (n, name, english, place, coords) =>
  `詩の${n}\nPoem ${n}\n\n${name}【${english}】\n${place}\n\n${coords}\n\nArchive ${n}\n#ImpressionismNoto\n#InspiredByMonet`;
const beach = work(201, "内灘海岸", "Uchinada Beach", "Uchinada, Noto Peninsula, Japan", "36°39’39.8”N 136°38’33.2”E");
const spa = work(202, "和倉温泉", "Wakura Onsen", "Nanao, Noto Peninsula, Japan", "37.0880, 136.9233");

test("貼り付けた文章から題名と座標を取り、番号・タグ・場所の行は説明に残す", () => {
  const [one, ...rest] = app.parsePaste(beach);
  assert.equal(rest.length, 0);
  assert.equal(one.title, "内灘海岸【Uchinada Beach】");
  assert.equal(one.location, "36°39'39.8\"N 136°38'33.2\"E");
  assert.equal(one.description,
    "詩の201\nPoem 201\n\nUchinada, Noto Peninsula, Japan\n\nArchive 201\n#ImpressionismNoto\n#InspiredByMonet");
});

test("2作品ぶんをまとめて貼っても、混ざらない", () => {
  const rows = app.parsePaste(`${beach}\n\n${spa}`);
  assert.equal(rows.map((r) => r.title).join(), "内灘海岸【Uchinada Beach】,和倉温泉【Wakura Onsen】");
  assert.match(rows[0].description, /Archive 201/);
  assert.doesNotMatch(rows[0].description, /202|Nanao/);
  assert.match(rows[1].description, /Archive 202/);
  assert.doesNotMatch(rows[1].description, /201|Uchinada/);
});

test("座標がなくても、書いたものは落とさない", () => {
  const [one] = app.parsePaste("曇天の海\n今日は風が強い。\nArchive 9");
  assert.equal(one.title, "曇天の海");
  assert.equal(one.description, "今日は風が強い。\nArchive 9");
});
