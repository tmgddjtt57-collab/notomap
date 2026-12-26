/* 作品の本文を読む。Instagram と Slack のどちらも、ふだんはこの並びで書かれている:

     <日本語の詩>
     <英語の詩>

     作品名【English name】
     <場所, …, Japan>

     36°33’39.8”N 136°39’33.2”E

     Archive 147
     #タグ …                                                                     */

const NUMBER = "(?:archive|アーカイブ)\\s*(?:no\\.?|№|#|:|\\.)?\\s*(\\d{1,4})(?!\\d)";
const NUMBER_LINE = new RegExp(`^\\s*${NUMBER}\\s*(?:#.*)?$`, "gim"); /* 番号だけの行 */
const NUMBER_ANY = new RegExp(NUMBER, "gi");
const RELEASE = /^\s*公開(?:予定)?日\s*[:：]?\s*(?:(\d{4})\s*[-/.年]\s*)?(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?(?:\s*(?:\([^)]*\)|（[^）]*）))?(?:\s*(\d{1,2})\s*[:時]\s*(\d{2})?\s*分?)?\s*$/;

/* 見えない文字と、Instagram で改行の代わりに使われる記号だけの行を取り除く */
export function clean(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200b-\u200d\u2060\ufeff\u2800\u00ad]/g, (c) => (c === "\u200d" ? c : ""))
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((l) => (/^\s*[.．・]\s*$/.test(l) ? "" : l.replace(/\s+$/, "")))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* 作品番号。番号だけの行があればそれを、なければ文中の「Archive 148」を読む。
   「Archive 12 の続き」のように、ほかの作品に触れた文を番号と取り違えないため。 */
export function numbersIn(text) {
  const s = String(text || "").normalize("NFKC");
  const lines = [...s.matchAll(NUMBER_LINE)];
  return [...new Set((lines.length ? lines : [...s.matchAll(NUMBER_ANY)]).map((m) => Number(m[1])))];
}

/* 1つの文章に複数の作品が書かれていたら、作品ごとに分ける。
   番号とタグは本文の後ろに書かれるので、タグの並びが終わったところで区切る。
   番号が先に来る書き方なら、番号の行の手前で区切る。 */
export function splitWorks(text) {
  const body = clean(text);
  if (numbersIn(body).length <= 1) return body ? [body] : [];
  const lines = body.split("\n");
  const isMark = (l) => new RegExp(NUMBER_LINE.source, "i").test(l.normalize("NFKC"));
  const marks = lines.map((l, i) => (isMark(l) ? i : -1)).filter((i) => i >= 0);
  if (!marks.length) return [body];
  const leads = lines.slice(0, marks[0]).some((l) => l.trim());
  const cuts = [];
  for (let k = 1; k < marks.length; k++) {
    if (!leads) { cuts.push(marks[k]); continue; }
    let i = marks[k - 1] + 1;
    while (i < marks[k] && (!lines[i].trim() || /^\s*#/.test(lines[i]))) i++;
    cuts.push(i);
  }
  return [0, ...cuts].map((from, k) => lines.slice(from, cuts[k] ?? lines.length).join("\n").trim()).filter(Boolean);
}

/* 1作品ぶんの本文から、地図に載せるのに要るものを読み取る */
export function readWork(text, app, bounds) {
  const body = clean(text);
  const name = findName(body);
  return { n: numbersIn(body)[0] ?? null, title: findTitle(body, name), name, body, ...findPlace(body, app, bounds) };
}

/* 座標は、度分秒か、小数点以下3桁以上の10進か、Google マップの長い URL だけを認める。
   app.js の coords() は手入力向けで「2026 12 26」のような数字の並びも座標とみなすため、
   人が見ていない自動取り込みでは使えない。 */
export function findPlace(text, app, bounds) {
  const raw = String(text || "");
  const s = app.normalizeCoordText(raw); /* 1文字ずつの置き換えなので、位置は raw と変わらない */
  const found = [];
  for (const m of s.matchAll(new RegExp(app.DMS_RE.source, "g"))) {
    const c = app.coords(m[0]);
    if (c) found.push({ lat: c.lat, lng: c.lng, locationText: raw.slice(m.index, m.index + m[0].length).replace(/\s+/g, " ").trim() });
  }
  const decimals = [
    /!3d(\d{2}\.\d{3,})!4d(\d{3}\.\d{3,})/g,
    /[@=](\d{2}\.\d{3,})(?:,|%2C)\+?(\d{3}\.\d{3,})/g,
    /(?<![\d.])(\d{2}\.\d{3,})\s*°?\s*N?\s*[,\s]\s*(\d{3}\.\d{3,})(?!\d)/g,
  ];
  for (const re of decimals) {
    for (const m of s.matchAll(re)) found.push({ lat: Number(m[1]), lng: Number(m[2]), locationText: `${m[1]}, ${m[2]}` });
  }
  const inside = found.find((c) => c.lat >= bounds.south && c.lat <= bounds.north && c.lng >= bounds.west && c.lng <= bounds.east);
  if (inside) return { ...inside, far: false };
  return { lat: null, lng: null, locationText: "", far: found.length > 0 };
}

/* 「作品名【English name】」の行 */
function findName(body) {
  const m = body.match(/^(.*?)[【［]+(.+?)[】］]/m);
  return m ? { ja: m[1].trim(), en: m[2].trim() } : { ja: "", en: "" };
}

/* 題名は冒頭の日本語の詩を1行につなげたもの。手で登録してきた作品のほとんどがこの形。
   詩がなければ作品名、それもなければ英語の詩を使う。 */
function findTitle(body, name) {
  const head = [];
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!head.length && (!l || numbersIn(l).length)) continue; /* 空行と、先頭に書かれた番号は飛ばす */
    if (!l) break;
    if (/[【［]/.test(l) || l.startsWith("#") || numbersIn(l).length || /\d\s*[°º]/.test(l)) break;
    head.push(l);
  }
  const english = head.findIndex((l) => /[A-Za-z]/.test(l) && !/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(l));
  const poem = head.slice(0, english < 0 ? head.length : english);
  if (poem.some((l) => /[\u3040-\u30ff\u3400-\u9fff]/.test(l))) return poem.join(" ");
  return name.ja || head.join(" ") || name.en;
}

