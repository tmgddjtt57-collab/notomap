/* 取り込みの控え（data/auto-import.json）。
   このファイルは誰でも読める場所に置かれるので、公開前の作品の本文・写真・座標は書かない。 */

import crypto from "node:crypto";

export const STATE = "data/auto-import.json";

export function newState(baseline, now) {
  return {
    note: "自動取り込みの控えです。書き換えたり消したりしないでください。",
    startedAt: new Date(now).toISOString(),
    /* 始めた時点で地図にあった、いちばん大きい番号。これより新しい番号だけを自動で載せる */
    baseline,
    /* 載せた作品。番号 → 投稿と、元になった Slack の投稿の印。手で消した作品を戻さないためにも使う */
    works: {},
    /* 知らせた内容。同じことを何度も言わないため */
    told: {},
    instagram: null,
  };
}

/* 中身を明かさずに、同じものかどうかだけを確かめるための短い印 */
export const fingerprint = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);

/* ---- Instagram の鍵 ----
   鍵は60日で切れるので、取り込みのついでに延ばす。延ばした鍵は、GitHub に登録された
   元の鍵(INSTAGRAM_TOKEN)でしか開けられない形に暗号化して控えに置く。
   登録された鍵が入れ替えられたら、控えの鍵は開けなくなり、新しい鍵からやり直す。 */

export function seal(token, secret) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(secret, salt, 32), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [salt, iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function unseal(sealed, secret) {
  try {
    const [salt, iv, tag, data] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", crypto.scryptSync(secret, salt, 32), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
