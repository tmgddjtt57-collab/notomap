/* Instagram から投稿を読む（Instagram ログインによる API）。
   公式アカウントの投稿・本文・公開日時を読むだけで、書き込みはしない。 */

import { ConnectionError, parseJson, request } from "./net.mjs";

const API = process.env.INSTAGRAM_API || "https://graph.instagram.com";
const WHO = "Instagram";
const FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}";

async function call(path, params, token) {
  const url = new URL(`${API}/${path}`);
  Object.entries({ ...params, access_token: token }).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await request(WHO, url);
  const json = parseJson(WHO, res);
  if (!json.error) return json;
  const { code } = json.error;
  /* 102 と 190 は鍵の失効、10 と 200 番台は権限の不足。ほかは時間をおけば直ることが多い */
  if ([10, 102, 190].includes(code) || (code >= 200 && code < 300)) {
    throw new ConnectionError(`Instagram の鍵が使えません（番号 ${code}）。鍵を作り直して、GitHub の INSTAGRAM_TOKEN を入れ替えてください。`);
  }
  throw new Error(`Instagram から読み取れませんでした（番号 ${code}）`);
}

export async function whoAmI(token) {
  return (await call("me", { fields: "username" }, token)).username || "";
}

/* 新しい順に読む。enough が true を返したところでやめる。 */
export async function readPosts(token, enough) {
  const posts = [];
  let after = "";
  for (let page = 0; page < 60; page++) {
    const json = await call("me/media", { fields: FIELDS, limit: "50", ...(after && { after }) }, token);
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

/* 鍵の期限（60日）を延ばす。作ってから24時間たたないと延ばせない。 */
export async function renew(token) {
  const json = await call("refresh_access_token", { grant_type: "ig_refresh_token" }, token);
  return json.access_token || token;
}
