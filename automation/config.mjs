/* 自動取り込みの設定。値を書き換えると動きが変わる。 */

export default {
  /* Slack に届いた作品を載せる時期
       "official" … Instagram に出てから載せる。それまで地図には出さない
       "arrival"  … Slack に届いたらすぐ載せる */
  slackTiming: "official",

  /* Slack に同じ写真の原寸があれば、そちらを使う。
     false にすると、いつも Instagram の写真（切り抜かれていることがある）を使う。 */
  preferSlackPhoto: true,

  /* Slack をさかのぼって読む日数 */
  slackDays: 120,

  /* Slack の絵文字。上の2つは人が付ける指示、下の3つは取り込み係が付ける状態 */
  marks: {
    publish: "world_map", /* 🗺️ Instagram を待たずに載せる */
    skip: "no_entry_sign", /* 🚫 載せない */
    waiting: "eyes", /* 👀 Instagram に出るのを待っている */
    done: "white_check_mark", /* ✅ 地図に載せた */
    trouble: "warning", /* ⚠️ 人の確認が要る */
  },

  /* この範囲の外の座標は打ち間違いとみなし、載せずに知らせる（金沢市から珠洲市・氷見市まで） */
  bounds: { south: 36.4, north: 37.7, west: 136.4, east: 137.5 },
};
