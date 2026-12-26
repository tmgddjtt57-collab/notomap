/* のとのおと美術館デジタルマップ — オフライン対応
   現地は電波が不安定なので、一度見た画面・写真・地図は圏外でも開けるようにする。
   作品と企画展のデータは必ず新しいものを取りに行き、取れなければ最後に読めた控えを返す。 */

const SHELL = "noto-shell-v2";
const MEDIA = "noto-media-v2";
const KEEP = 800; /* 控えておく写真と地図タイルの数。超えたら古いものから捨てる */
const WAIT = 3000; /* 電波が弱いとき、応答を待つ時間(ミリ秒)。過ぎたら控えを見せる */

self.addEventListener("install", (ev) => {
  ev.waitUntil(shell().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, MEDIA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const here = url.origin === location.origin;

  /* GitHub への読み書きには一切触れない。保存のとき、古い控えに重ねてしまうため */
  if (url.hostname === "api.github.com") return;

  /* 画面そのものと、作品・企画展・市町境のデータ。
     データの ?v= や画面の ?id= は毎回変わるので、控えは付けずに持つ。
     app.js と styles.css の ?v= は版の番号なので、付けたまま持ち、違う版を混ぜない */
  if (here || /\/data\/[\w-]+\.json$/.test(url.pathname)) {
    ev.respondWith(newest(ev, /\.(js|css)$/.test(url.pathname) ? url.href : url.origin + url.pathname));
    return;
  }

  /* 写真・地図タイル・部品・書体は中身が変わらないので、一度読んだものを使い回す */
  if (/\.(jpe?g|png|webp|svg)$/i.test(url.pathname) || /^(unpkg\.com|fonts\.(googleapis|gstatic)\.com)$/.test(url.hostname)) {
    ev.respondWith(once(ev));
  }

  /* それ以外（アクセス解析・動画など）には触れない */
});

/* 画面と、画面が読み込む部品を控える。どの版を使うかは index.html から拾う */
async function shell() {
  const page = await fetch("./", { cache: "no-store" });
  const html = await page.clone().text();
  const parts = [...html.matchAll(/(?:src|href)="((?:app\.js|styles\.css|manifest\.|https:\/\/unpkg\.com\/)[^"]+)"/g)];
  const c = await caches.open(SHELL);
  await Promise.all([c.put("./", page), c.addAll(parts.map((m) => m[1]))]);
}

async function newest(ev, key) {
  const fresh = fetch(ev.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      ev.waitUntil(renew(key, copy).catch(() => {}));
    }
    return res;
  });
  const late = new Promise((ok) => setTimeout(ok, WAIT));
  const res = await Promise.race([fresh.catch(() => null), late]);
  if (res) return res;
  return await caches.match(key) || (ev.request.mode === "navigate" && await caches.match("./")) || fresh;
}

/* 控えを入れ替える。前の版の app.js などは残さない */
async function renew(key, res) {
  const c = await caches.open(SHELL);
  await c.put(key, res);
  const path = key.split("?")[0];
  const old = (await c.keys()).filter((k) => k.url !== key && k.url.split("?")[0] === path);
  await Promise.all(old.map((k) => c.delete(k)));
}

async function once(ev) {
  const { url } = ev.request;
  const hit = await caches.match(url);
  if (hit) return hit;
  /* 別のサイトの写真は、画面からの頼み方のままだと中身の読めない応答になり、控えに残せない。
     読み取りを許しているサイトなので、許可を求める形で取り直す。断られたら元の頼み方で取る */
  const res = await fetch(url, { mode: "cors", credentials: "omit" }).catch(() => fetch(ev.request));
  if (res.ok) {
    const copy = res.clone();
    ev.waitUntil(keep(url, copy).catch(() => {}));
  }
  return res;
}

async function keep(url, res) {
  const c = await caches.open(MEDIA);
  await c.put(url, res);
  const keys = await c.keys();
  await Promise.all(keys.slice(0, -KEEP).map((k) => c.delete(k)));
}
