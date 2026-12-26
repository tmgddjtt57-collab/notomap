/* Meta の新しい方式（統合ログイン）の鍵 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { DAY, World, caption, picture } from "./world.mjs";

const OFFICIAL = "17841400000000001";
const KEY = { INSTAGRAM_TOKEN: "EAA-first" };
let w;
beforeEach(async () => { w = await World.open(); });
afterEach(() => w.close());

test("新しい方式の鍵でも載り、延ばす手続きはしない", async () => {
  await w.instagram("9148", caption(148), await picture(148));
  let r = await w.run(undefined, KEY);
  assert.equal(r.code, 0, r.out);
  assert.equal(w.find(148).length, 1);
  assert.ok(w.calls.every((c) => !c.startsWith("/instagram/")), "以前の問い合わせ先は使わない");

  const [n, first] = [w.commits(), w.state().instagram.renewedAt];
  w.now += 8 * DAY;
  r = await w.run("", KEY);
  assert.equal(r.code, 0, r.out);
  assert.equal(w.commits(), n + 1, "定期実行を止められないよう、週に1回は控えを更新する");
  assert.notEqual(w.state().instagram.renewedAt, first);
  assert.equal(w.state().instagram.token, null, "同じ鍵を控えに写さない");
  assert.doesNotMatch(w.publicText().replace(/::add-mask::.*/g, ""), /EAA-/);
});

test("アカウントの番号は、登録がなければ自分で探す", async () => {
  const check = (more) => w.run("確認だけ", { ...KEY, ...more });
  assert.match((await check()).out, /つながりました（@notonooto）/);

  w.meta.assigned = [];
  w.meta.scopes = [{ scope: "business_management" }, { scope: "instagram_basic", target_ids: [OFFICIAL] }];
  assert.match((await check()).out, /つながりました（@notonooto）/);

  Object.assign(w.meta, { assigned: null, scopes: null });
  let r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /17841 から始まる番号を、GitHub の INSTAGRAM_ID に登録/);
  r = await check({ INSTAGRAM_ID: ` ${OFFICIAL}\n` });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /つながりました（@notonooto）/);
});

test("違うアカウントから取り込まない", async () => {
  await w.instagram("9148", caption(148), await picture(148));
  w.meta.names["17841400000000002"] = "someone";
  w.meta.assigned = [OFFICIAL, "17841400000000002"];
  let r = await w.run(undefined, KEY);
  assert.equal(r.code, 1);
  assert.match(r.out, /@notonooto は 17841400000000001、@someone は 17841400000000002/);
  assert.equal(w.find(148).length, 0);

  /* 登録された番号が読めないとき、読める別のアカウントで代用しない */
  w.meta.assigned = [OFFICIAL];
  r = await w.run(undefined, { ...KEY, INSTAGRAM_ID: "17841400000000009" });
  assert.equal(r.code, 1);
  assert.match(r.out, /許可しませんでした（番号 100）/);
  assert.equal(w.find(148).length, 0);
});

test("使えない鍵と、一時的な失敗を分ける", async () => {
  let r = await w.run("確認だけ", { INSTAGRAM_TOKEN: "EAA-wrong" });
  assert.equal(r.code, 1);
  assert.match(r.out, /鍵が使えません（番号 190）/);
  w.fail.instagram = true;
  r = await w.run("確認だけ");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /次の回にやり直すこと/);
});
