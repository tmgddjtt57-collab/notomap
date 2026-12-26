/* 地図のデータを GitHub に書き込む。
   編集画面からの保存と重なったら、最新の内容を取り直して、同じ作品を重ね直す。 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { wait } from "./net.mjs";

export class Repo {
  constructor(root, branch) {
    this.root = root;
    this.branch = branch;
  }

  git(...args) {
    return execFileSync("git", args, { cwd: this.root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();
  }

  read(file) {
    const full = path.join(this.root, file);
    return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : null;
  }

  /* make は最新の内容を受け取り、書き込むファイル { パス: 中身 } を返す。何もなければ null */
  async commit(message, make) {
    for (let tries = 1; ; tries++) {
      this.git("fetch", "--quiet", "--depth=1", "origin", this.branch);
      this.git("reset", "--quiet", "--hard", "FETCH_HEAD");
      const files = make();
      if (!files) return null;
      for (const [file, body] of Object.entries(files)) {
        const full = path.join(this.root, file);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, body);
      }
      this.git("add", "--sparse", "--", ...Object.keys(files));
      if (!this.git("diff", "--cached", "--name-only")) return null;
      this.git("-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "--quiet", "-m", message);
      try {
        this.git("push", "--quiet", "origin", `HEAD:refs/heads/${this.branch}`);
        return this.git("rev-parse", "HEAD");
      } catch (e) {
        if (tries >= 6) throw new Error(`地図のデータを保存できませんでした: ${String(e.stderr || "").split("\n")[0]}`);
        await wait(1000 * tries);
      }
    }
  }
}
