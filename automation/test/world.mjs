/* 通し試験の舞台。Instagram・Slack・GitHub を模したサーバーと、空の Git リポジトリを用意し、
   GitHub Actions と同じように、毎回新しく取り出した場所で run.mjs を動かす。 */

import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { loadApp } from "../lib/app.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOP = path.resolve(HERE, "../..");
export const app = loadApp(path.join(TOP, "app.js"));
export const START = Date.parse("2026-12-01T03:00:00Z");
export const HOUR = 3600e3;
export const DAY = 24 * HOUR;
export const BOT = "UBOT";

/* 見分けのつく絵を、番号から毎回同じに作る */
export function picture(seed, width = 1200, height = 900) {
  let s = seed * 7919 + 17;
  const rnd = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  const color = () => `hsl(${Math.floor(rnd() * 360)},${30 + Math.floor(rnd() * 60)}%,${20 + Math.floor(rnd() * 60)}%)`;
  const shapes = Array.from({ length: 45 }, () => `<ellipse cx="${rnd() * width}" cy="${rnd() * height}" rx="${40 + rnd() * width * 0.22}" ry="${40 + rnd() * height * 0.22}" fill="${color()}" opacity="0.8"/>`);
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${color()}"/>${shapes.join("")}</svg>`)).png().toBuffer();
}

