/* 通信の共通部品。一時的な失敗は、間をおいて何度かやり直す。
   実行の記録は誰でも読めるので、URL（鍵を含むことがある）は失敗の説明に入れない。 */

/* 人が直さないと動かない失敗。鍵の期限切れや権限の不足など。 */
export class ConnectionError extends Error {}

const PAUSE = Number(process.env.RETRY_MS || 2000);
const TRIES = 4;

export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function request(who, url, init = {}) {
  for (let tries = 1; ; tries++) {
    let res;
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(60000) });
      const body = Buffer.from(await res.arrayBuffer());
      if (res.status !== 429 && res.status < 500) {
        return { status: res.status, type: res.headers.get("content-type") || "", headers: res.headers, body };
      }
    } catch (e) {
      if (tries >= TRIES) throw new Error(`${who} につながりません（${e.cause?.code || e.name}）`);
    }
    if (tries >= TRIES) throw new Error(`${who} が応答しません（${res?.status}）`);
    const after = Number(res?.headers.get("retry-after"));
    await wait(after ? Math.min(after, 60) * 1000 : PAUSE * tries);
  }
}

export function parseJson(who, res) {
  try {
    return JSON.parse(res.body.toString("utf8"));
  } catch {
    throw new Error(`${who} から読めない応答が返りました（${res.status}）`);
  }
}
