/* Instagram から投稿を読む。公式アカウントの投稿・本文・公開日時を読むだけで、書き込みはしない。

   鍵には2つの方式があり、問い合わせ先が違う。どちらの鍵でも動く。
     EAA… 統合ログイン（Unified Login）。2026年10月末から、新しく作るアプリはこちらになった
     IG…  Instagram ログイン。それより前に作ったアプリの方式で、60日で切れるため延ばしながら使う */

import { ConnectionError, parseJson, request } from "./net.mjs";

const UNIFIED = process.env.FACEBOOK_API || "https://graph.facebook.com";
const CLASSIC = process.env.INSTAGRAM_API || "https://graph.instagram.com";
const WHO = "Instagram";
const FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}";
const BUSY = [1, 2, 4, 17, 32, 341, 368, 613]; /* 時間をおけば直る失敗（混雑・回数の制限）。80000 番台も同じ */
const EXPIRED = [102, 190]; /* 鍵の失効 */

const isClassic = (token) => token.startsWith("IG");

async function call(token, path, params = {}) {
  const url = new URL(`${isClassic(token) ? CLASSIC : UNIFIED}/${path}`);
  Object.entries({ ...params, access_token: token }).forEach(([k, v]) => url.searchParams.set(k, v));
  const json = parseJson(WHO, await request(WHO, url));
  if (!json.error) return json;
  const { code, is_transient: passing } = json.error;
  if (passing || BUSY.includes(code) || code >= 80000) throw new Error(`Instagram から読み取れませんでした（番号 ${code}）`);
  if (EXPIRED.includes(code)) {
    throw new ConnectionError(`Instagram の鍵が使えません（番号 ${code}）。鍵を作り直して、GitHub の INSTAGRAM_TOKEN を入れ替えてください。`);
  }
  throw Object.assign(new ConnectionError(`Instagram が読み取りを許可しませんでした（番号 ${code}）。鍵を作ったときの権限と、GitHub の INSTAGRAM_ID の番号を確かめてください。`), { denied: true });
}

/* 鍵で読めるアカウントを確かめる。id は GitHub に登録されたアカウントの番号で、なければ探す。
   登録されているのに読めないときは、別のアカウントで代用せずに知らせる。 */
export async function connect(token, id) {
  const look = async (x) => ({ token, id: x, name: (await call(token, x, { fields: "username" })).username || "" });
  if (isClassic(token)) return look("me");
  if (id) return look(id);
  const found = [];
  for (const x of await findAccounts(token)) found.push(await look(x).catch(skipDenied));
  const usable = found.filter(Boolean);
  if (usable.length === 1) return usable[0];
  throw new ConnectionError(usable.length
    ? `この鍵で読めるアカウントが複数あります（${usable.map((a) => `@${a.name} は ${a.id}`).join("、")}）。公式アカウントの番号を、GitHub の INSTAGRAM_ID に登録してください。`
    : "鍵がどのアカウントのものか分かりません。鍵を作る画面でアカウント名のそばに出る 17841 から始まる番号を、GitHub の INSTAGRAM_ID に登録してください。");
}

const skipDenied = (e) => { if (e.denied) return null; throw e; };

/* 統合ログインの鍵は、読めるアカウントの出てくる場所が Meta の設定によって違うので、順に当たる */
async function findAccounts(token) {
  const places = [
    ["me/assigned_instagram_accounts", { fields: "id" }, (r) => r.data.map((a) => a.id)],
    ["debug_token", { input_token: token }, (r) => (r.data.granular_scopes || []).filter((s) => s.scope.startsWith("instagram")).flatMap((s) => s.target_ids || [])],
    ["me/accounts", { fields: "instagram_business_account" }, (r) => r.data.map((p) => p.instagram_business_account?.id)],
  ];
  for (const [path, params, ids] of places) {
    const reply = await call(token, path, params).catch(skipDenied);
    const found = reply?.data ? [...new Set(ids(reply).filter(Boolean))] : [];
    if (found.length) return found;
  }
  return [];
}

/* 新しい順に読む。enough が true を返したところでやめる。 */
export async function readPosts({ token, id }, enough) {
  const posts = [];
  let after = "";
  for (let page = 0; page < 100; page++) {
    const json = await call(token, `${id}/media`, { fields: FIELDS, limit: "25", ...(after && { after }) });
    const rows = (json.data || []).map(toPost);
    posts.push(...rows);
    after = json.paging?.next ? json.paging.cursors?.after : "";
    if (!after || !rows.length || enough(rows)) break;
  }
  return posts;
}

function toPost(m) {
  const still = (x) => (x.media_type === "VIDEO" ? x.thumbnail_url : x.media_url);
  const shots = m.children?.data?.length ? m.children.data : [m];
  return {
    id: String(m.id),
    caption: m.caption || "",
    at: new Date(String(m.timestamp).replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).toISOString(),
    photos: shots.map(still).filter(Boolean),
  };
}

export async function download(url) {
  const res = await request(WHO, url);
  if (res.status !== 200 || !res.type.startsWith("image/")) throw new Error(`Instagram の写真を取り出せませんでした（${res.status}）`);
  return res.body;
}

/* 鍵の期限（60日）を延ばす。作ってから24時間たたないと延ばせない。統合ログインの鍵には要らない。 */
export async function renew(token) {
  if (!isClassic(token)) return token;
  const json = await call(token, "refresh_access_token", { grant_type: "ig_refresh_token" });
  return json.access_token || token;
}
