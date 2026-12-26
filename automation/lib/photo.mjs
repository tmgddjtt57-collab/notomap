/* 写真の変換と見比べ。
   見比べるのは、Slack に届いた原寸の写真と、Instagram に出た写真が同じ1枚かどうか。
   番号だけで結び付けると、番号の付け替えや打ち間違いのときに
   まだ公開していない写真を載せてしまうので、必ず絵そのものを確かめる。 */

import sharp from "sharp";

const SKETCH = 192; /* 見比べるときに縮める長辺 */
const COARSE = 12;
const FINE = 32;

/* 地図の編集画面(app.js の prepImage)と同じ大きさ・画質にそろえる */
export async function toMapJpeg(buffer, { maxSide, quality }) {
  const { data, info } = await sharp(buffer, { failOn: "none" })
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/* 見比べるための小さな控え。どこを切り出しても同じ速さで平均色が出せる形で持つ。 */
export async function sketch(buffer) {
  const { data, info } = await sharp(buffer, { failOn: "none" })
    .rotate()
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .resize(SKETCH, SKETCH, { fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const row = w + 1;
  const sums = [0, 1, 2].map(() => new Float64Array(row * (h + 1)));
  sums.forEach((sum, c) => {
    const from = Math.min(c, channels - 1); /* 白黒の画像は1色しか持たない */
    for (let y = 1; y <= h; y++) {
      let line = 0;
      for (let x = 1; x <= w; x++) {
        line += data[((y - 1) * w + x - 1) * channels + from];
        sum[y * row + x] = sum[(y - 1) * row + x] + line;
      }
    }
  });
  return { w, h, row, sums };
}

/* 2枚が同じ写真かどうかを数で返す。
     score … 絵柄の一致。1 に近いほど同じ
     gap   … 色と明るさの差（0〜255）。色違いの別案を見分けるために使う
   Instagram は縦長・横長の写真を切り抜くので、原寸のどこを切り抜いたかも探す。 */
export function compare(official, original) {
  const ratio = official.w / official.h;
  const wide = original.w / original.h > ratio;
  const w = wide ? original.h * ratio : original.w;
  const h = wide ? original.h : original.w / ratio;
  const spareX = original.w - w;
  const spareY = original.h - h;
  const whole = { l: 0, t: 0, w: official.w, h: official.h };
  const target = { [COARSE]: tones(official, whole, COARSE), [FINE]: tones(official, whole, FINE) };
  const match = (grid, f) => relate(target[grid], tones(original, { l: spareX * f, t: spareY * f, w, h }, grid));

  if (spareX + spareY < 2) return match(FINE, 0.5);

  let at = 0.5;
  let best = { score: -1, gap: 255 };
  for (let i = 0; i <= 16; i++) {
    const r = match(COARSE, i / 16);
    if (r.score > best.score) { best = r; at = i / 16; }
  }
  if (best.score < 0.8) return best;
  best = match(FINE, at);
  for (let step = 1 / 32; step > 0.002; step /= 2) {
    for (const f of [at - step, at + step]) {
      if (f < 0 || f > 1) continue;
      const r = match(FINE, f);
      if (r.score > best.score) { best = r; at = f; }
    }
  }
  return best;
}

/* 手元の全作品（153枚）を Instagram と同じように切り抜き・圧縮して測った値:
   同じ写真は score 0.995 以上・gap 5 以下、別の作品は score 0.910 以下。
   迷うものは「違う写真」とみなす。そのときは Instagram の写真を使うだけで済む。 */
export function isSamePicture({ score, gap }) {
  return score >= 0.985 && gap <= 6;
}

/* 枠の中を grid×grid に分け、赤・緑・青の平均を並べる */
function tones(s, box, grid) {
  const out = new Float64Array(grid * grid * 3);
  let k = 0;
  for (const sum of s.sums) {
    for (let y = 0; y < grid; y++) {
      const y0 = box.t + (box.h * y) / grid;
      const y1 = box.t + (box.h * (y + 1)) / grid;
      for (let x = 0; x < grid; x++) {
        const x0 = box.l + (box.w * x) / grid;
        const x1 = box.l + (box.w * (x + 1)) / grid;
        out[k++] = (area(s, sum, x1, y1) - area(s, sum, x0, y1) - area(s, sum, x1, y0) + area(s, sum, x0, y0))
          / ((x1 - x0) * (y1 - y0));
      }
    }
  }
  return out;
}

function area(s, sum, x, y) {
  const x0 = Math.min(Math.floor(x), s.w);
  const y0 = Math.min(Math.floor(y), s.h);
  const x1 = Math.min(x0 + 1, s.w);
  const y1 = Math.min(y0 + 1, s.h);
  const fx = x - x0;
  const fy = y - y0;
  return (sum[y0 * s.row + x0] * (1 - fx) + sum[y0 * s.row + x1] * fx) * (1 - fy)
    + (sum[y1 * s.row + x0] * (1 - fx) + sum[y1 * s.row + x1] * fx) * fy;
}

function relate(a, b) {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n;
  mb /= n;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  let far = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    ab += x * y;
    aa += x * x;
    bb += y * y;
    far += (a[i] - b[i]) ** 2;
  }
  return { score: ab / (Math.sqrt(aa * bb) || 1), gap: Math.sqrt(far / n) };
}
