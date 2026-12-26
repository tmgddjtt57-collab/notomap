/* 鍵・通信の失敗・同時の保存 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { after, afterEach, beforeEach, test } from "node:test";
import { DAY, HOUR, World, caption, picture } from "./world.mjs";

let w;
beforeEach(async () => { w = await World.open(); });
afterEach(() => w.close());

test("Instagram の鍵は週に1回延ばし、控えには暗号化して置く", async () => {
  await w.run();
  assert.ok(!w.valid.has("IGAA-renewed-1"));
  w.now += 8 * DAY;
  await w.run("");
  assert.ok(w.valid.has("IGAA-renewed-1"));
  const sealed = w.state().instagram.token;
  assert.ok(sealed);
  w.valid.delete("IGAA-first");
  await w.instagram("9148", caption(148), await picture(148), w.now);
  w.now += HOUR;
  let r = await w.run("");
  assert.equal(r.code, 0, r.out);
  assert.equal(w.find(148).length, 1, "延ばした鍵で読める");
  assert.doesNotMatch(w.publicText().replace(/::add-mask::.*/g, ""), /IGAA-|xoxb-/);

  /* 鍵を入れ替えたら、控えの鍵は捨てて新しい鍵から始める */
  w.valid = new Set(["IGAA-second"]);
  w.now += HOUR;
  r = await w.run("", { INSTAGRAM_TOKEN: "IGAA-second" });
  assert.equal(r.code, 0, r.out);
  assert.equal(w.state().instagram.token, null);
});

test("鍵が切れたら、Slack で1回だけ知らせ、毎回の失敗メールは避ける", async () => {
  await w.slack(caption(140));
  await w.run();
  w.valid.clear();
  w.now = Date.parse("2026-12-02T05:13:00Z");
  let r = await w.run("");
  assert.equal(r.code, 0);
  assert.match(r.out, /::warning::Instagram: Instagram の鍵が使えません/);
  w.now = Date.parse("2026-12-03T00:13:00Z");
  r = await w.run("");
  assert.equal(r.code, 1, "朝9時台の回だけ失敗にする");
  assert.equal(w.said.filter((s) => /止まっています/.test(s.text)).length, 1);
  assert.equal((await w.run("確認だけ")).code, 1, "手で動かしたときは、その場で失敗を見せる");
  w.valid.add("IGAA-first");
  await w.run("");
  w.valid.clear();
  await w.run("");
  assert.equal(w.said.filter((s) => /止まっています/.test(s.text)).length, 2, "直ったあとにまた切れたら、もう一度知らせる");
});

test("作品でない投稿が続いていても、その先の新しい作品を見落とさない", async () => {
  await w.instagram("9147", caption(147), await picture(147), w.now - 9 * HOUR);
  await w.instagram("9148", caption(148), await picture(148), w.now - 8 * HOUR);
  for (let i = 0; i < 5; i++) await w.instagram(`80${i}`, `お知らせ${i}`, await picture(i), w.now - i * HOUR);
  w.pageSize = 2;
  await w.run();
  assert.equal(w.find(148).length, 1);
  await w.run();
  assert.equal(w.calls.filter((c) => c.endsWith("/media")).length, 3, "載せたあとは、載せた作品のところで読むのをやめる");
});

test("Slack が一時的に読めないときは、載せるのを次の回に延ばす", async () => {
  await w.run();
  const photo = await picture(148, 900, 1600);
  await w.slack(caption(148), photo);
  await w.instagram("9148", caption(148), photo);
  w.fail.slack = true;
  w.now += HOUR;
  const r = await w.run("");
  assert.equal(r.code, 0, r.out);
  assert.equal(w.find(148).length, 0);
  w.fail.slack = false;
  await w.run("");
  assert.equal(w.find(148).length, 1);
});

test("Slack の鍵が使えなくても、Instagram の作品は載せる", async () => {
  await w.instagram("9148", caption(148), await picture(148));
  const r = await w.run(undefined, { SLACK_TOKEN: "xoxb-wrong" });
  assert.equal(r.code, 1);
  assert.match(r.out, /Slack の鍵が使えません/);
  assert.equal(w.find(148).length, 1);
});

test("片方の鍵だけでも動く", async () => {
  await w.instagram("9148", caption(148), await picture(148));
  assert.equal((await w.run(undefined, { SLACK_TOKEN: "" })).code, 0);
  assert.equal(w.find(148).length, 1);
  const m = await w.slack(caption(149), await picture(149));
  w.react(m, "world_map");
  assert.equal((await w.run("", { INSTAGRAM_TOKEN: "" })).code, 0);
  assert.equal(w.find(149).length, 1);
});