/* Slack の「公開日: 2026-12-30」の行を読み、本文からは外す。時刻は日本時間。 */
export function takeRelease(text, near = Date.now()) {
  let release = null;
  const body = String(text || "").split("\n").filter((l) => {
    const m = l.normalize("NFKC").match(RELEASE);
    if (!m) return true;
    release = releaseTime(m, near) ?? release;
    return false;
  }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { body, release };
}

function releaseTime([, y, mo, d, h, mi], near) {
  const at = (year) => {
    const t = Date.UTC(year, Number(mo) - 1, Number(d), Number(h || 0) - 9, Number(mi || 0));
    const back = new Date(t + 9 * 3600e3);
    return back.getUTCMonth() === Number(mo) - 1 && back.getUTCDate() === Number(d) ? t : null;
  };
  if (y) return at(Number(y));
  /* 年が書かれていなければ、いちばん近い日とみなす */
  const now = new Date(near).getUTCFullYear();
  return [now - 1, now, now + 1].map(at).filter((t) => t !== null)
    .sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0] ?? null;
}

/* ---- 同じ作品かどうか ---- */

/* 0〜1。番号・座標・タグ・場所の行を除いた文章が、どのくらい重なっているか */
export function likeText(a, b) {
  const x = pairs(a);
  const y = pairs(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  let total = 0;
  for (const [k, n] of x) { shared += Math.min(n, y.get(k) || 0); total += n; }
  for (const n of y.values()) total += n;
  return (2 * shared) / total;
}

function pairs(text) {
  const s = clean(text).normalize("NFKC").toLowerCase().split("\n")
    .filter((l) => !/^\s*#/.test(l) && !numbersIn(l).length && !/\d\s*[°º]/.test(l) && !/,\s*(japan|ishikawa|toyama|noto)/.test(l))
    .join("").replace(/[\s\p{P}\p{S}]/gu, "");
  const out = new Map();
  for (let i = 0; i < s.length - 1; i++) {
    const k = s.slice(i, i + 2);
    out.set(k, (out.get(k) || 0) + 1);
  }
  return out;
}

const plain = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");

const sameName = (a, b) => {
  const x = findName(clean(a));
  const y = findName(clean(b));
  return (!!plain(x.ja) && plain(x.ja) === plain(y.ja)) || (!!plain(x.en) && plain(x.en) === plain(y.en));
};

/* 番号が同じ2つが、同じ作品だと言えるか。作品名が同じか、文章がおおむね重なっていればよい。
   どちらかに本文らしい本文がなければ（「Archive 148」と写真だけ、など）番号を信じる。 */
export function agree(a, b) {
  return pairs(a).size < 4 || pairs(b).size < 4 || sameName(a, b) || likeText(a, b) >= 0.7;
}

/* 番号が違っても、同じ作品だと言えるか。番号の付け替えを見つけるためのもの。
   似た言葉で書かれた連作を取り違えないよう、作品名も文章もほぼ同じときに限る。 */
export function identical(a, b) {
  return sameName(a, b) && likeText(a, b) >= 0.9;
}