/* Instagram に投稿したときの切り抜きと圧縮 */
export async function asInstagram(photo) {
  const { width, height } = await sharp(photo).metadata();
  const ratio = Math.min(1.91, Math.max(0.8, width / height));
  const w = Math.min(width, Math.round(height * ratio));
  const h = Math.min(height, Math.round(width / ratio));
  return sharp(photo).extract({ left: Math.floor((width - w) * 0.3), top: Math.floor((height - h) * 0.3), width: w, height: h })
    .resize({ width: 1080, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();
}

export const PLACES = { 輪島: ["輪島", "Wajima", "37°23'26.1\"N 136°53'56.8\"E"], 珠洲: ["珠洲", "Suzu", "37°26'09.6\"N 137°15'39.9\"E"], 氷見: ["氷見", "Himi", "36°51'24.1\"N 136°58'24.4\"E"] };

export function caption(n, { poem = `波${n}が、\n歌${n}う。`, name = `海${n}の歌【Song of the Sea ${n}】`, place = "輪島", coords = true, extra = "" } = {}) {
  const [, en, at] = PLACES[place];
  return `${poem}\nThe waves of ${n}\nsing.\n\n${name}\n${en}, Noto Peninsula, Japan\n\n${coords ? `${at}\n\n` : ""}Archive ${n}\n\n#SymbolismNoto\n#${en}City\n#NotoNoOtoMuseum${extra}`;
}

function spotOf(n, at) {
  const body = caption(n);
  const c = app.coords(PLACES.輪島[2]);
  const title = app.titleObj(`波${n}が、 歌${n}う。`, body);
  return JSON.parse(JSON.stringify({ id: `spot-old-${n}`, createdAt: at, updatedAt: at, title, description: app.bodyObj(body), municipality: app.inferMunicipality(body, c.lat, c.lng), group: "輪島市", locationText: PLACES.輪島[2], lat: c.lat, lng: c.lng, photos: [{ src: "https://example.invalid/a.jpg", alt: "image.png", path: "media/spots/a.jpg" }] }));
}

export class World {
  static async open() {
    const w = new World();
    w.dir = fs.mkdtempSync(path.join(os.tmpdir(), "notomap-"));
    w.bare = path.join(w.dir, "origin.git");
    w.git(w.dir, "init", "--quiet", "--bare", "--initial-branch=main", w.bare);
    w.git(w.bare, "config", "uploadpack.allowFilter", "true");
    w.git(w.bare, "config", "uploadpack.allowAnySHA1InWant", "true");
    const seed = path.join(w.dir, "seed");
    w.git(w.dir, "init", "--quiet", "--initial-branch=main", seed);
    const rows = process.env.SEED ? JSON.parse(fs.readFileSync(process.env.SEED, "utf8"))
      : [147, 146, 145].map((n, i) => spotOf(n, new Date(START - (i + 10) * DAY).toISOString()));
    const put = (file, body) => { fs.mkdirSync(path.dirname(path.join(seed, file)), { recursive: true }); fs.writeFileSync(path.join(seed, file), body); };
    put("app.js", fs.readFileSync(path.join(TOP, "app.js")));
    put(app.AREAS, fs.readFileSync(path.join(TOP, app.AREAS)));
    put("data/spots.json", `${JSON.stringify(rows, null, 2)}\n`);
    put("feed.xml", "old");
    put("sitemap.xml", "old");
    put("media/spots/a.jpg", "old");
    for (const f of ["run.mjs", "config.mjs", "package.json", ".gitignore"]) put(`automation/${f}`, fs.readFileSync(path.join(TOP, "automation", f)));
    for (const f of fs.readdirSync(path.join(TOP, "automation/lib"))) put(`automation/lib/${f}`, fs.readFileSync(path.join(TOP, "automation/lib", f)));
    w.git(seed, "add", "-A");
    w.git(seed, ...ID, "commit", "--quiet", "-m", "seed");
    w.git(seed, "push", "--quiet", w.bare, "main");
    w.first = rows;

    w.posts = [];
    w.messages = [];
    w.files = new Map();
    w.valid = new Set(["IGAA-first", "EAA-first"]);
    w.meta = { names: { "17841400000000001": "notonooto" }, assigned: ["17841400000000001"], scopes: null };
    w.calls = [];
    w.said = [];
    w.fail = {};
    w.renewals = 0;
    w.scopes = "channels:history,channels:read,groups:history,groups:read,files:read,reactions:read,reactions:write,chat:write";
    w.now = START;
    w.server = http.createServer((req, res) => w.serve(req, res).catch((e) => { res.statusCode = 500; res.end(String(e)); }));
    await new Promise((ok) => w.server.listen(0, "127.0.0.1", ok));
    w.base = `http://127.0.0.1:${w.server.address().port}`;
    return w;
  }

  close() {
    this.server.close();
    this.server.closeAllConnections();
    fs.rmSync(this.dir, { recursive: true, force: true });
  }

  git(cwd, ...args) { return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); }

  /* ---- 出来事を起こす ---- */

  async instagram(id, text, photos, at = this.now) {
    const urls = [];
    for (const [i, p] of [photos].flat().entries()) {
      this.files.set(`/ig/${id}-${i}.jpg`, ["image/jpeg", await asInstagram(p)]);
      urls.push(`${this.base}/ig/${id}-${i}.jpg`);
    }
    const post = { id, caption: text, timestamp: new Date(at).toISOString().replace(/\.\d+Z$/, "+0000"), permalink: `https://www.instagram.com/p/${id}/`, media_type: "IMAGE", media_url: urls[0] };
    if (urls.length > 1) Object.assign(post, { media_type: "CAROUSEL_ALBUM", children: { data: urls.map((u) => ({ media_type: "IMAGE", media_url: u })) } });
    this.posts.push(post);
    return post;
  }

  async slack(text, photos = [], { at = this.now, user = "UARTIST", thread, names = [] } = {}) {
    const ts = `${Math.floor(at / 1000)}.${String(this.files.size).padStart(6, "0")}`;
    const files = [];
    for (const [i, p] of [photos].flat().entries()) {
      const id = `F${ts.replace(".", "")}${i}`;
      this.files.set(`/slack/files/${id}/full`, ["image/png", p]);
      this.files.set(`/slack/files/${id}/small`, ["image/jpeg", await sharp(p).resize(360, 360, { fit: "inside" }).jpeg().toBuffer()]);
      files.push({ id, name: names[i] || "image.png", mimetype: "image/png", mode: "hosted", url_private: `${this.base}/slack/files/${id}/full`, url_private_download: `${this.base}/slack/files/${id}/full`, thumb_360: `${this.base}/slack/files/${id}/small` });
    }
    const m = { ts, user, type: "message", text: text.replace(/&/g, "&amp;").replace(/</g, "&lt;"), files, marks: new Map(), thread: [] };
    if (text) m.blocks = [{ type: "rich_text", elements: [{ type: "rich_text_section", elements: [{ type: "text", text }] }] }];
    (thread ? thread.thread : this.messages).push(m);
    return m;
  }

  react(m, name, user = "UTEAM") { m.marks.set(name, new Set([...(m.marks.get(name) || []), user])); }
  marksOf(m) { return [...m.marks].filter(([, u]) => u.has(BOT)).map(([n]) => n).sort().join(","); }

  /* 編集画面や別の端末からの保存 */
  editMap(fn) {
    const dir = fs.mkdtempSync(path.join(this.dir, "hand-"));
    this.git(this.dir, "clone", "--quiet", this.bare, dir);
    const file = path.join(dir, "data/spots.json");
    const rows = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, `${JSON.stringify(fn(rows) || rows, null, 2)}\n`);
    this.git(dir, "add", "-A");
    this.git(dir, ...ID, "commit", "--quiet", "-m", "by hand");
    this.git(dir, "push", "--quiet", "origin", "main");
  }

  /* ---- 動かす・調べる ---- */

  async run(mode = "取り込みを始める・今すぐ取り込む", more = {}) {
    const dir = fs.mkdtempSync(path.join(this.dir, "run-"));
    this.git(this.dir, "clone", "--quiet", "--depth=1", "--filter=blob:none", "--sparse", `file://${this.bare}`, dir);
    this.git(dir, "sparse-checkout", "set", "automation", "data");
    fs.symlinkSync(path.join(TOP, "automation/node_modules"), path.join(dir, "automation/node_modules"));
    const summary = path.join(dir, ".git/summary.md");
    const env = {
      PATH: process.env.PATH, HOME: process.env.HOME, GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: mode ? "workflow_dispatch" : "schedule", GITHUB_TOKEN: "gh-token",
      INSTAGRAM_TOKEN: "IGAA-first", SLACK_TOKEN: "xoxb-first", MODE: mode, GITHUB_STEP_SUMMARY: summary, RETRY_MS: "5", TEST_NOW: String(this.now),
      INSTAGRAM_API: `${this.base}/instagram`, FACEBOOK_API: `${this.base}/facebook`, SLACK_API: `${this.base}/slack`, GITHUB_API_URL: `${this.base}/github`, ...more,
    };
    this.calls = [];
    const result = await new Promise((ok) => execFile(process.execPath, [path.join(dir, "automation/run.mjs")], { cwd: dir, env, maxBuffer: 1 << 26 }, (e, out, err) => ok({ code: e ? e.code ?? 1 : 0, out: out + err })));
    result.out += fs.existsSync(summary) ? fs.readFileSync(summary, "utf8") : "";
    this.logs = (this.logs || "") + result.out;
    return result;
  }

  show(file) { return execFileSync("git", ["show", `main:${file}`], { cwd: this.bare, maxBuffer: 1 << 28 }); }
  rows() { return JSON.parse(this.show("data/spots.json")); }
  state() { return JSON.parse(this.show("data/auto-import.json")); }
  find(n) { return this.rows().filter((p) => new RegExp(`Archive ${n}(?!\\d)`).test(p.description.ja)); }
  commits() { return Number(this.git(this.bare, "rev-list", "--count", "main")); }
  /* 誰でも読める場所すべて: 実行の記録と、これまでの全コミット */
  publicText() { return this.logs + this.git(this.bare, "log", "--all", "-p", "--text", "--", "data", "feed.xml", "sitemap.xml") + this.git(this.bare, "log", "--all", "--name-only"); }
  untouched() { const now = new Map(this.rows().map((p) => [p.id, JSON.stringify(p)])); return this.first.every((p) => now.get(p.id) === JSON.stringify(p)); }

  /* ---- サーバー ---- */

  async serve(req, res) {
    const url = new URL(req.url, this.base);
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString()));
    const json = (v, status = 200, more = {}) => { res.writeHead(status, { "content-type": "application/json", ...more }); res.end(JSON.stringify(v)); };
    const file = this.files.get(url.pathname);
    this.calls.push(url.pathname);

    if (url.pathname.startsWith("/ig/")) return file ? (res.writeHead(200, { "content-type": file[0] }), res.end(file[1])) : json({}, 404);
    if (url.pathname.startsWith("/github/")) return json({}, 201);

    if (url.pathname.startsWith("/instagram/")) {
      if (this.fail.instagram) return json({ error: { code: 2, message: "temporary" } }, 500);
      const token = url.searchParams.get("access_token");
      if (!this.valid.has(token)) return json({ error: { code: 190, type: "OAuthException", message: `Error validating access token ${token}` } }, 400);
      if (!token.startsWith("IG")) return json({ error: { code: 190, type: "OAuthException", message: "Cannot parse access token" } }, 400);
      if (url.pathname.endsWith("/me")) return json({ username: "notonooto", id: "1" });
      if (url.pathname.endsWith("/refresh_access_token")) { const next = `IGAA-renewed-${++this.renewals}`; this.valid.add(next); return json({ access_token: next, expires_in: 5183944 }); }
      return json(this.media(url));
    }

    /* 統合ログインの問い合わせ先。me は取り込み係のことで、アカウントは番号で指す */
    if (url.pathname.startsWith("/facebook/")) {
      const token = url.searchParams.get("access_token");
      if (!this.valid.has(token) || !token.startsWith("EAA")) return json({ error: { code: 190, type: "OAuthException", message: `Error validating access token ${token}` } }, 400);
      const denied = () => json({ error: { code: 100, error_subcode: 33, type: "GraphMethodException", message: "Unsupported get request" } }, 400);
      const [id, edge] = url.pathname.slice(10).split("/");
      if (edge === "assigned_instagram_accounts") return this.meta.assigned ? json({ data: this.meta.assigned.map((x) => ({ id: x })) }) : denied();
      if (edge === "accounts") return json({ data: [] });
      if (id === "debug_token") return this.meta.scopes ? json({ data: { granular_scopes: this.meta.scopes } }) : denied();
      if (!this.meta.names[id]) return denied();
      return json(edge === "media" ? this.media(url) : { id, username: this.meta.names[id] });
    }

    if (url.pathname.startsWith("/slack/")) {
      if (this.fail.slack) return json({}, 503);
      if (req.headers.authorization !== "Bearer xoxb-first") return json({ ok: false, error: "invalid_auth" });
      if (url.pathname.startsWith("/slack/files/")) {
        if (this.locked?.has(url.pathname.split("/")[3])) { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end("<html>sign in</html>"); }
        return file ? (res.writeHead(200, { "content-type": file[0] }), res.end(file[1])) : json({}, 404);
      }
      return json(this.slackCall(url.pathname.slice(7), body), 200, { "x-oauth-scopes": this.scopes });
    }
    return json({}, 404);
  }

  media(url) {
    const all = [...this.posts].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const from = Number(url.searchParams.get("after") || 0);
    const limit = this.pageSize || Number(url.searchParams.get("limit"));
    const more = from + limit < all.length;
    return { data: all.slice(from, from + limit), paging: { cursors: { after: String(from + limit) }, ...(more && { next: "yes" }) } };
  }

  slackCall(method, p) {
    const out = (m) => ({ ...m, marks: undefined, thread: undefined, reply_count: m.thread.length, reactions: [...m.marks].filter(([, u]) => u.size).map(([name, users]) => ({ name, users: [...users], count: users.size })) });
    if (method === "auth.test") return { ok: true, user_id: BOT };
    if (method === "users.conversations") return { ok: true, channels: this.noChannel ? [] : [{ id: "C1" }] };
    if (method === "conversations.history") {
      const all = this.messages.filter((m) => Number(m.ts) > Number(p.oldest)).sort((a, b) => b.ts - a.ts);
      const from = Number(p.cursor || 0);
      const limit = this.pageSize || Number(p.limit);
      return { ok: true, messages: all.slice(from, from + limit).map(out), response_metadata: { next_cursor: from + limit < all.length ? String(from + limit) : "" } };
    }
    const hit = this.messages.find((m) => m.ts === (p.ts || p.timestamp || p.thread_ts));
    if (method === "conversations.replies") return { ok: true, messages: [hit, ...hit.thread].map(out) };
    if (method === "reactions.add") { if (hit.marks.get(p.name)?.has(BOT)) return { ok: false, error: "already_reacted" }; this.react(hit, p.name, BOT); return { ok: true }; }
    if (method === "reactions.remove") { if (!hit.marks.get(p.name)?.delete(BOT)) return { ok: false, error: "no_reaction" }; return { ok: true }; }
    if (method === "chat.postMessage") {
      const m = { ts: `${Math.floor(this.now / 1000)}.9${String(this.said.length).padStart(5, "0")}`, user: BOT, text: p.text, files: [], marks: new Map(), thread: [] };
      this.said.push({ text: p.text, thread: p.thread_ts });
      (hit ? hit.thread : this.messages).push(m);
      return { ok: true, ts: m.ts };
    }
    return { ok: false, error: "unknown_method" };
  }
}

const ID = ["-c", "user.name=test", "-c", "user.email=test@example.invalid"];