test("Slack の設定の間違いは、確認で分かる", async () => {
  await w.slack(caption(148), await picture(148));
  w.noChannel = true;
  assert.match((await w.run("確認だけ")).out, /招待されていません/);
  w.scopes = "channels:history,channels:read,groups:history,groups:read,reactions:write,chat:write";
  const r = await w.run("確認だけ");
  assert.equal(r.code, 1);
  assert.match(r.out, /足りない権限: files:read/);
});

test("Slack に開けない写真があっても、ほかの作品は載る", async () => {
  const photo = await picture(148, 900, 1600);
  const locked = await w.slack(caption(149), await picture(149));
  w.locked = new Set([locked.files[0].id]);
  await w.slack(caption(148), photo);
  await w.instagram("9148", caption(148), photo);
  await w.instagram("9149", caption(149), await picture(149));
  const r = await w.run();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /No\.148 .*写真: Slack の原寸/);
  assert.match(r.out, /No\.149 .*写真: Instagram/);
});

test("編集画面からの保存と重なっても、両方残る", async () => {
  await w.instagram("9148", caption(148), await picture(148));
  /* 1回目の push の直前に、別の保存を割り込ませる */
  const shim = path.join(w.dir, "bin");
  const real = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  fs.mkdirSync(shim);
  fs.writeFileSync(path.join(shim, "git"), `#!/bin/bash
if [ "$1" = push ] && [ ! -e "${shim}/done" ]; then touch "${shim}/done"; d=$(mktemp -d -p "${w.dir}"); "${real}" clone -q "${w.bare}" "$d"; sed -i 's/波146が/手で直した/' "$d/data/spots.json"; "${real}" -C "$d" -c user.name=t -c user.email=t@e commit -qam hand; "${real}" -C "$d" push -q origin main; fi
exec "${real}" "$@"
`, { mode: 0o755 });
  const r = await w.run(undefined, { PATH: `${shim}:${process.env.PATH}` });
  assert.equal(r.code, 0, r.out);
  assert.ok(fs.existsSync(`${shim}/done`));
  assert.equal(w.find(148).length, 1);
  assert.match(w.rows().find((p) => p.id === "spot-old-146").title.ja, /手で直した/);
});

test("過去の抜けは、頼まれたときだけ取り込む", async () => {
  w.pageSize = 2; /* 投稿が何ページにも分かれていても最後まで読む */
  for (const n of [3, 20, 25, 147]) await w.instagram(`9${n}`, caption(n), await picture(n), w.now - (200 - n) * DAY);
  await w.run();
  assert.equal(w.rows().length, 3);
  const check = await w.run("確認だけ");
  assert.match(check.out, /過去の作品: No\.3、No\.20、No\.25/);
  await w.run("過去の抜けもまとめて取り込む");
  assert.equal(w.rows().length, 6);
  assert.equal(w.find(3)[0].createdAt, new Date(w.now - 197 * DAY).toISOString());
  assert.equal(w.rows().at(-1).id, "spot-ig-93", "古い作品は古い位置に入る");
});

test("カルーセルと動画", async () => {
  await w.instagram("9148", caption(148), [await picture(1), await picture(2)]);
  const v = await w.instagram("9149", caption(149), await picture(3));
  Object.assign(v, { media_type: "VIDEO", thumbnail_url: v.media_url, media_url: "https://example.invalid/movie.mp4" });
  await w.instagram("9150", `${caption(150)}\n\n${caption(151)}`, [await picture(4), await picture(5)]);
  await w.instagram("9152", `${caption(152)}\n\n${caption(153)}`, await picture(6));
  const r = await w.run();
  assert.equal(w.find(148)[0].photos.length, 2);
  assert.equal(w.find(149)[0].photos.length, 1);
  assert.deepEqual([w.find(150)[0].id, w.find(151)[0].id], ["spot-ig-9150-1", "spot-ig-9150-2"]);
  assert.equal(w.find(152).length + w.find(153).length, 0);
  assert.match(r.out, /No\.152 どの写真/);
});

test("GitHub Actions の外では、確認だけしか動かない", async () => {
  const n = w.commits();
  const r = await w.run(undefined, { GITHUB_ACTIONS: "" });
  assert.equal(r.code, 1);
  assert.equal(w.commits(), n);
});
