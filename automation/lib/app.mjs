/* 地図の app.js をそのまま読み込み、本文の解析・自治体の判定・feed の生成だけを借りる。
   同じ処理をこちらに書き写すと、片方だけ直したときに手動の投稿と自動の投稿がずれる。 */

import fs from "node:fs";
import vm from "node:vm";

const WANTED = [
  "REPO", "BRANCH", "DATA", "MEDIA", "MAX_SIDE", "JPEG_Q",
  "DMS_RE", "coords", "normalizeCoordText", "inferMunicipality",
  "titleObj", "bodyObj", "feedFiles", "slug",
];

export function loadApp(file) {
  /* app.js が読み込み時にするのは DOMContentLoaded の登録だけ。画面の部品は要らない。 */
  const context = vm.createContext({ document: { addEventListener() {} }, console, URLSearchParams });
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  return vm.runInContext(`({ ${WANTED.join(", ")} })`, context);
}
