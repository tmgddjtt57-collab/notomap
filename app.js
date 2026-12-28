/* のとのおと美術館デジタルマップ
   構成:
     1. 設定          2. 自治体データ    3. 多言語
     4. 状態          5. 起動と結線      6. 表示
     7. 地図          8. 編集フォーム    9. 位置情報
    10. GitHub 連携  11. 共通処理    12. アクセス解析
    13. 企画展       14. 作品データの点検
*/

/* ============================ 1. 設定 ============================ */

const REPO = "tmgddjtt57-collab/notomap";
const BRANCH = "main";
const DATA = "data/spots.json";
const MEDIA = "media/spots";
const SCENES = "media/scenes";          /* 原風景の写真 */
const SHOWS = "data/exhibitions.json";  /* 企画展 */
const AREAS = "data/areas.json";        /* 市町の境界 */
const PASS = "noto2026";

/* Google アナリティクス(GA4)の測定ID。G-XXXXXXXXXX の形。公開しても問題のない値。
   空のままなら、解析は読み込まれず、メニューの「アクセス解析」も出ない。 */
const GA_ID = "";

/* 保存キーは従来のまま。更新後も token と言語設定を引き継ぐ。 */
const LS = "noto-no-oto-spots-v5";
const LANG = "noto-no-oto-lang";
const EDIT = "noto-no-oto-editor";
const GHCFG = "noto-no-oto-gh-cfg";
const GHTOKEN = "noto-no-oto-gh-token";
const THEME = "noto-no-oto-theme";
const TEXTSIZE = "noto-no-oto-textsize";
const VIEW = "noto-no-oto-view";
const FORMDRAFT = "noto-no-oto-form-draft";
const LS_SHOWS = "noto-no-oto-shows-v1";
const SHOWDRAFT = "noto-no-oto-show-draft";
const ANALYTICS = "noto-no-oto-analytics"; /* "off" なら測らない。編集者として使った端末も "off" にする */

const MAX_SIDE = 1280;
const JPEG_Q = 0.78;
const NEAR_KM = 30; /* 座標から自治体を推定するときの上限距離 */
const COAST_KM = 1.5; /* 海の上の座標を、いちばん近い市町のものとみなす距離 */
const EDGE_KM = 0.3; /* 市境からこの距離までは、本文に書かれた市町を採る（境界データの粗さの分） */

/* ======================== 2. 自治体データ ======================== */

/* 能登地方12市町（河北郡の津幡町・内灘町を含む）+ 氷見市 + 金沢市。
   lat/lng は役所の位置で、境界のデータを読めないときの推定に使う。
   aliases は本文・ハッシュタグの表記ゆれと、判別できる地名。 */
const MUNICIPAL = [
  { ja: "七尾市", en: "Nanao", ko: "나나오시", zh: "七尾市", lat: 37.0433, lng: 136.9676,
    aliases: ["七尾", "nanao", "和倉", "wakura", "中島町"] },
  { ja: "輪島市", en: "Wajima", ko: "와지마시", zh: "轮岛市", lat: 37.3906, lng: 136.8991,
    aliases: ["輪島", "wajima", "outerwajima", "門前", "monzen", "白米千枚田", "曽々木",
              "のと里山空港", "noto satoyama airport", "notosatoyamaairport"] },
  { ja: "珠洲市", en: "Suzu", ko: "스즈시", zh: "珠洲市", lat: 37.4360, lng: 137.2611,
    aliases: ["珠洲", "suzu", "禄剛崎", "見附島"] },
  { ja: "羽咋市", en: "Hakui", ko: "하쿠이시", zh: "羽咋市", lat: 36.8931, lng: 136.7792,
    aliases: ["羽咋", "hakui", "千里浜", "chirihama"] },
  { ja: "かほく市", en: "Kahoku", ko: "가호쿠시", zh: "河北市", lat: 36.7166, lng: 136.7085,
    aliases: ["かほく", "kahoku", "高松町", "宇ノ気"] },
  { ja: "津幡町", en: "Tsubata", ko: "쓰바타마치", zh: "津幡町", lat: 36.6683, lng: 136.7292,
    aliases: ["津幡", "tsubata", "倶利伽羅", "河北潟"] },
  { ja: "内灘町", en: "Uchinada", ko: "우치나다마치", zh: "内滩町", lat: 36.6486, lng: 136.6503,
    aliases: ["内灘", "uchinada"] },
  { ja: "志賀町", en: "Shika", ko: "시카마치", zh: "志贺町", lat: 37.0061, lng: 136.7791,
    aliases: ["志賀", "shika", "富来", "巌門", "増穂浦"] },
  { ja: "宝達志水町", en: "Hodatsushimizu", ko: "호다쓰시미즈마치", zh: "宝达志水町", lat: 36.8089, lng: 136.7981,
    aliases: ["宝達志水", "宝達", "志水", "hodatsushimizu", "hodatsu"] },
  { ja: "中能登町", en: "Nakanoto", ko: "나카노토마치", zh: "中能登町", lat: 36.9391, lng: 136.8770,
    aliases: ["中能登", "nakanoto", "鹿島", "鳥屋", "鹿西"] },
  { ja: "穴水町", en: "Anamizu", ko: "아나미즈마치", zh: "穴水町", lat: 37.2288, lng: 136.9062,
    aliases: ["穴水", "anamizu"] },
  { ja: "能登町", en: "Noto Town", ko: "노토초", zh: "能登町", lat: 37.3062, lng: 137.1520,
    aliases: ["能登町", "noto town", "nototown", "宇出津", "小木", "九十九湾", "恋路"] },
  { ja: "氷見市", en: "Himi", ko: "히미시", zh: "冰见市", lat: 36.8570, lng: 136.9876,
    aliases: ["氷見", "himi", "himi city", "himicity", "히미", "冰见"] },
  { ja: "金沢市", en: "Kanazawa", ko: "가나자와시", zh: "金泽市", lat: 36.5613, lng: 136.6562,
    aliases: ["金沢", "kanazawa"] },
];

/* どの自治体にも当てはまらないときの既定 */
const REGION = { ja: "能登半島", en: "Noto Peninsula", ko: "노토반도", zh: "能登半岛" };

/* 地図の初期表示範囲（能登半島と氷見市が収まる矩形） */
const HOME_BOUNDS = [[36.62, 136.48], [37.58, 137.40]];


/* ========================== 3. 多言語 ========================== */

const I = {
  ja: {
    siteTitle: "のとのおと美術館デジタルマップ",
    eyebrow: "Noto Peninsula Digital Museum",
    skipToMap: "本文へ移動",
    museum: "のとのおと美術館",
    museumAria: "のとのおと美術館のサイトを新しいタブで開く",
    language: "言語",
    display: "表示",
    theme: "配色",
    themeSystem: "端末に合わせる",
    themeLight: "明るい",
    themeDark: "暗い",
    textSize: "文字の大きさ",
    textNormal: "標準",
    textLarge: "大きい",
    role: "権限",
    viewerMode: "閲覧者",
    editorMode: "編集者",
    editorTools: "編集者の道具",
    syncButton: "GitHub に接続",
    exportButton: "JSON を書き出す",
    importButton: "JSON を読み込む",
    regionEyebrow: "能登半島・氷見市",
    regionTitle: "ここに収蔵された風景には、すべて住所がある。",
    regionCopy: "能登と氷見を歩き、出会った風景を、AIを使って美術史のさまざまな視点から描き直しました。すべての作品には、その原風景が存在します。",
    groups: "市区町村",
    groupsHint: "市区町村を選ぶと、地図と作品一覧が絞り込まれます。",
    all: "すべて",
    photos: "収蔵作品",
    photoCount: "{count}点",
    newPost: "新しく投稿",
    editorPanel: "編集パネル",
    formTitle: "作品を地図に載せる",
    formTitleEdit: "投稿を修正",
    editingNotice: "「{title}」を修正しています。",
    uploadPhoto: "作品の画像",
    choosePhoto: "作品の画像を選ぶ（複数可）",
    addPhoto: "作品の画像を追加",
    currentPhotos: "登録済みの画像",
    newPhotos: "追加する画像",
    removePhoto: "{name}を削除",
    photoRemoved: "画像を1枚外しました。保存すると反映されます。",
    pasteImport: "貼り付けて自動入力",
    pastePlaceholder: "タイトル・説明・位置情報をまとめて貼り付け",
    applyPaste: "反映する",
    title: "タイトル",
    description: "説明",
    locationInfo: "位置情報",
    locationHint: "「37°22'14.5\"N 137°14'25.7\"E」や「37.370694, 137.240472」の形式で入力できます。",
    currentLocation: "現在地を使う",
    pickOnMap: "地図で指定",
    pickOnMapActive: "地図を押して位置を決めてください。",
    group: "市区町村",
    groupAuto: "自動で判定",
    latitude: "緯度",
    longitude: "経度",
    coordDetail: "緯度・経度を直接入力",
    delete: "削除",
    deleteConfirm: "「{title}」を削除します。よろしいですか。",
    deleted: "投稿を削除しました。",
    reset: "入力を消す",
    cancelEdit: "修正をやめる",
    save: "地図に表示",
    saveEdit: "修正を保存",
    detail: "作品の詳細",
    close: "閉じる",
    edit: "この投稿を修正",
    editShort: "修正",
    editorAccess: "Editor access",
    passkeyTitle: "編集者パスワードを入力",
    passkeyCopy: "編集者画面は閲覧者用とは別にしています。",
    password: "パスワード",
    passkeyError: "パスワードが違います。",
    cancel: "キャンセル",
    unlock: "開く",
    syncTitle: "全デバイスに反映",
    syncCopy: "GitHub token を入れると、投稿・修正・削除が公開サイトの data/spots.json と media/spots に保存されます。",
    repo: "リポジトリ",
    branch: "ブランチ",
    token: "GitHub token",
    tokenCopy: "token はこのブラウザ内だけに保存されます。",
    tokenStored: "このブラウザに保存済みの token があります。新しい token を入れると置き換わります。",
    connect: "接続",
    postComplete: "投稿が完了しました。地図に反映しました。",
    updateComplete: "修正を保存しました。",
    postCompleteMany: "{count}件の投稿が完了しました。",
    noPhotos: "当てはまる作品がありません。",
    noPreview: "画像を選ぶと、ここに表示されます。",
    photoTitle: "作品{index}のタイトル",
    photoDescription: "作品{index}の説明",
    photoLocation: "作品{index}の位置情報",
    invalidLocation: "位置情報を確認してください。タイトルと位置情報は必須です。",
    saving: "GitHub に保存しています。",
    syncRequired: "全デバイスに保存するため、先に GitHub に接続してください。",
    syncConnected: "GitHub に接続しました。投稿を全デバイスに保存できます。",
    syncSaved: "GitHub に保存しました。すべてのデバイスに反映されます。",
    syncFailed: "GitHub への保存に失敗しました。",
    tokenInvalid: "GitHub token が無効か期限切れです。新しい token を発行して入れ直してください。",
    mapLibraryMissing: "地図ライブラリを読み込めませんでした。通信状況を確認してください。",
    selected: "選択中",
    showMore: "続きを読む",
    showLess: "閉じる",
    find: "作品を探す",
    search: "検索",
    searchPlaceholder: "題名・説明・地名・タグ",
    searchClear: "検索語を消す",
    topics: "様式・主題",
    artists: "作家",
    clearFilters: "絞り込みを解除",
    sortBy: "並べ替え",
    sortNew: "新着順",
    sortOld: "古い順",
    sortArchive: "Archive番号順",
    sortTitle: "題名順",
    viewList: "作品一覧",
    viewGrid: "ギャラリー",
    viewMode: "表示の形",
    share: "共有",
    linkCopied: "リンクをコピーしました。",
    route: "ここへ行く",
    cardImage: "カード画像",
    cardMaking: "カード画像を作っています。",
    cardDone: "カード画像を保存しました。",
    cardFailed: "カード画像を作れませんでした。",
    takenAt: "撮影日",
    postedAt: "投稿日",
    prevWork: "前の作品",
    nextWork: "次の作品",
    nearby: "近くの作品",
    draft: "下書き",
    isDraft: "下書きにする（公開しない）",
    draftRestored: "書きかけの入力を戻しました。",
    undo: "元に戻す",
    restored: "投稿を元に戻しました。",
    exifLocation: "写真の撮影位置を読み取りました。",
    layerStandard: "標準地図",
    layerPhoto: "航空写真",
    layerPale: "淡色地図",
    bulk: "市区町村を一括で変える",
    bulkTitle: "市区町村の一括付け替え",
    bulkFrom: "対象",
    bulkTo: "変更先",
    bulkAll: "いま絞り込んでいる分",
    bulkCount: "{count}件が対象です。",
    bulkDone: "{count}件の市区町村を変えました。",
    bulkApply: "まとめて変える",
    menu: "メニュー",
    menuSite: "このサイト",
    shareSite: "サイトを共有",
    installApp: "ホーム画面に追加",
    feedLink: "新着をRSSで読む",
    clusterLabel: "{count}点の作品をまとめて表示",
    analytics: "アクセス解析",
    analyticsNote: "サイトの改善のため、Google アナリティクスで閲覧状況（見られた作品・端末・おおまかな地域など）を集計しています。名前や連絡先などは集めず、広告には使いません。Cookie を使います。",
    analyticsOn: "協力する",
    analyticsOff: "協力しない",
    analyticsDnt: "ブラウザの「トラッキング拒否」設定を尊重し、測定していません。",
    analyticsLink: "Google によるデータの取り扱い",
    shows: "企画展",
    allShows: "すべての企画展を見る（{count}）",
    fewerShows: "少なく表示",
    showBy: "企画：{name}",
    showWorks: "出品作品",
    showSize: "{count}点",
    showBack: "企画展を出る",
    showStart: "1点目から見る",
    showOrder: "{n}点目",
    newShow: "企画展をつくる",
    editShow: "企画展を修正",
    showName: "展覧会名",
    showNameHint: "【 】の中に英語の題を書くと、英語の画面に出ます。例：夕暮れを追って【Chasing the Dusk】",
    curator: "企画した人",
    statement: "企画趣旨",
    statementHint: "誰に、どんな能登を見せたいか。なぜこの作品を、この順番で並べたのか。",
    pickWorks: "作品を選ぶ",
    pickHint: "作品一覧の「加える」を押した順に並びます。検索や、作家・様式での絞り込みも使えます。5〜10点が目安です。",
    addWork: "加える",
    addedWork: "{n}点目（外す）",
    picked: "{count}点を選択中",
    pickDone: "選び終わる",
    noWorksYet: "まだ作品がありません。",
    moveUp: "「{title}」を前へ",
    moveDown: "「{title}」を後ろへ",
    removeWork: "「{title}」を外す",
    saveShow: "企画展を保存",
    showInvalid: "展覧会名を書き、作品を1点以上選んでください。",
    showSaved: "企画展を下書きとして保存しました。",
    showPublished: "企画展を公開しました。",
    showDeleted: "企画展を削除しました。",
    showDeleteConfirm: "企画展「{title}」を削除します。作品は消えません。よろしいですか。",
    worlds: "この場所の見かた",
    worldArt: "作品",
    worldReality: "原風景",
    worldSound: "音と動画",
    worldVisit: "現地",
    directions: "北,北東,東,南東,南,南西,西,北西",
    facing: "{dir}を向いて撮影",
    showOnMap: "地図で確かめる",
    onYouTube: "YouTube で見る",
    seeReality: "原風景と見比べる",
    seeArt: "作品に戻る",
    worldFields: "原風景の写真・動画",
    sceneHint: "作品の画面に「原風景」として出ます。撮影日の違う写真を足すと、年月を切り替えて見られます。人の顔、車のナンバー、個人の家が分かる写真は避けてください。",
    sceneKeep: "載るのは縮小した写真です。元の写真は別に保管してください。一度載せた写真は、あとで外しても GitHub の記録に残ります。",
    chooseScene: "原風景の写真を選ぶ",
    sceneDate: "原風景{index}の撮影日",
    removeScene: "原風景{index}を外す",
    sceneUnreadable: "開けない形式の写真がありました。JPEG にして選び直してください。",
    videoUrl: "NOTO no Oto の動画（YouTube の URL）",
    videoInvalid: "動画の欄には、YouTube の URL を貼ってください。",
    check: "作品データの点検",
    checkFound: "確かめたいところが{count}件あります。",
    checkClear: "食い違いは見つかりませんでした。",
    checkComparing: "同じ番号の絵を見比べています。",
    checkArea: "座標は{to}にありますが、分類は{from}です。",
    checkGroup: "市区町村の一覧に「{from}」という別の項目で出ています。",
    checkFar: "座標が{near}から{km}km離れた海の上などにあります。打ち間違いがないか確かめてください。",
    checkTwin: "同じ絵が{count}回載っています。",
    checkNoNumber: "Archive 番号がありません。",
    checkMissing: "地図にない番号：{list}",
    checkFix: "{to}に直す",
    checkOpen: "作品を開く",
    checkFixed: "分類を{to}に直しました。",
    checkSource: "市町の境界は「国土数値情報（行政区域データ）」（国土交通省）を加工したものです。",
    curatorHint: "サイトに公開されます。班の名前やニックネームでもかまいません。",
    checkText: "説明文には{named}とありますが、座標は{to}にあります。",
  },
  en: {
    siteTitle: "Noto no Oto Museum Digital Map",
    eyebrow: "Noto Peninsula Digital Museum",
    skipToMap: "Skip to main content",
    museum: "Noto no Oto Museum",
    museumAria: "Open the Noto no Oto Museum site in a new tab",
    language: "Language",
    display: "Display",
    theme: "Colour theme",
    themeSystem: "Match device",
    themeLight: "Light",
    themeDark: "Dark",
    textSize: "Text size",
    textNormal: "Standard",
    textLarge: "Large",
    role: "Role",
    viewerMode: "Viewer",
    editorMode: "Editor",
    editorTools: "Editor tools",
    syncButton: "Connect to GitHub",
    exportButton: "Export JSON",
    importButton: "Import JSON",
    regionEyebrow: "Noto Peninsula and Himi City",
    regionTitle: "Every landscape in this collection has an address.",
    regionCopy: "We walked through Noto and Himi and used AI to repaint the landscapes we met through the many eyes of art history. Behind every work, its original scene exists.",
    groups: "Municipality",
    groupsHint: "Choose a municipality to filter the map and the works.",
    all: "All",
    photos: "Collection",
    photoCount: "{count}",
    newPost: "New post",
    editorPanel: "Editor panel",
    formTitle: "Put a work on the map",
    formTitleEdit: "Edit this post",
    editingNotice: "Editing “{title}”.",
    uploadPhoto: "Image of the work",
    choosePhoto: "Choose images",
    addPhoto: "Add images",
    currentPhotos: "Images already saved",
    newPhotos: "Images to add",
    removePhoto: "Remove {name}",
    photoRemoved: "One image removed. Save to apply.",
    pasteImport: "Paste to fill in",
    pastePlaceholder: "Paste a title, description and location together",
    applyPaste: "Apply",
    title: "Title",
    description: "Description",
    locationInfo: "Location",
    locationHint: "Accepts 37°22'14.5\"N 137°14'25.7\"E or 37.370694, 137.240472.",
    currentLocation: "Use current location",
    pickOnMap: "Pick on map",
    pickOnMapActive: "Tap the map to set the location.",
    group: "Municipality",
    groupAuto: "Detected automatically",
    latitude: "Latitude",
    longitude: "Longitude",
    coordDetail: "Enter latitude and longitude directly",
    delete: "Delete",
    deleteConfirm: "Delete “{title}”?",
    deleted: "The post was deleted.",
    reset: "Clear the form",
    cancelEdit: "Stop editing",
    save: "Add to map",
    saveEdit: "Save changes",
    detail: "About this work",
    close: "Close",
    edit: "Edit this post",
    editShort: "Edit",
    editorAccess: "Editor access",
    passkeyTitle: "Enter the editor password",
    passkeyCopy: "The editor view is separate from the viewer one.",
    password: "Password",
    passkeyError: "That password is not correct.",
    cancel: "Cancel",
    unlock: "Open",
    syncTitle: "Publish to every device",
    syncCopy: "With a GitHub token, posts, edits and deletions are saved to data/spots.json and media/spots on the published site.",
    repo: "Repository",
    branch: "Branch",
    token: "GitHub token",
    tokenCopy: "The token is stored only in this browser.",
    tokenStored: "A token is already saved in this browser. Entering a new one replaces it.",
    connect: "Connect",
    postComplete: "Posted. It is now on the map.",
    updateComplete: "Your changes were saved.",
    postCompleteMany: "{count} posts published.",
    noPhotos: "No works match.",
    noPreview: "Chosen images appear here.",
    photoTitle: "Title for work {index}",
    photoDescription: "Description for work {index}",
    photoLocation: "Location for work {index}",
    invalidLocation: "Check the location. A title and a location are required.",
    saving: "Saving to GitHub.",
    syncRequired: "Connect to GitHub first to save this for every device.",
    syncConnected: "Connected to GitHub. Posts can now be saved for every device.",
    syncSaved: "Saved to GitHub. It will appear on every device.",
    syncFailed: "Saving to GitHub failed.",
    tokenInvalid: "The GitHub token is invalid or has expired. Issue a new token and enter it again.",
    mapLibraryMissing: "The map library could not be loaded. Please check your connection.",
    selected: "Selected",
    showMore: "Read more",
    showLess: "Show less",
    find: "Find works",
    search: "Search",
    searchPlaceholder: "Title, text, place or tag",
    searchClear: "Clear the search",
    topics: "Style and theme",
    artists: "Artists",
    clearFilters: "Clear filters",
    sortBy: "Sort",
    sortNew: "Newest first",
    sortOld: "Oldest first",
    sortArchive: "By archive number",
    sortTitle: "By title",
    viewList: "List",
    viewGrid: "Gallery",
    viewMode: "View",
    share: "Share",
    linkCopied: "Link copied.",
    route: "Directions",
    cardImage: "Card image",
    cardMaking: "Making the card image.",
    cardDone: "Card image saved.",
    cardFailed: "The card image could not be made.",
    takenAt: "Taken",
    postedAt: "Posted",
    prevWork: "Previous",
    nextWork: "Next",
    nearby: "Nearby works",
    draft: "Draft",
    isDraft: "Keep as a draft (not published)",
    draftRestored: "Your unsaved entry was restored.",
    undo: "Undo",
    restored: "The post was restored.",
    exifLocation: "Location read from the photo.",
    layerStandard: "Standard",
    layerPhoto: "Aerial",
    layerPale: "Pale",
    bulk: "Reassign municipalities",
    bulkTitle: "Reassign municipalities",
    bulkFrom: "From",
    bulkTo: "To",
    bulkAll: "Everything currently filtered",
    bulkCount: "{count} works selected.",
    bulkDone: "{count} works reassigned.",
    bulkApply: "Reassign",
    menu: "Menu",
    menuSite: "This site",
    shareSite: "Share this site",
    installApp: "Add to home screen",
    feedLink: "Follow with RSS",
    clusterLabel: "{count} works grouped here",
    analytics: "Analytics",
    analyticsNote: "To improve this site, we use Google Analytics to count visits (which works were viewed, device type, rough region). We do not collect names or contact details, and the data is not used for ads. Cookies are used.",
    analyticsOn: "Allow",
    analyticsOff: "Don't allow",
    analyticsDnt: "Your browser's Do Not Track setting is respected, so nothing is measured.",
    analyticsLink: "How Google uses data",
    shows: "Exhibitions",
    allShows: "See all exhibitions ({count})",
    fewerShows: "Show fewer",
    showBy: "Curated by {name}",
    showWorks: "Works on show",
    showSize: "{count} works",
    showBack: "Leave the exhibition",
    showStart: "Start with the first work",
    showOrder: "Work {n}",
    newShow: "Create an exhibition",
    editShow: "Edit the exhibition",
    showName: "Exhibition title",
    showNameHint: "Write the English title inside 【 】 to show it on the English screen.",
    curator: "Curator",
    statement: "Curator's statement",
    statementHint: "Who is this for, and which Noto should they see? Why these works, in this order?",
    pickWorks: "Choose works",
    pickHint: "Works line up in the order you press “Add” in the list. Search and filters work too. Aim for 5 to 10 works.",
    addWork: "Add",
    addedWork: "No. {n} (remove)",
    picked: "{count} chosen",
    pickDone: "Done",
    noWorksYet: "No works yet.",
    moveUp: "Move “{title}” earlier",
    moveDown: "Move “{title}” later",
    removeWork: "Remove “{title}”",
    saveShow: "Save the exhibition",
    showInvalid: "Write a title and choose at least one work.",
    showSaved: "The exhibition was saved as a draft.",
    showPublished: "The exhibition is now open.",
    showDeleted: "The exhibition was deleted.",
    showDeleteConfirm: "Delete the exhibition “{title}”? The works will stay.",
    worlds: "Ways to see this place",
    worldArt: "The work",
    worldReality: "The scene",
    worldSound: "Its sound",
    worldVisit: "Go there",
    directions: "north,north-east,east,south-east,south,south-west,west,north-west",
    facing: "Taken facing {dir}",
    showOnMap: "See it on the map",
    onYouTube: "Watch on YouTube",
    seeReality: "Compare with the scene",
    seeArt: "Back to the work",
    worldFields: "Photos of the scene, video",
    sceneHint: "Shown on the work's screen as “The scene”. Add photos from other dates to step through time. Avoid photos that show faces, number plates or private homes.",
    sceneKeep: "A reduced copy is published. Keep the original photo elsewhere. A photo you have published stays in the GitHub history even after you remove it here.",
    chooseScene: "Choose photos of the scene",
    sceneDate: "Date of scene photo {index}",
    removeScene: "Remove scene photo {index}",
    sceneUnreadable: "One photo could not be opened. Convert it to JPEG and choose it again.",
    videoUrl: "NOTO no Oto video (YouTube URL)",
    videoInvalid: "Paste a YouTube URL in the video field.",
    check: "Check the data",
    checkFound: "{count} things to look at.",
    checkClear: "Nothing inconsistent was found.",
    checkComparing: "Comparing images that share a number.",
    checkArea: "The location is in {to}, but it is filed under {from}.",
    checkGroup: "It appears in the municipality list as a separate entry, “{from}”.",
    checkFar: "The location is {km} km away from {near}, for example at sea. Check it for typing mistakes.",
    checkTwin: "The same image is posted {count} times.",
    checkNoNumber: "It has no Archive number.",
    checkMissing: "Numbers not on the map: {list}",
    checkFix: "Change to {to}",
    checkOpen: "Open the work",
    checkFixed: "Now filed under {to}.",
    checkSource: "Municipal boundaries are adapted from National Land Numerical Information (Administrative Areas), MLIT, Japan.",
    curatorHint: "This name is published. A team name or nickname is fine.",
    checkText: "The text says {named}, but the location is in {to}.",
  },
  ko: {
    siteTitle: "노토노오토 미술관 디지털 지도",
    eyebrow: "Noto Peninsula Digital Museum",
    skipToMap: "본문으로 이동",
    museum: "노토노오토 미술관",
    museumAria: "노토노오토 미술관 사이트를 새 탭에서 열기",
    language: "언어",
    display: "표시",
    theme: "색상",
    themeSystem: "기기 설정 따르기",
    themeLight: "밝게",
    themeDark: "어둡게",
    textSize: "글자 크기",
    textNormal: "보통",
    textLarge: "크게",
    role: "권한",
    viewerMode: "열람자",
    editorMode: "편집자",
    editorTools: "편집 도구",
    syncButton: "GitHub 연결",
    exportButton: "JSON 내보내기",
    importButton: "JSON 가져오기",
    regionEyebrow: "노토반도・히미시",
    regionTitle: "이곳에 소장된 풍경에는 모두 주소가 있다.",
    regionCopy: "노토와 히미를 걸으며 만난 풍경을 AI를 활용해 미술사의 여러 시선으로 다시 그렸습니다. 모든 작품에는 그 원풍경이 존재합니다.",
    groups: "시정촌",
    groupsHint: "시정촌을 선택하면 지도와 작품 목록이 좁혀집니다.",
    all: "전체",
    photos: "소장 작품",
    photoCount: "{count}점",
    newPost: "새 게시",
    editorPanel: "편집 패널",
    formTitle: "작품을 지도에 올리기",
    formTitleEdit: "게시물 수정",
    editingNotice: "“{title}”을(를) 수정하고 있습니다.",
    uploadPhoto: "작품 이미지",
    choosePhoto: "작품 이미지 선택(여러 장 가능)",
    addPhoto: "작품 이미지 추가",
    currentPhotos: "저장된 이미지",
    newPhotos: "추가할 이미지",
    removePhoto: "{name} 삭제",
    photoRemoved: "이미지 한 장을 뺐습니다. 저장하면 반영됩니다.",
    pasteImport: "붙여넣어 자동 입력",
    pastePlaceholder: "제목・설명・위치 정보를 한꺼번에 붙여넣기",
    applyPaste: "반영",
    title: "제목",
    description: "설명",
    locationInfo: "위치 정보",
    locationHint: "37°22'14.5\"N 137°14'25.7\"E 또는 37.370694, 137.240472 형식을 지원합니다.",
    currentLocation: "현재 위치 사용",
    pickOnMap: "지도에서 지정",
    pickOnMapActive: "지도를 눌러 위치를 정하세요.",
    group: "시정촌",
    groupAuto: "자동 판정",
    latitude: "위도",
    longitude: "경도",
    coordDetail: "위도・경도 직접 입력",
    delete: "삭제",
    deleteConfirm: "“{title}”을(를) 삭제할까요?",
    deleted: "게시물을 삭제했습니다.",
    reset: "입력 지우기",
    cancelEdit: "수정 취소",
    save: "지도에 표시",
    saveEdit: "수정 저장",
    detail: "작품 상세",
    close: "닫기",
    edit: "이 게시물 수정",
    editShort: "수정",
    editorAccess: "Editor access",
    passkeyTitle: "편집자 비밀번호 입력",
    passkeyCopy: "편집자 화면은 열람자용과 분리되어 있습니다.",
    password: "비밀번호",
    passkeyError: "비밀번호가 올바르지 않습니다.",
    cancel: "취소",
    unlock: "열기",
    syncTitle: "모든 기기에 반영",
    syncCopy: "GitHub token을 입력하면 게시・수정・삭제가 공개 사이트에 저장됩니다.",
    repo: "저장소",
    branch: "브랜치",
    token: "GitHub token",
    tokenCopy: "token은 이 브라우저에만 저장됩니다.",
    tokenStored: "이 브라우저에 저장된 token이 있습니다. 새 token을 입력하면 교체됩니다.",
    connect: "연결",
    postComplete: "게시했습니다. 지도에 반영했습니다.",
    updateComplete: "수정을 저장했습니다.",
    postCompleteMany: "{count}건을 게시했습니다.",
    noPhotos: "해당하는 작품이 없습니다.",
    noPreview: "선택한 이미지가 여기에 표시됩니다.",
    photoTitle: "작품 {index}의 제목",
    photoDescription: "작품 {index}의 설명",
    photoLocation: "작품 {index}의 위치 정보",
    invalidLocation: "위치 정보를 확인해 주세요. 제목과 위치는 필수입니다.",
    saving: "GitHub에 저장하고 있습니다.",
    syncRequired: "모든 기기에 저장하려면 먼저 GitHub에 연결하세요.",
    syncConnected: "GitHub에 연결되었습니다.",
    syncSaved: "GitHub에 저장했습니다.",
    syncFailed: "GitHub 저장에 실패했습니다.",
    tokenInvalid: "GitHub token이 유효하지 않거나 만료되었습니다. 새 token을 발급해 다시 입력해 주세요.",
    mapLibraryMissing: "지도 라이브러리를 불러오지 못했습니다.",
    selected: "선택됨",
    showMore: "더 보기",
    showLess: "접기",
    find: "작품 찾기",
    search: "검색",
    searchPlaceholder: "제목・설명・지명・태그",
    searchClear: "검색어 지우기",
    topics: "양식・주제",
    artists: "작가",
    clearFilters: "필터 해제",
    sortBy: "정렬",
    sortNew: "최신순",
    sortOld: "오래된순",
    sortArchive: "Archive 번호순",
    sortTitle: "제목순",
    viewList: "작품 목록",
    viewGrid: "갤러리",
    viewMode: "보기 형식",
    share: "공유",
    linkCopied: "링크를 복사했습니다.",
    route: "길찾기",
    cardImage: "카드 이미지",
    cardMaking: "카드 이미지를 만들고 있습니다.",
    cardDone: "카드 이미지를 저장했습니다.",
    cardFailed: "카드 이미지를 만들지 못했습니다.",
    takenAt: "촬영일",
    postedAt: "게시일",
    prevWork: "이전 작품",
    nextWork: "다음 작품",
    nearby: "가까운 작품",
    draft: "초안",
    isDraft: "초안으로 저장(비공개)",
    draftRestored: "작성 중이던 입력을 복원했습니다.",
    undo: "되돌리기",
    restored: "게시물을 복원했습니다.",
    exifLocation: "사진에서 촬영 위치를 읽었습니다.",
    layerStandard: "표준 지도",
    layerPhoto: "항공사진",
    layerPale: "담색 지도",
    bulk: "시정촌 일괄 변경",
    bulkTitle: "시정촌 일괄 변경",
    bulkFrom: "대상",
    bulkTo: "변경 후",
    bulkAll: "현재 필터된 전체",
    bulkCount: "{count}건이 대상입니다.",
    bulkDone: "{count}건의 시정촌을 변경했습니다.",
    bulkApply: "일괄 변경",
    menu: "메뉴",
    menuSite: "이 사이트",
    shareSite: "사이트 공유",
    installApp: "홈 화면에 추가",
    feedLink: "RSS로 새 소식 받기",
    clusterLabel: "작품 {count}점을 묶어 표시",
    analytics: "접속 분석",
    analyticsNote: "사이트 개선을 위해 Google 애널리틱스로 열람 현황(본 작품, 기기, 대략적인 지역 등)을 집계합니다. 이름이나 연락처는 수집하지 않으며 광고에는 사용하지 않습니다. 쿠키를 사용합니다.",
    analyticsOn: "협조하기",
    analyticsOff: "협조하지 않기",
    analyticsDnt: "브라우저의 추적 거부 설정을 존중하여 측정하지 않습니다.",
    analyticsLink: "Google의 데이터 처리 방식",
    shows: "기획전",
    allShows: "모든 기획전 보기({count})",
    fewerShows: "간단히 보기",
    showBy: "기획: {name}",
    showWorks: "출품 작품",
    showSize: "{count}점",
    showBack: "기획전 나가기",
    showStart: "첫 작품부터 보기",
    showOrder: "{n}번째 작품",
    newShow: "기획전 만들기",
    editShow: "기획전 수정",
    showName: "전시 제목",
    showNameHint: "【 】 안에 영어 제목을 쓰면 영어 화면에 표시됩니다.",
    curator: "기획자",
    statement: "기획 의도",
    statementHint: "누구에게 어떤 노토를 보여 주고 싶은가. 왜 이 작품들을 이 순서로 놓았는가.",
    pickWorks: "작품 고르기",
    pickHint: "작품 목록에서 '추가'를 누른 순서대로 놓입니다. 검색과 작가・양식 필터도 쓸 수 있습니다. 5~10점이 적당합니다.",
    addWork: "추가",
    addedWork: "{n}번째 (빼기)",
    picked: "{count}점 선택 중",
    pickDone: "선택 완료",
    noWorksYet: "아직 작품이 없습니다.",
    moveUp: "'{title}' 앞으로",
    moveDown: "'{title}' 뒤로",
    removeWork: "'{title}' 빼기",
    saveShow: "기획전 저장",
    showInvalid: "전시 제목을 쓰고 작품을 1점 이상 고르세요.",
    showSaved: "기획전을 초안으로 저장했습니다.",
    showPublished: "기획전을 공개했습니다.",
    showDeleted: "기획전을 삭제했습니다.",
    showDeleteConfirm: "기획전 '{title}'을(를) 삭제합니다. 작품은 지워지지 않습니다. 계속할까요?",
    worlds: "이 장소를 보는 방법",
    worldArt: "작품",
    worldReality: "원풍경",
    worldSound: "소리와 영상",
    worldVisit: "현지",
    directions: "북,북동,동,남동,남,남서,서,북서",
    facing: "{dir}쪽을 향해 촬영",
    showOnMap: "지도에서 확인",
    onYouTube: "YouTube에서 보기",
    seeReality: "원풍경과 비교하기",
    seeArt: "작품으로 돌아가기",
    worldFields: "원풍경 사진・영상",
    sceneHint: "작품 화면에 '원풍경'으로 표시됩니다. 촬영일이 다른 사진을 더하면 시기를 바꿔 볼 수 있습니다. 얼굴, 차량 번호, 개인 주택이 드러나는 사진은 피해 주세요.",
    sceneKeep: "축소된 사진이 게시됩니다. 원본 사진은 따로 보관하세요. 한 번 게시한 사진은 나중에 빼더라도 GitHub 기록에 남습니다.",
    chooseScene: "원풍경 사진 선택",
    sceneDate: "원풍경 {index}의 촬영일",
    removeScene: "원풍경 {index} 빼기",
    sceneUnreadable: "열 수 없는 형식의 사진이 있습니다. JPEG로 바꿔 다시 선택하세요.",
    videoUrl: "NOTO no Oto 영상(YouTube URL)",
    videoInvalid: "영상란에는 YouTube URL을 붙여 넣으세요.",
    check: "작품 데이터 점검",
    checkFound: "확인할 곳이 {count}건 있습니다.",
    checkClear: "어긋난 곳을 찾지 못했습니다.",
    checkComparing: "같은 번호의 그림을 비교하고 있습니다.",
    checkArea: "좌표는 {to}에 있지만 분류는 {from}입니다.",
    checkGroup: "시정촌 목록에 '{from}'이라는 별도 항목으로 나옵니다.",
    checkFar: "좌표가 {near}에서 {km}km 떨어진 바다 위 등에 있습니다. 입력 오류가 없는지 확인하세요.",
    checkTwin: "같은 그림이 {count}번 실려 있습니다.",
    checkNoNumber: "Archive 번호가 없습니다.",
    checkMissing: "지도에 없는 번호: {list}",
    checkFix: "{to}(으)로 고치기",
    checkOpen: "작품 열기",
    checkFixed: "분류를 {to}(으)로 고쳤습니다.",
    checkSource: "시정촌 경계는 일본 국토교통성 '국토수치정보(행정구역 데이터)'를 가공한 것입니다.",
    curatorHint: "사이트에 공개됩니다. 조 이름이나 별명도 괜찮습니다.",
    checkText: "설명문에는 {named}(으)로 되어 있지만 좌표는 {to}에 있습니다.",
  },
  zh: {
    siteTitle: "能登之音美术馆数字地图",
    eyebrow: "Noto Peninsula Digital Museum",
    skipToMap: "跳到正文",
    museum: "能登之音美术馆",
    museumAria: "在新标签页打开能登之音美术馆网站",
    language: "语言",
    display: "显示",
    theme: "配色",
    themeSystem: "跟随设备",
    themeLight: "浅色",
    themeDark: "深色",
    textSize: "文字大小",
    textNormal: "标准",
    textLarge: "较大",
    role: "权限",
    viewerMode: "浏览者",
    editorMode: "编辑者",
    editorTools: "编辑工具",
    syncButton: "连接 GitHub",
    exportButton: "导出 JSON",
    importButton: "导入 JSON",
    regionEyebrow: "能登半岛・冰见市",
    regionTitle: "这里收藏的每一处风景，都有地址。",
    regionCopy: "我们走过能登与冰见，借助 AI，以美术史的种种视角重新描绘了途中相遇的风景。每一件作品，都有它真实存在的原风景。",
    groups: "市区町村",
    groupsHint: "选择市区町村后，地图和作品列表会随之筛选。",
    all: "全部",
    photos: "馆藏作品",
    photoCount: "{count}件",
    newPost: "新建投稿",
    editorPanel: "编辑面板",
    formTitle: "把作品放到地图上",
    formTitleEdit: "修改投稿",
    editingNotice: "正在修改“{title}”。",
    uploadPhoto: "作品图片",
    choosePhoto: "选择作品图片（可多选）",
    addPhoto: "添加作品图片",
    currentPhotos: "已保存的图片",
    newPhotos: "要添加的图片",
    removePhoto: "删除{name}",
    photoRemoved: "已移除一张图片。保存后生效。",
    pasteImport: "粘贴自动填写",
    pastePlaceholder: "把标题、说明、位置信息一起粘贴",
    applyPaste: "应用",
    title: "标题",
    description: "说明",
    locationInfo: "位置信息",
    locationHint: "支持 37°22'14.5\"N 137°14'25.7\"E 或 37.370694, 137.240472。",
    currentLocation: "使用当前位置",
    pickOnMap: "在地图上指定",
    pickOnMapActive: "请点按地图确定位置。",
    group: "市区町村",
    groupAuto: "自动判定",
    latitude: "纬度",
    longitude: "经度",
    coordDetail: "直接输入纬度和经度",
    delete: "删除",
    deleteConfirm: "要删除“{title}”吗？",
    deleted: "已删除该投稿。",
    reset: "清空输入",
    cancelEdit: "取消修改",
    save: "显示到地图",
    saveEdit: "保存修改",
    detail: "作品详情",
    close: "关闭",
    edit: "修改这条投稿",
    editShort: "修改",
    editorAccess: "Editor access",
    passkeyTitle: "请输入编辑者密码",
    passkeyCopy: "编辑者界面与浏览者界面是分开的。",
    password: "密码",
    passkeyError: "密码不正确。",
    cancel: "取消",
    unlock: "打开",
    syncTitle: "同步到所有设备",
    syncCopy: "输入 GitHub token 后，投稿、修改和删除会保存到公开站点。",
    repo: "仓库",
    branch: "分支",
    token: "GitHub token",
    tokenCopy: "token 只保存在此浏览器中。",
    tokenStored: "此浏览器已保存 token。输入新的 token 会替换它。",
    connect: "连接",
    postComplete: "投稿完成，已显示在地图上。",
    updateComplete: "修改已保存。",
    postCompleteMany: "已发布{count}条投稿。",
    noPhotos: "没有符合条件的作品。",
    noPreview: "所选图片会显示在这里。",
    photoTitle: "作品{index}的标题",
    photoDescription: "作品{index}的说明",
    photoLocation: "作品{index}的位置信息",
    invalidLocation: "请确认位置信息。标题和位置为必填。",
    saving: "正在保存到 GitHub。",
    syncRequired: "要保存到所有设备，请先连接 GitHub。",
    syncConnected: "已连接 GitHub。",
    syncSaved: "已保存到 GitHub。",
    syncFailed: "保存到 GitHub 失败。",
    tokenInvalid: "GitHub token 无效或已过期。请重新签发并输入新的 token。",
    mapLibraryMissing: "无法加载地图库。",
    selected: "已选择",
    showMore: "展开",
    showLess: "收起",
    find: "查找作品",
    search: "搜索",
    searchPlaceholder: "标题・说明・地名・标签",
    searchClear: "清除搜索词",
    topics: "样式与主题",
    artists: "艺术家",
    clearFilters: "清除筛选",
    sortBy: "排序",
    sortNew: "最新优先",
    sortOld: "最早优先",
    sortArchive: "按 Archive 编号",
    sortTitle: "按标题",
    viewList: "作品列表",
    viewGrid: "画廊",
    viewMode: "显示方式",
    share: "分享",
    linkCopied: "已复制链接。",
    route: "前往这里",
    cardImage: "卡片图片",
    cardMaking: "正在生成卡片图片。",
    cardDone: "已保存卡片图片。",
    cardFailed: "无法生成卡片图片。",
    takenAt: "拍摄日期",
    postedAt: "发布日期",
    prevWork: "上一件",
    nextWork: "下一件",
    nearby: "附近的作品",
    draft: "草稿",
    isDraft: "保存为草稿（不公开）",
    draftRestored: "已恢复未保存的输入。",
    undo: "撤销",
    restored: "已恢复该投稿。",
    exifLocation: "已从照片读取拍摄位置。",
    layerStandard: "标准地图",
    layerPhoto: "航空影像",
    layerPale: "淡色地图",
    bulk: "批量更改市区町村",
    bulkTitle: "批量更改市区町村",
    bulkFrom: "对象",
    bulkTo: "更改为",
    bulkAll: "当前筛选的全部",
    bulkCount: "共 {count} 条。",
    bulkDone: "已更改 {count} 条的市区町村。",
    bulkApply: "批量更改",
    menu: "菜单",
    menuSite: "本站",
    shareSite: "分享本站",
    installApp: "添加到主屏幕",
    feedLink: "用 RSS 订阅更新",
    clusterLabel: "此处汇集 {count} 件作品",
    analytics: "访问统计",
    analyticsNote: "为改进本站，我们使用 Google Analytics 统计浏览情况（被查看的作品、设备、大致地区等）。不收集姓名、联系方式，也不用于广告。会使用 Cookie。",
    analyticsOn: "允许",
    analyticsOff: "不允许",
    analyticsDnt: "已尊重浏览器的“请勿跟踪”设置，不进行统计。",
    analyticsLink: "Google 如何使用数据",
    shows: "特展",
    allShows: "查看全部特展（{count}）",
    fewerShows: "收起",
    showBy: "策展：{name}",
    showWorks: "展出作品",
    showSize: "{count}件",
    showBack: "离开特展",
    showStart: "从第一件开始看",
    showOrder: "第{n}件",
    newShow: "策划特展",
    editShow: "修改特展",
    showName: "特展名称",
    showNameHint: "在【 】中写上英文标题，就会显示在英文界面上。",
    curator: "策展人",
    statement: "策展宗旨",
    statementHint: "想让谁看到怎样的能登？为什么选这些作品，并按这个顺序排列？",
    pickWorks: "挑选作品",
    pickHint: "按在作品列表中点击“加入”的顺序排列，也可使用搜索和艺术家、样式筛选。建议5至10件。",
    addWork: "加入",
    addedWork: "第{n}件（移除）",
    picked: "已选 {count} 件",
    pickDone: "选好了",
    noWorksYet: "还没有作品。",
    moveUp: "将“{title}”前移",
    moveDown: "将“{title}”后移",
    removeWork: "移除“{title}”",
    saveShow: "保存特展",
    showInvalid: "请填写特展名称，并至少选择一件作品。",
    showSaved: "特展已保存为草稿。",
    showPublished: "特展已公开。",
    showDeleted: "特展已删除。",
    showDeleteConfirm: "要删除特展“{title}”吗？作品不会被删除。",
    worlds: "观看此地的方式",
    worldArt: "作品",
    worldReality: "原风景",
    worldSound: "声音与影像",
    worldVisit: "现场",
    directions: "北,东北,东,东南,南,西南,西,西北",
    facing: "朝{dir}方向拍摄",
    showOnMap: "在地图上查看",
    onYouTube: "在 YouTube 上观看",
    seeReality: "与原风景对比",
    seeArt: "回到作品",
    worldFields: "原风景照片与视频",
    sceneHint: "会作为“原风景”显示在作品页面。添加不同日期的照片，就能切换年月观看。请避免使用能看出人脸、车牌或私人住宅的照片。",
    sceneKeep: "发布的是缩小后的照片，请另行保存原图。照片一旦发布，之后即使移除也会留在 GitHub 的记录中。",
    chooseScene: "选择原风景照片",
    sceneDate: "原风景{index}的拍摄日期",
    removeScene: "移除原风景{index}",
    sceneUnreadable: "有无法打开的照片格式，请转换为 JPEG 后重新选择。",
    videoUrl: "NOTO no Oto 视频（YouTube 网址）",
    videoInvalid: "视频栏请粘贴 YouTube 网址。",
    check: "检查作品数据",
    checkFound: "有 {count} 处需要确认。",
    checkClear: "没有发现不一致之处。",
    checkComparing: "正在比较编号相同的图片。",
    checkArea: "坐标位于{to}，但分类为{from}。",
    checkGroup: "在市区町村列表中以“{from}”单独列出。",
    checkFar: "坐标在距离{near} {km} 公里的海上等处，请确认是否输入有误。",
    checkTwin: "同一幅画出现了 {count} 次。",
    checkNoNumber: "没有 Archive 编号。",
    checkMissing: "地图上没有的编号：{list}",
    checkFix: "改为{to}",
    checkOpen: "打开作品",
    checkFixed: "分类已改为{to}。",
    checkSource: "市町边界根据日本国土交通省“国土数值信息（行政区域数据）”加工而成。",
    curatorHint: "会公开在网站上，可以使用小组名或昵称。",
    checkText: "说明中写着{named}，但坐标位于{to}。",
  },
};

/* ========================== 4. 状態 ========================== */

const $ = (id) => document.getElementById(id);
const E = {};

const S = {
  lang: store(LANG) || "ja",
  spots: [],
  base: new Map(),   /* 最後に読み込んだ投稿の控え。保存のとき、変えた分を見分ける */
  drafts: [],        /* これから追加する写真 */
  keptPhotos: [],    /* 修正中、残す既存写真 */
  group: "all",
  q: "",             /* 検索語 */
  tags: new Set(),   /* 絞り込み中のタグ */
  sort: "new",
  view: "list",
  selected: "",      /* 地図と一覧で選択中の投稿 */
  fromList: false,   /* 詳細を一覧から開いたか。閉じたときの戻り先 */
  editingId: "",     /* フォームで修正中の投稿。selected とは別に持つ */
  role: "viewer",
  markers: new Map(),
  expanded: new Set(),
  pick: false,
  shows: [],         /* 企画展 */
  show: "",          /* 開いている企画展 */
  showAll: false,    /* 企画展をすべて並べているか */
  curating: null,    /* つくっている企画展 { id, works } */
  world: "art",      /* 詳細で開いているもの: art / reality / sound / visit */
  scene: 0,          /* 原風景の何枚目か（撮影日の順） */
  scenes: [],        /* 投稿画面にある原風景の写真 */
  viewed: 0,         /* この訪問で開いた作品の数 */
  map: null,
  layer: null,       /* 作品の印（近いものはまとまる） */
  trail: null,       /* 企画展の印と道筋（まとめない） */
  fitKey: "",
};

/* ======================= 5. 起動と結線 ======================= */

document.addEventListener("DOMContentLoaded", start);

async function start() {
  [
    "skipLink", "languageSelect", "analyticsSection", "analyticsGroup", "analyticsState", "menuButton", "menuDrawer", "menuClose", "themeGroup", "textSizeGroup",
    "shareSiteButton", "installButton", "menuNewPost",
    "viewerModeButton", "editorModeButton", "githubSyncButton", "exportButton", "importInput",
    "groupList", "spotList", "spotCount", "newSpotButton", "sidePanel",
    "searchInput", "searchClear", "topicList", "artistList", "tagBox", "artistBox",
    "clearFiltersButton", "sortSelect", "viewToggle",
    "bulkButton", "bulkModal", "bulkForm", "bulkFrom", "bulkTo", "bulkCount", "bulkCancelButton",
    "map", "mapStatus", "detailPanel",
    "editorPanel", "closeEditorButton", "editorTitle", "editingNotice", "spotForm",
    "photoFile", "photoPicker", "currentPhotos", "photoPreview", "pasteInput", "applyPasteButton",
    "titleJa", "descriptionJa", "locationInfo", "currentLocationButton", "pickOnMapButton",
    "spotGroup", "latitude", "longitude", "deleteButton", "resetButton", "submitButton", "submitLabel",
    "passkeyModal", "passkeyForm", "editorPasskeyInput", "passkeyError", "passkeyCancelButton",
    "githubSyncModal", "githubSyncForm", "githubRepoInput", "githubBranchInput", "githubTokenInput",
    "githubSyncStatus", "githubSyncError", "githubSyncCancelButton",
    "toast", "toastText", "lightbox", "lightboxImage", "lightboxCaption", "lightboxClose",
    "lightboxPrev", "lightboxNext", "lightboxPos", "takenAt", "draftToggle", "undoButton",
    "lightboxSwap", "lightboxSwapText", "lightboxPick", "museumLink", "spotsTitle", "findBlock",
    "worldFields", "scenePicker", "sceneFile", "sceneList", "videoUrl",
    "showBlock", "showList", "allShowsButton", "newShowButton", "showOpen",
    "showPanel", "showPanelTitle", "closeShowButton", "showForm", "showName", "showCurator", "showStatement",
    "showPicked", "pickWorksButton", "pickedList", "showDraft", "deleteShowButton", "saveShowButton",
    "pickBarCount", "pickDoneButton",
    "checkButton", "checkModal", "checkClose", "checkSummary", "checkList", "checkMissing",
  ].forEach((id) => (E[id] = $(id)));

  trackHeaderHeight();
  applyTheme(store(THEME) || "system");
  applyTextSize(store(TEXTSIZE) || "normal");
  E.languageSelect.value = S.lang;
  readUrl();          /* ?lang= を i18n() より先に反映する */
  bind();
  i18n();
  initAnalytics();
  initMap();
  S.spots = localSpots();
  S.shows = localShows();
  markSynced(S.spots.filter((p) => !isLocalOnly(p)));
  render();
  await Promise.all([loadRemote(), loadShows()]);
  applyUrlSelection();
  render();
  icons();
}

/* ---- 共有できる URL ----
   ?id= で1作品、?show= で企画展、?group= ?tag= ?q= で絞り込みの状態を持ち回る。 */

function readUrl() {
  const q = new URLSearchParams(location.search);
  if (q.get("lang") && I[q.get("lang")]) {
    S.lang = q.get("lang");
    store(LANG, S.lang);
    E.languageSelect.value = S.lang;
  }
  S.group = q.get("group") || "all";
  S.q = q.get("q") || "";
  E.searchInput.value = S.q;
  (q.get("tag") || "").split(",").filter(Boolean)
    .forEach((t) => S.tags.add(t.startsWith("@") ? `@${artistName(t.slice(1))}` : t));
  if (q.get("sort")) S.sort = q.get("sort");
  S.pendingId = q.get("id") || "";
  S.pendingShow = q.get("show") || "";
}

function applyUrlSelection() {
  if (S.pendingShow) {
    openShow(S.pendingShow, false);
    S.pendingShow = "";
  }
  if (!S.pendingId) return;
  const p = S.spots.find((x) => x.id === S.pendingId && isShown(x));
  S.pendingId = "";
  if (p) selectSpot(p.id, false);
  else syncUrl();
}

function syncUrl() {
  const q = new URLSearchParams();
  if (S.show) q.set("show", S.show);
  if (S.selected) q.set("id", S.selected);
  if (!S.show) {
    if (S.group !== "all") q.set("group", S.group);
    if (S.tags.size) q.set("tag", [...S.tags].join(","));
    if (S.q.trim()) q.set("q", S.q.trim());
    if (S.sort !== "new") q.set("sort", S.sort);
  }
  if (S.lang !== "ja") q.set("lang", S.lang);
  const url = q.toString() ? `${location.pathname}?${q}` : location.pathname;
  history.replaceState(null, "", url);
}

function shareUrl(id, show) {
  const q = new URLSearchParams();
  if (show) q.set("show", show);
  if (id) q.set("id", id);
  if (S.lang !== "ja") q.set("lang", S.lang);
  return `${location.origin}${location.pathname}${q.toString() ? `?${q}` : ""}`;
}

async function share(id, show) {
  const p = S.spots.find((x) => x.id === id);
  const x = S.shows.find((s) => s.id === show);
  const url = shareUrl(id, show);
  const title = p || x ? `${p ? txt(p, "title") : txt(x, "name")}｜${tr("siteTitle")}` : tr("siteTitle");
  const what = { content_type: x ? "exhibition" : id ? "spot" : "site", item_id: show || id || "" };
  try {
    if (navigator.share) { await navigator.share({ title, url }); track("share", { method: "web_share", ...what }); return; }
    await navigator.clipboard.writeText(url);
    track("share", { method: "copy_link", ...what });
    toast(tr("linkCopied"));
  } catch (e) {
    if (e?.name !== "AbortError") status(url);
  }
}

function bind() {
  E.languageSelect.onchange = () => {
    S.lang = E.languageSelect.value;
    store(LANG, S.lang);
    i18n();
    paintAnalytics();
    relabelLayers();
    render();
    syncUrl();
  };

  E.themeGroup.onclick = (ev) => {
    const b = ev.target.closest("[data-theme-value]");
    if (b) { applyTheme(b.dataset.themeValue); store(THEME, b.dataset.themeValue); }
  };
  E.analyticsGroup.onclick = (ev) => {
    const b = ev.target.closest("[data-analytics-value]");
    if (b) setAnalytics(b.dataset.analyticsValue === "on");
  };
  E.textSizeGroup.onclick = (ev) => {
    const b = ev.target.closest("[data-size-value]");
    if (b) { applyTextSize(b.dataset.sizeValue); store(TEXTSIZE, b.dataset.sizeValue); }
  };

  /* ---- ハンバーガーメニュー ----
     ヘッダーには開くボタンだけを置き、設定・権限・編集の道具は右からのパネルに入れる。
     パネルは .modal と同じ仕組み（フォーカスの閉じ込め・Esc・戻り先）で動かす。
     中の操作が別のダイアログを開くときは、先に閉じてから開く。
     閉じずに重ねると、戻り先のフォーカスが上書きされて迷子になる。 */
  E.menuButton.onclick = openMenu;
  E.menuClose.onclick = closeMenu;
  E.menuDrawer.onclick = (ev) => { if (ev.target === E.menuDrawer) closeMenu(); };
  const viaMenu = (fn) => (...a) => { closeMenu(); return fn(...a); };

  E.editorModeButton.onclick = viaMenu(() =>
    sessionStorage.getItem(EDIT) === "1" ? editor() : openModal(E.passkeyModal, E.editorPasskeyInput));
  E.viewerModeButton.onclick = viaMenu(viewer);
  E.menuNewPost.onclick = viaMenu(startNewPost);
  E.shareSiteButton.onclick = viaMenu(() => share(""));
  E.installButton.onclick = viaMenu(installApp);
  E.passkeyForm.onsubmit = (ev) => {
    ev.preventDefault();
    if (E.editorPasskeyInput.value !== PASS) {
      E.passkeyError.hidden = false;
      E.editorPasskeyInput.focus();
      return;
    }
    sessionStorage.setItem(EDIT, "1");
    E.editorPasskeyInput.value = "";
    E.passkeyError.hidden = true;
    closeModal(E.passkeyModal);
    editor();
  };
  E.passkeyCancelButton.onclick = () => closeModal(E.passkeyModal);

  E.newSpotButton.onclick = startNewPost;
  E.closeEditorButton.onclick = closeEditor;
  E.photoFile.onchange = filesChanged;
  E.photoPicker.onclick = () => E.photoFile.click();
  E.photoPicker.onkeydown = (ev) => {
    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); E.photoFile.click(); }
  };
  E.applyPasteButton.onclick = applyPaste;
  E.spotForm.onsubmit = saveForm;
  E.resetButton.onclick = () => { resetForm(); clearFormDraft(); E.titleJa.focus(); };
  E.deleteButton.onclick = () => S.editingId && removeSpot(S.editingId);
  E.currentLocationButton.onclick = useCurrentPosition;
  E.pickOnMapButton.onclick = startPick;
  E.undoButton.onclick = undoDelete;
  E.scenePicker.onclick = () => E.sceneFile.click();
  E.sceneFile.onchange = scenesChanged;
  E.sceneList.oninput = (ev) => { const x = S.scenes[ev.target.dataset.scene]; if (x) x.takenAt = ev.target.value; };
  E.sceneList.onclick = (ev) => {
    const b = ev.target.closest("[data-scene-remove]");
    if (!b) return;
    const [gone] = S.scenes.splice(Number(b.dataset.sceneRemove), 1);
    if (gone?.preview) URL.revokeObjectURL(gone.preview);
    renderScenes();
    E.scenePicker.focus();
  };
  ["titleJa", "descriptionJa", "locationInfo", "spotGroup", "latitude", "longitude", "takenAt", "pasteInput", "videoUrl"]
    .forEach((id) => { E[id].oninput = saveFormDraft; });
  E.spotForm.addEventListener("input", clearFormStatus);
  E.bulkButton.onclick = viaMenu(openBulk);
  E.bulkForm.onsubmit = applyBulk;
  E.bulkCancelButton.onclick = () => closeModal(E.bulkModal);
  E.checkButton.onclick = viaMenu(openCheck);
  E.checkClose.onclick = () => closeModal(E.checkModal);
  E.checkModal.onclick = (ev) => { if (ev.target === E.checkModal) closeModal(E.checkModal); };
  E.checkList.onclick = checkClick;
  bindShows();

  E.currentPhotos.onclick = (ev) => {
    const b = ev.target.closest("[data-remove-kept]");
    if (!b) return;
    S.keptPhotos.splice(Number(b.dataset.removeKept), 1);
    renderPhotoFields();
    status(tr("photoRemoved"));
  };
  E.photoPreview.onclick = (ev) => {
    const b = ev.target.closest("[data-remove-draft]");
    if (!b) return;
    const i = Number(b.dataset.removeDraft);
    URL.revokeObjectURL(S.drafts[i]?.preview);
    S.drafts.splice(i, 1);
    renderPhotoFields();
    status(tr("photoRemoved"));
  };
  E.photoPreview.oninput = (ev) => {
    const f = ev.target.closest("[data-draft-field]");
    if (f && S.drafts[f.dataset.index]) S.drafts[f.dataset.index][f.dataset.draftField] = ev.target.value;
  };

  E.githubSyncButton.onclick = viaMenu(() => { fillGh(); openModal(E.githubSyncModal, E.githubTokenInput); });
  E.githubSyncCancelButton.onclick = () => closeModal(E.githubSyncModal);
  E.githubSyncForm.onsubmit = connectGh;
  E.exportButton.onclick = viaMenu(exportJson);
  E.importInput.onchange = importJson;

  E.groupList.onclick = (ev) => {
    const b = ev.target.closest("[data-group]");
    if (b) setGroup(b.dataset.group);
  };

  let searchTimer, searchTrackTimer;
  E.searchInput.oninput = () => {
    /* 打ち込みの途中は数えない。手が止まってから1回だけ送る */
    clearTimeout(searchTrackTimer);
    searchTrackTimer = setTimeout(() => {
      const q = E.searchInput.value.trim();
      if (q.length >= 2) track("search", { search_term: q.slice(0, 50) });
    }, 1500);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      S.q = E.searchInput.value;
      S.fitKey = "";
      render();
      syncUrl();
    }, 200);
  };
  E.searchInput.onsearch = () => { S.q = E.searchInput.value; render(); syncUrl(); };
  E.searchClear.onclick = () => { E.searchInput.value = ""; S.q = ""; S.fitKey = ""; render(); syncUrl(); E.searchInput.focus(); };
  E.clearFiltersButton.onclick = clearFilters;

  const tagClick = (ev) => {
    const b = ev.target.closest("[data-tag]");
    if (!b) return;
    toggleTag(b.dataset.tag);
  };
  E.topicList.onclick = tagClick;
  E.artistList.onclick = tagClick;

  E.sortSelect.onchange = () => { S.sort = E.sortSelect.value; render(); syncUrl(); };
  E.viewToggle.onclick = (ev) => {
    const b = ev.target.closest("[data-view]");
    if (!b) return;
    S.view = b.dataset.view;
    store(VIEW, S.view);
    render();
  };
  E.spotList.onclick = listClick;
  E.detailPanel.onclick = detailClick;

  E.lightboxClose.onclick = closeLightbox;
  E.lightbox.onclick = (ev) => ev.target === E.lightbox && closeLightbox();
  E.lightboxPrev.onclick = () => stepLightbox(-1);
  E.lightboxNext.onclick = () => stepLightbox(1);
  E.lightboxSwap.onclick = swapLightbox;
  E.lightboxPick.onclick = () => { togglePick(S.selected); paintLightPick(); icons(); };
  E.museumLink.addEventListener("click", () => track("open_museum"));

  document.addEventListener("keydown", (ev) => {
    if (E.lightbox.getAttribute("aria-hidden") === "false") {
      if (ev.key === "ArrowLeft") { ev.preventDefault(); return stepLightbox(-1); }
      if (ev.key === "ArrowRight") { ev.preventDefault(); return stepLightbox(1); }
    }
    if (ev.key !== "Escape") return;
    if (E.lightbox.getAttribute("aria-hidden") === "false") return closeLightbox();
    if (E.passkeyModal.getAttribute("aria-hidden") === "false") return closeModal(E.passkeyModal);
    if (E.githubSyncModal.getAttribute("aria-hidden") === "false") return closeModal(E.githubSyncModal);
    if (E.bulkModal.getAttribute("aria-hidden") === "false") return closeModal(E.bulkModal);
    if (E.checkModal.getAttribute("aria-hidden") === "false") return closeModal(E.checkModal);
    if (E.menuDrawer.getAttribute("aria-hidden") === "false") return closeMenu();
    if (S.pick) return stopPick();
    if (document.body.classList.contains("picking-works")) return endPicking();
    if (S.curating) return closeShowPanel();
    if (document.body.classList.contains("editor-open")) closeEditor();
  });

  /* ホーム画面に追加できる状態になったときだけ、メニューに項目を出す */
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    S.installEvent = ev;
    E.installButton.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    track("pwa_install");
    S.installEvent = null;
    E.installButton.hidden = true;
  });
}

function openMenu() {
  E.menuButton.setAttribute("aria-expanded", "true");
  openModal(E.menuDrawer, E.menuClose);
}

function closeMenu() {
  if (E.menuDrawer.getAttribute("aria-hidden") === "true") return;
  E.menuButton.setAttribute("aria-expanded", "false");
  closeModal(E.menuDrawer);
}

async function installApp() {
  const ev = S.installEvent;
  if (!ev) return;
  ev.prompt();
  try { await ev.userChoice; } catch {}
  S.installEvent = null;
  E.installButton.hidden = true;
}

function startNewPost() {
  if (S.role !== "editor") return;
  resetForm();
  if (restoreFormDraft()) status(tr("draftRestored"));
  openEditor();
  E.titleJa.focus();
}

function icons() { if (window.lucide) window.lucide.createIcons(); }

/* ========================== 6. 表示 ========================== */

function i18n() {
  document.documentElement.lang = S.lang;
  document.title = tr("siteTitle");
  document.querySelectorAll("[data-i18n]").forEach((n) => (n.textContent = tr(n.dataset.i18n)));
  /* 幅が足りない端末では「デジタルマップ」の前で折り返す。「美術館」の途中では切らない */
  document.querySelector(".brand-title").innerHTML = esc(tr("siteTitle")).replace(/デジタルマップ|数字地图/, "<wbr>$&");
  document.querySelectorAll("[data-i18n-placeholder]").forEach((n) =>
    n.setAttribute("placeholder", tr(n.dataset.i18nPlaceholder)));
  document.querySelectorAll("[data-i18n-label]").forEach((n) =>
    n.setAttribute("aria-label", tr(n.dataset.i18nLabel)));
  document.querySelectorAll("[data-i18n-title]").forEach((n) =>
    n.setAttribute("title", tr(n.dataset.i18nTitle)));
  paintGroupOptions();
}

function render() {
  document.body.classList.toggle("view-grid", S.view === "grid");
  E.sortSelect.value = S.sort;
  E.viewToggle.querySelectorAll("[data-view]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.view === S.view)));
  E.viewerModeButton.setAttribute("aria-pressed", String(S.role === "viewer"));
  E.editorModeButton.setAttribute("aria-pressed", String(S.role === "editor"));
  E.searchClear.hidden = !E.searchInput.value;
  E.clearFiltersButton.hidden = !filtersActive();
  shows();
  groups();
  tagFilters();
  list();
  markers();
  renderDetail();
  renderPhotoFields();
  renderScenes();
  if (S.curating) renderPicked();
  icons();
}

/* タグの絞り込み。件数の多い順に出し、選択中のものは必ず見えるようにする。 */
function tagFilters() {
  const paint = (el, box, entries, prefix, label) => {
    if (!entries.length) { box.hidden = true; return; }
    box.hidden = false;
    el.innerHTML = entries.map(([key, v]) => {
      const on = S.tags.has(key);
      return `<button type="button" class="chip chip-sm${on ? " is-on" : ""}" data-tag="${attr(key)}" aria-pressed="${on}">
        <span class="chip-label">${esc(v.label)}</span><span class="chip-count">${v.n}</span></button>`;
    }).join("");
    box.querySelector("summary span.tag-sum").textContent = `${label}（${entries.length}）`;
  };

  const base = S.spots.filter(isShown);
  const topics = new Map();
  const artists = new Map();
  base.forEach((p) => {
    (p.topics || []).forEach((t) => {
      const e = topics.get(t) || { label: spaceCamel(t), n: 0 };
      e.n += 1; topics.set(t, e);
    });
    (p.artists || []).forEach((a) => {
      const key = `@${a}`;
      const e = artists.get(key) || { label: spaceCamel(a), n: 0 };
      e.n += 1; artists.set(key, e);
    });
  });
  const rank = (m) => [...m.entries()]
    .sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label))
    .filter(([k], i) => i < 24 || S.tags.has(k));
  paint(E.topicList, E.tagBox, rank(topics), "", tr("topics"));
  paint(E.artistList, E.artistBox, rank(artists), "@", tr("artists"));
}

/* 下書きは編集者にだけ見せる。一覧や地図でも、以前の共有リンクから開いたときも同じ */
function isShown(p) {
  return S.role === "editor" || !p.draft;
}

function viewer() {
  if (S.curating) closeShowPanel();
  S.role = "viewer";
  if (!showNow()) S.show = "";
  if (!S.spots.some((p) => p.id === S.selected && isShown(p))) S.selected = "";
  document.body.classList.remove("is-editor", "editor-open");
  document.body.classList.add("is-viewer");
  resetForm();
  closeMenu();
  render();
  syncUrl();
}

function editor() {
  S.role = "editor";
  setAnalytics(false); /* 運営の操作が閲覧数に混ざらないようにする */
  loadAreas(); /* 市町の判定に使う。待たずに読んでおく */
  document.body.classList.remove("is-viewer");
  document.body.classList.add("is-editor");
  closeMenu();
  render();
  E.newSpotButton.focus();
}

function openEditor() {
  if (S.role !== "editor") return;
  if (S.curating) closeShowPanel();
  document.body.classList.add("editor-open");
}

function closeEditor() {
  document.body.classList.remove("editor-open");
  stopPick();
  E.newSpotButton.focus();
}

function setGroup(id) {
  if (id && id !== "all" && id !== S.group) track("filter_area", { area: id });
  S.group = id || "all";
  S.fitKey = "";
  render();
  syncUrl();
}

function groups() {
  const counts = new Map();
  const rows = S.spots.filter(isShown);
  rows.forEach((p) => {
    const key = gid(p.group || p.municipality?.ja);
    const entry = counts.get(key) || { n: 0, label: p.municipality?.[S.lang] || p.group || REGION[S.lang] };
    entry.n += 1;
    counts.set(key, entry);
  });
  const chip = (id, label, n) => {
    const on = S.group === id;
    return `<button type="button" class="chip${on ? " is-on" : ""}" data-group="${attr(id)}" aria-pressed="${on}">
      <span class="chip-label">${esc(label)}</span><span class="chip-count">${n}</span></button>`;
  };
  const html = [chip("all", tr("all"), rows.length)];
  [...counts.entries()]
    .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))
    .forEach(([id, v]) => html.push(chip(id, v.label, v.n)));
  E.groupList.innerHTML = html.join("");
}

function list() {
  const rows = filtered();
  const show = showNow();
  E.spotsTitle.textContent = tr(show ? "showWorks" : "photos");
  E.spotCount.textContent = tr("photoCount", { count: rows.length });
  if (!rows.length) {
    E.spotList.innerHTML = `<p class="empty">${esc(tr("noPhotos"))}</p>`;
    return;
  }
  E.spotList.innerHTML = rows.map((p, i) => {
    const img = photo(p);
    const full = readableBody(p);
    const open = S.expanded.has(p.id);
    const long = full.length > 110;
    const body = long && !open ? short(full, 110) : full;
    const more = long
      ? `<button type="button" class="link-button" data-action="toggle" data-id="${attr(p.id)}" aria-expanded="${open}">${esc(tr(open ? "showLess" : "showMore"))}</button>`
      : "";
    const tools = S.curating ? pickButton(p) : S.role === "editor"
      ? `<div class="card-tools"><button type="button" class="button button-quiet" data-action="edit" data-id="${attr(p.id)}">
           <i data-lucide="pencil" aria-hidden="true"></i><span>${esc(tr("editShort"))}</span></button></div>`
      : "";
    const badge = p.draft ? `<span class="badge badge-draft">${esc(tr("draft"))}</span>` : "";
    const no = p.archive ? `<span class="badge badge-no">No.${p.archive}</span>` : "";
    return `<article class="card${p.id === S.selected ? " is-active" : ""}${open ? " is-expanded" : ""}">
      <button type="button" class="card-main" data-action="select" data-id="${attr(p.id)}" aria-current="${p.id === S.selected}">
        <span class="card-thumb">${img ? `<img src="${attr(img)}" alt="${attr(txt(p, "title"))}" loading="lazy" onerror="this.remove()">` : ""}${show
          ? `<span class="order"><span class="visually-hidden">${esc(tr("showOrder", { n: i + 1 }))}</span><span aria-hidden="true">${i + 1}</span></span>` : ""}</span>
        <span class="card-text">
          <span class="card-title">${esc(txt(p, "title"))}${badge}${no}</span>
          <span class="card-place"><i data-lucide="map-pin" aria-hidden="true"></i>${esc(txt(p, "municipality"))}</span>
          <span class="card-body">${esc(body)}</span>
        </span>
      </button>${more}${tools}</article>`;
  }).join("");
}

function listClick(ev) {
  const act = ev.target.closest("[data-action]");
  if (!act) return;
  const id = act.dataset.id;
  if (act.dataset.action === "toggle") {
    S.expanded.has(id) ? S.expanded.delete(id) : S.expanded.add(id);
    list();
    return icons();
  }
  if (act.dataset.action === "pick") {
    togglePick(id);
    return E.spotList.querySelector(`[data-action="pick"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }
  if (act.dataset.action === "edit") return editSpot(id);
  if (act.dataset.action === "select") { S.fromList = true; return selectSpot(id, true); }
}

function selectSpot(id, focusDetail) {
  if (S.curating) return previewWork(id);
  const p = S.spots.find((x) => x.id === id);
  const fresh = S.selected !== id;
  if (p && fresh) {
    S.viewed += 1;
    track("spot_view", {
      spot_id: id, spot_name: p.title?.ja || txt(p, "title"), area: p.group || p.municipality?.ja || "",
      view_order: S.viewed, exhibition: S.show,
    });
  }
  setSelected(id);
  /* 企画展に出ていない作品（近くの作品など）を開いたら、企画展から出る */
  if (p && showNow() && !filtered().includes(p)) {
    S.show = "";
    render();
  }
  list();
  renderDetail();
  if (p) goTo(p);
  if (fresh) E.detailPanel.scrollTop = 0;
  /* 縦積みの画面では詳細が地図の下に出るので、その頭が見える位置まで送る */
  if (narrow()) showAt(E.detailPanel, "start");
  if (focusDetail) E.detailPanel.querySelector(".detail-close")?.focus({ preventScroll: narrow() });
  syncUrl();
}

/* 近ければ滑らかに送り、遠ければすぐに移る。長い一覧を流して見せない */
function showAt(el, block) {
  const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 1.5;
  el.scrollIntoView({ block, behavior: far || reducedMotion() ? "auto" : "smooth" });
}

/* 閉じたら、開く前にいた場所へ戻す。一覧から開いたなら一覧のその作品、そうでなければ地図 */
function closeDetail() {
  const id = S.selected;
  setSelected("");
  list();
  renderDetail();
  icons();
  syncUrl();
  const card = S.fromList && E.spotList.querySelector(`[data-action="select"][data-id="${CSS.escape(id)}"]`);
  const back = card || S.markers.get(id)?.getElement() || $("map");
  if (narrow()) showAt(card || $("map"), "center");
  back.focus({ preventScroll: narrow() });
}

/* 作品の場所を地図の真ん中に出す。詳細の欄が開いて地図が狭くなったあとに呼ぶ */
function goTo(p) {
  if (!S.map || !valid(p.lat, p.lng)) return;
  S.map.invalidateSize({ animate: false });
  const zoom = Math.max(S.map.getZoom(), 13);
  /* 中くらいの幅では、詳細の欄が地図の右側に重なる。隠れていない側の真ん中に出す */
  const map = $("map").getBoundingClientRect();
  const over = E.detailPanel.getBoundingClientRect();
  const covered = over.width && over.top < map.bottom ? Math.max(0, map.right - over.left) : 0;
  const at = S.map.unproject(S.map.project([p.lat, p.lng], zoom).add([covered / 2, 0]), zoom);
  if (!showNow() || reducedMotion()) return S.map.setView(at, zoom, { animate: !reducedMotion() });
  /* 企画展では、前の作品から次の作品まで、地図の上を移動して見せる。
     その間は道筋の線が太く引き伸ばされるので、着くまで隠しておく */
  document.body.classList.add("flying");
  clearTimeout(goTo.timer);
  goTo.timer = setTimeout(() => document.body.classList.remove("flying"), 1400);
  S.map.flyTo(at, zoom, { duration: 1.4 });
}

/* 選んだ作品を替える。どの作品も、まず作品そのものから見せる */
function setSelected(id) {
  if (S.selected === id) return;
  markActive(S.selected, false);
  S.selected = id;
  S.world = "art";
  S.scene = 0;
  markActive(id, true);
}

function toggleTag(t) {
  if (S.tags.has(t)) {
    S.tags.delete(t);
  } else {
    S.tags.add(t);
    track("filter_tag", { kind: t.startsWith("@") ? "artist" : "style", tag: t.replace("@", "") });
  }
  S.fitKey = "";
  render();
  syncUrl();
}

function renderDetail() {
  const p = S.curating ? null : S.spots.find((x) => x.id === S.selected && isShown(x));
  if (!p) {
    document.body.classList.remove("detail-open");
    E.detailPanel.hidden = true;
    E.detailPanel.innerHTML = "";
    return;
  }
  const title = txt(p, "title");
  const place = placeText(p);
  const editBtn = S.role === "editor"
    ? `<button type="button" class="button button-primary" data-action="edit" data-id="${attr(p.id)}">
         <i data-lucide="pencil" aria-hidden="true"></i><span>${esc(tr("edit"))}</span></button>`
    : "";
  const rows = filtered();
  const at = rows.findIndex((x) => x.id === p.id);
  const prev = at > 0 ? rows[at - 1] : null;
  const next = at >= 0 && at < rows.length - 1 ? rows[at + 1] : null;

  const tagChips = [
    ...(p.topics || []).map((t) => ({ key: t, label: spaceCamel(t) })),
    ...(p.artists || []).map((a) => ({ key: `@${a}`, label: spaceCamel(a) })),
  ].map((t) => `<button type="button" class="chip chip-sm" data-action="tag" data-tag="${attr(t.key)}">${esc(t.label)}</button>`).join("");

  const near = nearbySpots(p, 3).map((n) => `
    <button type="button" class="near" data-action="select" data-id="${attr(n.p.id)}">
      <span class="near-thumb">${photo(n.p) ? `<img src="${attr(photo(n.p))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
      <span class="near-text"><span class="near-title">${esc(txt(n.p, "title"))}</span>
      <span class="near-dist">${esc(txt(n.p, "municipality"))}・${n.km < 1 ? `${Math.round(n.km * 1000)}m` : `${n.km.toFixed(1)}km`}</span></span>
    </button>`).join("");

  const nav = `
    <nav class="detail-nav" aria-label="${attr(tr("detail"))}">
      <button type="button" class="button button-quiet" data-action="select" data-step="prev" data-id="${attr(prev?.id || "")}" ${prev ? "" : "disabled"}>
        <i data-lucide="chevron-left" aria-hidden="true"></i><span>${esc(tr("prevWork"))}</span></button>
      <span class="detail-pos">${at < 0 ? "" : `${at + 1} / ${rows.length}`}</span>
      <button type="button" class="button button-quiet" data-action="select" data-step="next" data-id="${attr(next?.id || "")}" ${next ? "" : "disabled"}>
        <span>${esc(tr("nextWork"))}</span><i data-lucide="chevron-right" aria-hidden="true"></i></button>
    </nav>`;

  document.body.classList.add("detail-open");
  E.detailPanel.hidden = false;
  /* 動画を見ている途中で作り直すと、頭に戻ってしまう。検索などでは前後の送りだけを替える */
  const key = JSON.stringify([p.id, p.updatedAt, S.lang, S.role]);
  if (S.world === "sound" && E.detailPanel.dataset.key === key && E.detailPanel.querySelector("iframe")) {
    E.detailPanel.querySelector(".detail-nav").outerHTML = nav;
    return icons();
  }
  E.detailPanel.dataset.key = key;
  E.detailPanel.innerHTML = `
    <div class="detail-head">
      <p class="eyebrow">${esc(tr("detail"))}${p.archive ? ` · <span class="keep-case">No.${p.archive}</span>` : ""}</p>
      <button type="button" class="icon-button detail-close" data-action="close" aria-label="${attr(tr("close"))}">
        <i data-lucide="x" aria-hidden="true"></i>
      </button>
    </div>
    <h2 class="detail-title">${esc(title)}${p.draft ? `<span class="badge badge-draft">${esc(tr("draft"))}</span>` : ""}</h2>
    <p class="detail-place"><i data-lucide="map-pin" aria-hidden="true"></i>${esc(txt(p, "municipality"))}</p>
    ${worldTabs(p)}
    <div class="stage">${stage(p)}</div>
    <p class="detail-body">${esc(readableBody(p))}</p>
    ${tagChips ? `<div class="chips detail-tags">${tagChips}</div>` : ""}
    <dl class="detail-meta">
      ${place ? `<div><dt>${esc(tr("locationInfo"))}</dt><dd class="value">${esc(place)}</dd></div>` : ""}
      ${p.takenAt ? `<div><dt>${esc(tr("takenAt"))}</dt><dd>${esc(showDate(p.takenAt))}</dd></div>` : ""}
      <div><dt>${esc(tr("postedAt"))}</dt><dd>${esc(showDate(p.createdAt))}</dd></div>
    </dl>
    <div class="detail-actions">
      <button type="button" class="button button-ghost" data-action="share" data-id="${attr(p.id)}">
        <i data-lucide="share-2" aria-hidden="true"></i><span>${esc(tr("share"))}</span></button>
      ${routeLink(p)}
      <button type="button" class="button button-ghost" data-action="card" data-id="${attr(p.id)}">
        <i data-lucide="image-down" aria-hidden="true"></i><span>${esc(tr("cardImage"))}</span></button>
      ${editBtn}
    </div>
    ${nav}
    ${near ? `<section class="detail-near"><h3 class="block-title">${esc(tr("nearby"))}</h3><div class="near-list">${near}</div></section>` : ""}`;
  icons();
}

function placeText(p) {
  return p.locationText || (valid(p.lat, p.lng) ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : "");
}

function routeLink(p) {
  if (!valid(p.lat, p.lng)) return "";
  return `<a class="button button-ghost" target="_blank" rel="noopener noreferrer" data-action="route"
    href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}">
    <i data-lucide="navigation" aria-hidden="true"></i><span>${esc(tr("route"))}</span></a>`;
}

/* ---- 作品・原風景・音・現地 ----
   同じ場所を4つの見かたで開く。切り替えは、原風景か動画がある作品にだけ出す。
   最初に見せるのは必ず作品で、原風景は見る人が自分で開く。 */

const WORLDS = {
  art: ["ART", "worldArt"],
  reality: ["REALITY", "worldReality"],
  sound: ["SOUND", "worldSound"],
  visit: ["VISIT", "worldVisit"],
};

function worldsOf(p) {
  const reality = scenesOf(p).length > 0;
  const sound = !!videoId(p.video);
  if (!reality && !sound) return ["art"];
  return ["art", reality && "reality", sound && "sound", "visit"].filter(Boolean);
}

/* 原風景の写真を撮影日の順に並べる。日付のないものは最後 */
function scenesOf(p) {
  return [...(Array.isArray(p.scenes) ? p.scenes : [])].filter((x) => x?.src)
    .sort((a, b) => (a.takenAt || "9999").localeCompare(b.takenAt || "9999"));
}

function worldTabs(p) {
  const list = worldsOf(p);
  if (!list.includes(S.world)) S.world = "art";
  if (list.length < 2) return "";
  return `<div class="segmented worlds" role="group" aria-label="${attr(tr("worlds"))}">${list.map((w) => `
    <button type="button" class="segment" data-action="world" data-world="${w}" aria-pressed="${w === S.world}">
      <span class="world-en" aria-hidden="true">${WORLDS[w][0]}</span><span>${esc(tr(WORLDS[w][1]))}</span></button>`).join("")}</div>`;
}

function stage(p) {
  const title = txt(p, "title");
  const frame = (src, label, index) => `
    <button type="button" class="thumb" data-action="lightbox" data-src="${attr(src)}" data-caption="${attr(label)}"
      data-index="${index}" aria-label="${attr(label)}">
      <img src="${attr(src)}" alt="${attr(label)}" loading="lazy">
    </button>`;

  if (S.world === "reality") {
    const rows = scenesOf(p);
    const x = rows[S.scene] || rows[0];
    const about = [showDate(x.takenAt), facing(x.heading)].filter(Boolean).join("・");
    const times = rows.length > 1 ? `
      <div class="chips times" role="group" aria-label="${attr(tr("takenAt"))}">${rows.map((r, i) => `
        <button type="button" class="chip chip-sm${r === x ? " is-on" : ""}" data-action="time" data-index="${i}"
          aria-pressed="${r === x}">${esc(showDate(r.takenAt, true) || String(i + 1))}</button>`).join("")}</div>` : "";
    return `<div class="detail-gallery">${frame(x.src, `${title}（${tr("worldReality")}）`, 0)}</div>
      ${about ? `<p class="stage-note"><i data-lucide="camera" aria-hidden="true"></i>${esc(about)}</p>` : ""}${times}`;
  }

  if (S.world === "sound") {
    const id = videoId(p.video);
    const at = videoStart(p.video);
    return `<div class="stage-video"><iframe title="${attr(`${title}（${tr("worldSound")}）`)}"
        src="https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1${at ? `&start=${at}` : ""}"
        allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <p class="stage-note"><a href="https://www.youtube.com/watch?v=${id}${at ? `&t=${at}s` : ""}" target="_blank"
        rel="noopener noreferrer" data-action="youtube">${esc(tr("onYouTube"))}</a></p>`;
  }

  if (S.world === "visit") {
    const way = facing(scenesOf(p)[0]?.heading);
    return `<div class="stage-visit">
        <p class="value">${esc(placeText(p))}</p>
        ${way ? `<p class="stage-note"><i data-lucide="compass" aria-hidden="true"></i>${esc(way)}</p>` : ""}
        <button type="button" class="button button-primary" data-action="locate">
          <i data-lucide="map-pinned" aria-hidden="true"></i><span>${esc(tr("showOnMap"))}</span></button>
        ${routeLink(p)}
      </div>`;
  }

  const shots = p.photos || [];
  return shots.length ? `<div class="detail-gallery">${shots.map((x, i) =>
    frame(x.src, shots.length > 1 ? `${title}（${i + 1}/${shots.length}）` : title, i)).join("")}</div>` : "";
}

/* 切り替えの部分だけを描き直す。読んでいた位置とフォーカスはそのまま残る */
function paintStage() {
  const p = S.spots.find((x) => x.id === S.selected);
  if (!p) return;
  E.detailPanel.querySelector(".stage").innerHTML = stage(p);
  E.detailPanel.querySelectorAll("[data-world]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.world === S.world)));
  icons();
}

function openWorld(world) {
  if (world === S.world) return;
  S.world = world;
  track("open_world", { world, spot_id: S.selected });
  paintStage();
  if (world === "visit") locate(false);
}

/* 地図を現地まで寄せる */
function locate(scroll = true) {
  const p = S.spots.find((x) => x.id === S.selected);
  if (!p || !S.map || !valid(p.lat, p.lng)) return;
  S.map.setView([p.lat, p.lng], 16, { animate: !reducedMotion() });
  if (scroll && narrow()) showAt($("map"), "center");
}

/* 撮影したときの向き（写真に記録された方位）を、8方位の言葉にする */
function facing(deg) {
  if (!Number.isFinite(deg)) return "";
  return tr("facing", { dir: tr("directions").split(",")[Math.round(deg / 45) % 8] });
}

function videoId(url) {
  const m = String(url || "").match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/);
  return m ? m[1] : "";
}

/* ?t=95 や ?t=1m35s を秒にする。長い動画の、その場所の場面から始められる */
function videoStart(url) {
  const m = String(url || "").match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?(?=&|#|$)/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

/* 選んだ作品に近い順に n 件返す */
function nearbySpots(p, n) {
  if (!valid(p.lat, p.lng)) return [];
  return S.spots
    .filter((x) => x.id !== p.id && valid(x.lat, x.lng) && isShown(x))
    .map((x) => ({ p: x, km: distanceKm(p.lat, p.lng, x.lat, x.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

function showDate(iso, monthOnly = false) {
  const d = new Date(iso || "");
  if (Number.isNaN(d.getTime())) return "";
  /* 日付だけの値は世界時の0時になる。見る人の時差で前日にずれないようにする */
  const zone = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? { timeZone: "UTC" } : {};
  const form = monthOnly ? { year: "numeric", month: "long" } : { dateStyle: "long" };
  try {
    return new Intl.DateTimeFormat(S.lang === "zh" ? "zh-CN" : S.lang, { ...form, ...zone }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function detailClick(ev) {
  const act = ev.target.closest("[data-action]");
  if (!act) return;
  const a = act.dataset.action;
  if (a === "close") return closeDetail();
  if (a === "world") return openWorld(act.dataset.world);
  if (a === "time") {
    S.scene = Number(act.dataset.index);
    paintStage();
    return E.detailPanel.querySelector(".times [aria-pressed='true']")?.focus();
  }
  if (a === "locate") return locate();
  if (a === "route" || a === "youtube") return track(a === "route" ? "open_route" : "open_youtube", { spot_id: S.selected });
  if (a === "lightbox") return openLightbox(act.dataset.src, act.dataset.caption, Number(act.dataset.index || 0));
  if (a === "edit") return editSpot(act.dataset.id);
  if (a === "share") return share(act.dataset.id);
  if (a === "card") return exportCard(act.dataset.id);
  if (a === "select" && act.dataset.id) {
    const step = act.dataset.step;
    selectSpot(act.dataset.id, false);
    /* 描き直しで消えたボタンにフォーカスを戻し、続けて送れるようにする */
    if (step) E.detailPanel.querySelector(`[data-step="${step}"]:not([disabled])`)?.focus({ preventScroll: true });
    return;
  }
  if (a === "tag") {
    S.show = "";
    toggleTag(act.dataset.tag);
  }
}

/* ========================== 7. 地図 ========================== */

function initMap() {
  if (!window.L) { status(tr("mapLibraryMissing")); return; }
  S.map = L.map("map", { zoomControl: true, attributionControl: true });
  S.map.fitBounds(L.latLngBounds(HOME_BOUNDS), { padding: [20, 20] });
  /* 標準地図に加えて、国土地理院の航空写真と淡色地図を選べるようにする */
  const layers = {
    [tr("layerStandard")]: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: "&copy; OpenStreetMap",
    }),
    [tr("layerPhoto")]: L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg", {
      maxZoom: 18, attribution: "<a href='https://maps.gsi.go.jp/development/ichiran.html' target='_blank' rel='noopener'>国土地理院</a>",
    }),
    [tr("layerPale")]: L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: "<a href='https://maps.gsi.go.jp/development/ichiran.html' target='_blank' rel='noopener'>国土地理院</a>",
    }),
  };
  Object.values(layers)[0].addTo(S.map);
  S.layers = layers;
  S.layerControl = L.control.layers(layers, null, { position: "topright" }).addTo(S.map);
  S.layer = L.markerClusterGroup
    ? L.markerClusterGroup({
      showCoverageOnHover: false,
      disableClusteringAtZoom: 13,
      maxClusterRadius: 54,
      chunkedLoading: true,
      iconCreateFunction: clusterIcon,
    })
    : L.layerGroup();
  S.layer.addTo(S.map);
  S.trail = L.layerGroup().addTo(S.map);
  /* 詳細や編集の欄が開くと地図の幅が変わる。知らせないと、選んだ作品が真ん中からずれる */
  if (window.ResizeObserver) new ResizeObserver(() => S.map.invalidateSize({ animate: false })).observe($("map"));
  S.map.on("click", (ev) => {
    if (!S.pick) return;
    setCoord(ev.latlng.lat, ev.latlng.lng);
    stopPick();
  });
}

function markers() {
  if (!S.layer) return;
  S.layer.clearLayers();
  S.trail.clearLayers();
  S.markers.clear();
  /* 企画展では、鑑賞する順に番号を付けて線でつなぐ。つくっている最中も同じに見せる */
  const route = showRows(S.curating || showNow());
  const rows = filtered().filter((p) => valid(p.lat, p.lng));
  new Set([...route, ...rows]).forEach((p) => {
    const order = route.indexOf(p) + 1;
    const mk = L.marker([p.lat, p.lng], {
      icon: markerIcon(photo(p), p.id === S.selected, order),
      order,
      alt: txt(p, "title"),
      keyboard: true,
      title: txt(p, "title"),
      photoSrc: photo(p),
      spotId: p.id,
    });
    mk.on("click", () => { S.fromList = false; selectSpot(p.id, false); });
    mk.on("keypress", () => { S.fromList = false; selectSpot(p.id, true); });
    (order ? S.trail : S.layer).addLayer(mk);
    S.markers.set(p.id, mk);
  });
  if (route.length > 1) {
    const line = route.map((p) => [p.lat, p.lng]);
    L.polyline(line, { className: "trail-base", weight: 8, interactive: false }).addTo(S.trail);
    L.polyline(line, { className: "trail", weight: 4, dashArray: "1 9", interactive: false }).addTo(S.trail);
  }
  fitMarkers(rows.map((p) => [p.lat, p.lng]));
}

/* 選んだ作品の印に朱の輪を付け、手前に出す */
function markActive(id, on) {
  const mk = S.markers.get(id);
  if (!mk) return;
  mk.setIcon(markerIcon(mk.options.photoSrc, on, mk.options.order));
  mk.setZIndexOffset(on ? 1000 : 0);
}

function markerIcon(src, active, order = 0) {
  const inner = src
    ? `<img src="${attr(src)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('is-empty');this.remove()">`
    : `<i data-lucide="image" aria-hidden="true"></i>`;
  return L.divIcon({
    className: "",
    html: `<span class="marker${active ? " is-active" : ""}${order ? " is-ordered" : ""}"><span class="marker-frame${src ? "" : " is-empty"}">${inner}</span>${order
      ? `<span class="order">${order}</span>` : ""}</span>`,
    iconSize: [50, 60],
    iconAnchor: order ? [25, 22] : [25, 60], /* 道筋の線が、丸い絵の真ん中を通るように */
  });
}

/* まとめ表示（クラスター）のアイコン。
   中に入っている作品の写真を1枚、無作為に選んで見せる。
   - 写真のある作品だけから選ぶ
   - 同じまとまりが残っているあいだは同じ1枚を使う。ズームや移動のたびに
     入れ替わるとちらつくので、選び直すのは中身が変わったときだけにする
   - 中身が変わったかは「件数」で見る。作品は1件ずつ地図に足されていき、そのたびに
     アイコンが作られる。件数を見ずに覚えると、最初に足された1〜2件の中から選んだ
     写真を最後まで使い続け、29件のまとまりでも2種類しか出なくなる
   - 数字は右上の札に出し、写真の下に重なった写真の気配を添える */
function clusterIcon(cluster) {
  const kids = cluster.getAllChildMarkers();
  const n = kids.length;
  let pick = cluster._notoPick;
  if (!pick || cluster._notoN !== n || !kids.includes(pick)) {
    const withPhoto = kids.filter((k) => k.options.photoSrc);
    pick = withPhoto.length ? withPhoto[Math.floor(Math.random() * withPhoto.length)] : null;
    cluster._notoPick = pick;
    cluster._notoN = n;
  }
  const src = pick?.options.photoSrc || "";
  const size = n < 10 ? 52 : n < 30 ? 60 : 68;
  const cls = n < 10 ? "s" : n < 30 ? "m" : "l";
  const label = tr("clusterLabel", { count: n });
  const inner = src
    ? `<img src="${attr(src)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('is-empty');this.remove()">`
    : "";
  return L.divIcon({
    className: "marker-cluster marker-cluster-photo",
    html: `<span class="cluster cluster-${cls}" role="img" aria-label="${attr(label)}">
      <span class="cluster-stack" aria-hidden="true"></span>
      <span class="cluster-frame${src ? "" : " is-empty"}">${inner}</span>
      <span class="cluster-count" aria-hidden="true">${n}</span>
    </span>`,
    iconSize: [size, size],
  });
}

function fitMarkers(bounds) {
  if (!S.map || !window.L) return;
  const all = S.group === "all" && !S.show;
  const target = all ? HOME_BOUNDS : bounds;
  if (!target.length) return;
  const key = `${S.show || S.group}:${target.length}`;
  if (S.fitKey === key) return;
  S.fitKey = key;
  S.map.invalidateSize({ animate: false }); /* 欄が開いて幅が変わった直後でも、いまの幅に収める */
  if (!all && bounds.length === 1) {
    S.map.setView(bounds[0], Math.max(S.map.getZoom(), 13), { animate: false });
    return;
  }
  S.map.fitBounds(L.latLngBounds(target), { padding: [28, 28], maxZoom: all ? 10 : 13, animate: false });
}

/* 地図の切替ラベルも選んだ言語に合わせる */
function relabelLayers() {
  if (!S.layerControl || !S.map) return;
  const keys = ["layerStandard", "layerPhoto", "layerPale"];
  const list = Object.values(S.layers || {});
  S.map.removeControl(S.layerControl);
  const next = {};
  list.forEach((layer, i) => { next[tr(keys[i])] = layer; });
  S.layers = next;
  S.layerControl = L.control.layers(next, null, { position: "topright" }).addTo(S.map);
}

function startPick() {
  S.pick = true;
  document.body.classList.add("picking");
  E.pickOnMapButton.setAttribute("aria-pressed", "true");
  /* 狭い画面では、地図を押すまで編集パネルをたたむ（地図がパネルの下に隠れて押せないため） */
  if (narrow()) showAt($("map"), "center");
  status(tr("pickOnMapActive"));
}

function stopPick() {
  S.pick = false;
  document.body.classList.remove("picking");
  E.pickOnMapButton.setAttribute("aria-pressed", "false");
}

/* ======================= 8. 編集フォーム ======================= */

/* 通信に失敗しても書いたものが消えないよう、入力を控えておく */
function saveFormDraft() {
  if (S.editingId) return;
  const body = {
    title: E.titleJa.value, description: E.descriptionJa.value,
    location: E.locationInfo.value, group: E.spotGroup.value,
    lat: E.latitude.value, lng: E.longitude.value,
    takenAt: E.takenAt.value, paste: E.pasteInput.value, video: E.videoUrl.value,
  };
  const empty = Object.values(body).every((v) => !String(v).trim());
  try { empty ? localStorage.removeItem(FORMDRAFT) : localStorage.setItem(FORMDRAFT, JSON.stringify(body)); } catch {}
}

function restoreFormDraft() {
  let body = null;
  try { body = JSON.parse(localStorage.getItem(FORMDRAFT) || "null"); } catch {}
  if (!body) return false;
  E.titleJa.value = body.title || "";
  E.descriptionJa.value = body.description || "";
  E.locationInfo.value = body.location || "";
  setGroupField(body.group);
  E.latitude.value = body.lat || "";
  E.longitude.value = body.lng || "";
  E.takenAt.value = body.takenAt || "";
  E.pasteInput.value = body.paste || "";
  E.videoUrl.value = body.video || "";
  E.worldFields.open = !!body.video;
  return true;
}

function clearFormDraft() {
  try { localStorage.removeItem(FORMDRAFT); } catch {}
}

function resetForm() {
  S.drafts.forEach((d) => URL.revokeObjectURL(d.preview));
  S.drafts = [];
  S.keptPhotos = [];
  S.scenes.forEach((x) => x.preview && URL.revokeObjectURL(x.preview));
  S.scenes = [];
  S.editingId = "";
  E.spotForm.reset();
  E.worldFields.open = false;
  E.photoFile.value = "";
  E.deleteButton.hidden = true;
  E.takenAt.value = "";
  E.draftToggle.checked = false;
  E.editorTitle.textContent = tr("formTitle");
  E.submitLabel.textContent = tr("save");
  E.editingNotice.hidden = true;
  E.spotForm.classList.remove("is-batch");
  clearFormStatus();
  stopPick();
  renderPhotoFields();
  renderScenes();
}

function editSpot(id) {
  const p = S.spots.find((x) => x.id === id);
  if (!p) return;
  if (S.curating) closeShowPanel();
  resetForm();
  S.editingId = id;
  setSelected(id);
  S.keptPhotos = (p.photos || []).map((x) => ({ ...x }));
  S.scenes = scenesOf(p).map((x) => ({ ...x }));
  E.videoUrl.value = p.video || "";
  E.worldFields.open = !!(S.scenes.length || p.video);
  E.titleJa.value = p.title?.ja || "";
  E.descriptionJa.value = p.description?.ja || "";
  E.locationInfo.value = p.locationText || (valid(p.lat, p.lng) ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : "");
  setGroupField(p.group || p.municipality?.ja);
  E.latitude.value = valid(p.lat, p.lng) ? p.lat.toFixed(6) : "";
  E.longitude.value = valid(p.lat, p.lng) ? p.lng.toFixed(6) : "";
  E.takenAt.value = p.takenAt || "";
  E.draftToggle.checked = !!p.draft;
  E.deleteButton.hidden = false;
  E.editorTitle.textContent = tr("formTitleEdit");
  E.submitLabel.textContent = tr("saveEdit");
  E.editingNotice.textContent = tr("editingNotice", { title: txt(p, "title") });
  E.editingNotice.hidden = false;
  openEditor();
  render();
  E.titleJa.focus();
}

async function filesChanged(ev) {
  const files = [...(ev.target.files || [])];
  for (const file of files) {
    const d = {
      file,
      preview: URL.createObjectURL(file),
      title: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
      description: "",
      location: "",
    };
    /* 写真に埋め込まれた撮影位置・日時を取り出して、空欄なら自動で入れる */
    const ex = await readExif(file).catch(() => null);
    if (ex?.lat != null && valid(ex.lat, ex.lng)) {
      d.location = `${ex.lat.toFixed(6)}, ${ex.lng.toFixed(6)}`;
      d.exif = ex;
    }
    if (ex?.taken) d.taken = ex.taken;
    S.drafts.push(d);
  }
  E.photoFile.value = "";
  openEditor();

  const first = S.drafts.find((d) => d.exif || d.taken);
  if (first && !S.editingId && !isBatch()) {
    if (first.exif && !E.locationInfo.value.trim()) {
      setCoord(first.exif.lat, first.exif.lng);
      status(tr("exifLocation"));
    }
    if (first.taken && !E.takenAt.value) E.takenAt.value = first.taken;
  }
  renderPhotoFields();
  saveFormDraft();
}

/* ---- 原風景の写真 ----
   作品とは別に持つ。撮影日と撮影した向きは写真の記録から読み、直せるようにする。 */

async function scenesChanged() {
  const files = [...E.sceneFile.files];
  E.sceneFile.value = "";
  const scenes = S.scenes; /* 読んでいる間に画面を閉じても、次の投稿に混ざらないように */
  let broken = false;
  for (const file of files) {
    const preview = URL.createObjectURL(file);
    if (!(await loadImage(preview).catch(() => null))) {
      URL.revokeObjectURL(preview);
      broken = true;
      continue;
    }
    const ex = await readExif(file).catch(() => null);
    if (scenes !== S.scenes) return URL.revokeObjectURL(preview);
    scenes.push({ file, preview, takenAt: ex?.taken || "", heading: ex?.heading });
    /* 絵には撮影地点が残らないので、原風景の写真から補う */
    if (valid(ex?.lat, ex?.lng) && !E.locationInfo.value.trim()) {
      setCoord(ex.lat, ex.lng);
      status(tr("exifLocation"));
    }
  }
  renderScenes();
  icons();
  if (broken) status(tr("sceneUnreadable"));
}

function renderScenes() {
  E.sceneList.innerHTML = S.scenes.map((x, i) => `
    <li class="scene-item">
      <img src="${attr(x.preview || x.src)}" alt="${attr(`${tr("worldReality")} ${i + 1}`)}">
      <div class="scene-fields">
        <input type="date" data-scene="${i}" value="${attr(x.takenAt || "")}" aria-label="${attr(tr("sceneDate", { index: i + 1 }))}">
        ${facing(x.heading) ? `<span class="hint">${esc(facing(x.heading))}</span>` : ""}
      </div>
      <button type="button" class="icon-button" data-scene-remove="${i}" aria-label="${attr(tr("removeScene", { index: i + 1 }))}">
        <i data-lucide="x" aria-hidden="true"></i></button>
    </li>`).join("");
}

/* 市区町村の選択肢。書き方の違いで一覧が割れないよう、決まった名前からだけ選ぶ */
function paintGroupOptions() {
  const now = E.spotGroup.value;
  E.spotGroup.innerHTML = `<option value="">${esc(tr("groupAuto"))}</option>${[...MUNICIPAL, REGION].map((m) =>
    `<option value="${attr(m.ja)}">${esc(m[S.lang])}</option>`).join("")}`;
  setGroupField(now);
}

function setGroupField(name) {
  E.spotGroup.value = name || "";
  if (E.spotGroup.selectedIndex < 0) E.spotGroup.value = ""; /* 一覧にない書き方は、自動の判定に任せる */
}

/* ---- 写真の EXIF ----
   canvas で作り直すと EXIF は消えるので、変換する前に読む。 */
async function readExif(file) {
  if (!/jpe?g/i.test(file.type) && !/\.jpe?g$/i.test(file.name)) return null;
  const buf = await file.slice(0, 256 * 1024).arrayBuffer();
  const v = new DataView(buf);
  if (v.byteLength < 8 || v.getUint16(0) !== 0xffd8) return null;
  let off = 2;
  while (off + 4 < v.byteLength) {
    if (v.getUint8(off) !== 0xff) break;
    const marker = v.getUint8(off + 1);
    if (marker === 0xda) break;
    const size = v.getUint16(off + 2);
    if (marker === 0xe1 && off + 10 < v.byteLength && v.getUint32(off + 4) === 0x45786966) {
      return readTiff(v, off + 10);
    }
    off += 2 + size;
  }
  return null;
}

function readTiff(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(o, le);
  const u32 = (o) => v.getUint32(o, le);
  if (u16(base + 2) !== 0x002a) return null;
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const each = (start, fn) => {
    if (start + 2 > v.byteLength) return;
    const n = u16(start);
    for (let i = 0; i < n; i++) {
      const e = start + 2 + i * 12;
      if (e + 12 > v.byteLength) return;
      fn(e);
    }
  };
  const where = (e) => {
    const type = u16(e + 2);
    const count = u32(e + 4);
    const len = (SIZE[type] || 1) * count;
    return { count, off: len > 4 ? base + u32(e + 8) : e + 8 };
  };
  const ascii = (e) => {
    const { off, count } = where(e);
    let out = "";
    for (let i = 0; i < count && off + i < v.byteLength; i++) {
      const c = v.getUint8(off + i);
      if (!c) break;
      out += String.fromCharCode(c);
    }
    return out;
  };
  const rationals = (e) => {
    const { off, count } = where(e);
    const out = [];
    for (let i = 0; i < count; i++) {
      if (off + i * 8 + 8 > v.byteLength) return out;
      out.push(u32(off + i * 8) / (u32(off + i * 8 + 4) || 1));
    }
    return out;
  };

  const res = {};
  let gpsIfd = 0;
  let exifIfd = 0;
  each(base + u32(base + 4), (e) => {
    const tag = u16(e);
    if (tag === 0x8825) gpsIfd = base + u32(e + 8);
    if (tag === 0x8769) exifIfd = base + u32(e + 8);
  });
  if (exifIfd) each(exifIfd, (e) => {
    if (u16(e) === 0x9003) {
      const raw = ascii(e).trim();
      const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
      if (m) res.taken = `${m[1]}-${m[2]}-${m[3]}`;
    }
  });
  if (gpsIfd) {
    let latRef = "N";
    let lngRef = "E";
    let lat = null;
    let lng = null;
    each(gpsIfd, (e) => {
      const tag = u16(e);
      if (tag === 1) latRef = ascii(e);
      if (tag === 2) lat = rationals(e);
      if (tag === 3) lngRef = ascii(e);
      if (tag === 4) lng = rationals(e);
      if (tag === 17) [res.heading] = rationals(e).map((d) => Math.round(d) % 360);
    });
    if (lat?.length === 3 && lng?.length === 3) {
      res.lat = dms(lat[0], lat[1], lat[2], latRef);
      res.lng = dms(lng[0], lng[1], lng[2], lngRef);
    }
  }
  return res;
}

/* 一括投稿モード: 修正中ではなく、新しい写真が2枚以上あるとき */
function isBatch() { return !S.editingId && S.drafts.length > 1; }

function renderPhotoFields() {
  E.spotForm.classList.toggle("is-batch", isBatch());
  E.photoPicker.querySelector("span").textContent = tr(S.editingId || S.drafts.length ? "addPhoto" : "choosePhoto");
  const photoLabel = (i, n) => {
    const t = (E.titleJa.value || "").trim() || tr("photos");
    return n > 1 ? `${t}（${i + 1}/${n}）` : t;
  };

  /* 登録済みの写真（修正中のみ） */
  if (!S.keptPhotos.length) {
    E.currentPhotos.hidden = true;
    E.currentPhotos.innerHTML = "";
  } else {
    E.currentPhotos.hidden = false;
    E.currentPhotos.innerHTML = `<p class="field-label">${esc(tr("currentPhotos"))}</p>
      <ul class="photo-grid">${S.keptPhotos.map((x, i) => `
        <li class="photo-item">
          <img src="${attr(x.src)}" alt="${attr(photoLabel(i, S.keptPhotos.length))}" loading="lazy">
          <button type="button" class="photo-remove" data-remove-kept="${i}"
            aria-label="${attr(tr("removePhoto", { name: photoLabel(i, S.keptPhotos.length) }))}">
            <i data-lucide="x" aria-hidden="true"></i>
          </button>
        </li>`).join("")}</ul>`;
  }

  /* これから追加する写真 */
  if (!S.drafts.length) {
    E.photoPreview.innerHTML = S.keptPhotos.length ? "" : `<p class="hint">${esc(tr("noPreview"))}</p>`;
    icons();
    return;
  }
  if (!isBatch()) {
    if (!S.editingId && !E.titleJa.value) E.titleJa.value = S.drafts[0].title;
    E.photoPreview.innerHTML = `<p class="field-label">${esc(tr("newPhotos"))}</p>
      <ul class="photo-grid">${S.drafts.map((d, i) => `
        <li class="photo-item">
          <img src="${attr(d.preview)}" alt="${attr(d.title)}">
          <button type="button" class="photo-remove" data-remove-draft="${i}"
            aria-label="${attr(tr("removePhoto", { name: d.title }))}">
            <i data-lucide="x" aria-hidden="true"></i>
          </button>
        </li>`).join("")}</ul>`;
    icons();
    return;
  }
  E.photoPreview.innerHTML = `<p class="field-label">${esc(tr("newPhotos"))}</p>
    <ul class="batch-list">${S.drafts.map((d, i) => `
      <li class="batch-item">
        <div class="batch-thumb">
          <img src="${attr(d.preview)}" alt="${attr(d.title)}">
          <button type="button" class="photo-remove" data-remove-draft="${i}"
            aria-label="${attr(tr("removePhoto", { name: d.title }))}">
            <i data-lucide="x" aria-hidden="true"></i>
          </button>
        </div>
        <div class="batch-fields">
          <label class="field"><span class="field-label">${esc(tr("photoTitle", { index: i + 1 }))}</span>
            <input type="text" data-draft-field="title" data-index="${i}" value="${attr(d.title)}"></label>
          <label class="field"><span class="field-label">${esc(tr("photoDescription", { index: i + 1 }))}</span>
            <textarea rows="2" data-draft-field="description" data-index="${i}">${esc(d.description)}</textarea></label>
          <label class="field"><span class="field-label">${esc(tr("photoLocation", { index: i + 1 }))}</span>
            <input type="text" data-draft-field="location" data-index="${i}" value="${attr(d.location)}"
              placeholder="37°22'14.5&quot;N 137°14'25.7&quot;E"></label>
        </div>
      </li>`).join("")}</ul>`;
  icons();
}

function applyPaste() {
  const records = parsePaste(E.pasteInput.value);
  if (!records.length) return;
  if (isBatch()) {
    records.forEach((r, i) => S.drafts[i] && Object.assign(S.drafts[i], {
      title: r.title || S.drafts[i].title,
      description: r.description || S.drafts[i].description,
      location: r.location || S.drafts[i].location,
    }));
  } else {
    const r = records[0];
    if (r.title) E.titleJa.value = r.title;
    if (r.description) E.descriptionJa.value = r.description;
    if (r.location) E.locationInfo.value = r.location;
    const c = coords(r.location);
    if (c) setCoord(c.lat, c.lng, false);
  }
  renderPhotoFields();
  status(`${records.length}`);
}

async function saveForm(ev) {
  ev.preventDefault();
  if (!ghReady()) return requestSync();

  const editing = S.editingId ? S.spots.find((x) => x.id === S.editingId) : null;
  const entries = buildEntries(editing);
  if (!entries.length || entries.some((e) => !e.title || !e.c)) return status(tr("invalidLocation"));
  /* 原風景と動画は1点の作品に付けるもの。まとめて投稿するときは、欄ごと隠れている */
  const single = !isBatch();
  const video = single ? E.videoUrl.value.trim() : "";
  if (video && !videoId(video)) return status(tr("videoInvalid"));

  const before = S.spots;
  const next = [...S.spots];
  status(tr("saving"));
  E.submitButton.disabled = true;
  try {
    await loadAreas();
    for (let i = 0; i < entries.length; i++) {
      const { drafts, title, description, locationText, c } = entries[i];
      const id = editing ? editing.id : idNew();
      const photos = editing ? [...S.keptPhotos] : [];
      for (let k = 0; k < drafts.length; k++) {
        if (drafts[k]?.file) photos.push(await makePhoto(drafts[k].file, id, photos.length));
      }
      /* 失敗してやり直すときに二重に送らないよう、送り終えたものから置き換える */
      for (let k = 0; single && k < S.scenes.length; k++) S.scenes[k] = await makeScene(S.scenes[k], id, k);
      const scenes = single ? S.scenes.map(({ preview, ...x }) => x) : [];
      /* 場所だけを直したときは、前の分類を引きずらずに判定し直す */
      const moved = editing && E.spotGroup.value === editing.group && distanceKm(editing.lat, editing.lng, c.lat, c.lng) > 0.05;
      const chosen = !moved && [...MUNICIPAL, REGION].find((m) => m.ja === E.spotGroup.value);
      const muni = chosen ? namesOf(chosen) : inferMunicipality([title, description, locationText].join("\n"), c.lat, c.lng);
      const spot = {
        id,
        createdAt: editing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        title: titleObj(title, description),
        description: bodyObj(description),
        municipality: muni,
        group: muni.ja,
        locationText,
        lat: c.lat,
        lng: c.lng,
        photos,
      };
      const taken = E.takenAt.value.trim() || drafts.find((d) => d?.taken)?.taken || editing?.takenAt || "";
      if (taken) spot.takenAt = taken;
      if (scenes.length) spot.scenes = scenes;
      if (video) spot.video = video;
      if (E.draftToggle.checked) spot.draft = true;
      if (editing) {
        const at = next.findIndex((x) => x.id === id);
        at >= 0 ? (next[at] = spot) : next.unshift(spot);
      } else {
        next.unshift(spot);
      }
    }
    S.spots = next;
    await syncGh(editing ? "Edit Noto museum map post" : "Update Noto museum map posts");
    clearFormDraft();
    render();
    const count = entries.length;
    resetForm();
    closeEditor();
    toast(editing ? tr("updateComplete") : count > 1 ? tr("postCompleteMany", { count }) : tr("postComplete"));
  } catch (e) {
    S.spots = before;
    saveLocal();
    render();
    status(`${tr("syncFailed")} ${e.message || ""}`);
    if (!ghReady()) reconnect(e);
  } finally {
    E.submitButton.disabled = false;
  }
}

/* 入力欄と下書きから、保存する投稿の一覧を組み立てる */
function buildEntries(editing) {
  const pasted = parsePaste([E.pasteInput.value, E.descriptionJa.value].filter(Boolean).join("\n\n"));
  const common = () => {
    const title = E.titleJa.value.trim();
    const description = E.descriptionJa.value.trim();
    const rawLocation = E.locationInfo.value.trim();
    const parsed = pasted[0];
    const locationText = parsed?.location && (!rawLocation || !coords(rawLocation)) ? parsed.location : rawLocation;
    return { title, description, locationText, c: coords(locationText) || manualCoords() };
  };

  /* 修正中、または新しい写真が1枚以下: 1件の投稿としてまとめる */
  if (editing || !isBatch()) {
    const base = common();
    return [{ ...base, drafts: S.drafts }];
  }

  /* 一括投稿: 写真1枚につき1件 */
  return S.drafts.map((d, i) => {
    const parsed = pasted[i] || null;
    const title = (d.title || "").trim() || (parsed?.title || "").trim();
    const description = (d.description || "").trim() || (parsed?.description || "").trim();
    const rawLocation = (d.location || "").trim();
    const locationText = rawLocation && coords(rawLocation) ? rawLocation : (parsed?.location || rawLocation || E.locationInfo.value.trim());
    return { drafts: [d], title, description, locationText, c: coords(locationText) || manualCoords() };
  });
}

async function removeSpot(id) {
  if (!ghReady()) return requestSync();
  const p = S.spots.find((x) => x.id === id);
  if (!p) return;
  if (!window.confirm(tr("deleteConfirm", { title: txt(p, "title") }))) return;
  const before = S.spots;
  S.spots = S.spots.filter((x) => x.id !== id);
  setSelected("");
  status(tr("saving"));
  try {
    await syncGh("Delete Noto map post");
    resetForm();
    closeEditor();
    render();
    offerUndo(p);
  } catch (e) {
    S.spots = before;
    saveLocal();
    render();
    status(`${tr("syncFailed")} ${e.message || ""}`);
    if (!ghReady()) reconnect(e);
  }
}

/* ========================= 9. 位置情報 ========================= */

/* iPhone や Google マップが出す ’ ” 、全角英数、読点をここで吸収する。
   これを通さないと DMS 表記の大半が解析できない。 */
function normalizeCoordText(value) {
  return String(value || "")
    .replace(/[‘’ʼʹ′＇]/g, "'")
    .replace(/[“”″＂]/g, '"')
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/[，、]/g, ",")
    .replace(/[．。]/g, ".")
    .replace(/[ºﾟ゜。]/g, "°")
    .replace(/　/g, " ");
}

const DMS_RE = /(\d{1,3})\s*°\s*(\d{1,2})\s*'\s*(\d{1,2}(?:\.\d+)?)\s*"?\s*([NSns])[\s,]+(\d{1,3})\s*°\s*(\d{1,2})\s*'\s*(\d{1,2}(?:\.\d+)?)\s*"?\s*([EWew])/;
const DEC_RE = /([-+]?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*([-+]?\d{1,3}(?:\.\d+)?)/;

function coords(value) {
  const s = normalizeCoordText(value);
  const m = s.match(DMS_RE);
  if (m) {
    const lat = dms(+m[1], +m[2], +m[3], m[4]);
    const lng = dms(+m[5], +m[6], +m[7], m[8]);
    return valid(lat, lng) ? { lat, lng } : null;
  }
  const n = s.match(DEC_RE);
  if (!n) return null;
  const lat = Number(n[1]);
  const lng = Number(n[2]);
  return valid(lat, lng) ? { lat, lng } : null;
}

function coordMatches(text) {
  const s = normalizeCoordText(text);
  const out = [];
  [new RegExp(DMS_RE.source, "g"), new RegExp(DEC_RE.source, "g")].forEach((re) => {
    let m;
    while ((m = re.exec(s))) out.push({ index: m.index, text: m[0] });
  });
  return out.sort((a, b) => a.index - b.index);
}

function dms(d, m, s, hemi) {
  const v = d + m / 60 + s / 3600;
  return /[SWsw]/.test(hemi) ? -v : v;
}

/* 空欄は 0 ではなく「未入力」として扱う。ここが 0,0 保存の原因だった。 */
function manualCoords() {
  const latRaw = E.latitude.value.trim();
  const lngRaw = E.longitude.value.trim();
  if (!latRaw || !lngRaw) return null;
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  return valid(lat, lng) ? { lat, lng } : null;
}

function setCoord(lat, lng, writeText = true) {
  E.latitude.value = lat.toFixed(6);
  E.longitude.value = lng.toFixed(6);
  if (writeText) E.locationInfo.value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

function useCurrentPosition() {
  if (!navigator.geolocation) return status(tr("invalidLocation"));
  navigator.geolocation.getCurrentPosition(
    (p) => { setCoord(p.coords.latitude, p.coords.longitude); status(tr("locationInfo")); },
    () => status(tr("invalidLocation")),
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

/* 貼り付けた文章を、座標1つにつき1作品として分ける。番号とハッシュタグは座標の後ろに
   書かれるので、その並びが終わったところで次の作品と区切る。 */
function parsePaste(text) {
  const src = String(text || "").trim();
  if (!src) return [];
  const ms = coordMatches(src);
  if (!ms.length) return [record(src, "")];
  let from = 0;
  return ms.map((m, i) => {
    const end = m.index + m.text.length;
    const tail = src.slice(end).match(/^.*(?:\n[^\S\n]*(?:(?:#|Archive\s*\d).*)?)*/i)[0].length;
    const to = i === ms.length - 1 ? src.length : Math.min(end + tail, ms[i + 1].index);
    const block = src.slice(from, to);
    from = to;
    return record(block, m.text);
  });
}

/* 題名と座標には専用の欄がある。それ以外は、番号もハッシュタグも説明に残す。
   落とすと、番号のない作品、作家や様式で探せない作品になってしまう。 */
function record(block, ctext) {
  const lines = block.split(/\r?\n/).map((x) => x.trim())
    .filter((x) => !/^(タイトル|位置情報|詳細|説明|title|location|description)$/i.test(x));
  const ci = ctext ? lines.findIndex((x) => normalizeCoordText(x).includes(ctext)) : -1;
  const before = (ci >= 0 ? lines.slice(0, ci) : lines).filter((x) => x && !isMetaLine(x) && !isPlaceLine(x));
  const title = (ci >= 0 ? [...before].reverse() : before)
    .find((x) => /[【｜\u3040-\u30ff\u3400-\u9fff]/.test(x) && x.length <= 120) || before.pop() || "";
  const description = lines.filter((x, i) => i !== ci && (!x || x !== title)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, description, location: ctext };
}

/* ---- 自治体の判定 ---- */

/* ローマ字の地名は語頭でしか認めない。単純な部分一致だと
   Ishikawa の shika が志賀町に、Hodatsushimizu の himi が氷見市に
   誤って当たる。日本語には語の切れ目が無いので部分一致のままでよい。 */
function hasTerm(text, key) {
  if (!/^[\x20-\x7e]+$/.test(key)) return text.includes(key);
  let from = 0;
  for (;;) {
    const at = text.indexOf(key, from);
    if (at < 0) return false;
    const before = at === 0 ? "" : text[at - 1];
    if (!/[a-z0-9]/.test(before)) return true;
    from = at + 1;
  }
}

/* 本文に出てくる自治体を全部拾う。「中能登町」のように、
   他の地名を内側に含むものは長いほうだけ残す。 */
function textMatches(text) {
  const s = String(text || "").toLowerCase();
  const hits = [];
  MUNICIPAL.forEach((m) => {
    let key = "";
    [m.ja, m.en, m.ko, m.zh, ...m.aliases].forEach((raw) => {
      const k = String(raw).toLowerCase();
      if (k.length > key.length && hasTerm(s, k)) key = k;
    });
    if (key) hits.push({ m, key });
  });
  return hits.filter((h) => !hits.some((o) => o !== h && o.key.length > h.key.length && o.key.includes(h.key)));
}

function inferByText(text) {
  const hits = textMatches(text);
  return hits.length === 1 ? hits[0].m : null;
}

/* 候補のうち、写真の位置にいちばん近いものを返す */
function nearestOf(list, lat, lng) {
  if (!list.length) return null;
  if (!valid(lat, lng)) return list[0];
  let best = list[0];
  let bestKm = Infinity;
  list.forEach((m) => {
    const km = distanceKm(lat, lng, m.lat, m.lng);
    if (km < bestKm) { bestKm = km; best = m; }
  });
  return best;
}

/* 本文に地名が無いときは、座標から最寄りの自治体を採る。 */
function inferByCoords(lat, lng) {
  if (!valid(lat, lng)) return null;
  let best = null;
  let bestKm = Infinity;
  MUNICIPAL.forEach((m) => {
    const km = distanceKm(lat, lng, m.lat, m.lng);
    if (km < bestKm) { bestKm = km; best = m; }
  });
  return bestKm <= NEAR_KM ? best : null;
}

function distanceKm(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ---- 市町の境界 ----
   役所からの距離で決めると、市境や金沢市内の作品が隣の市町に入ってしまう。
   data/areas.json は国土数値情報の行政区域を軽くしたもの。編集のときにだけ読む。 */

let areas = null;

async function loadAreas() {
  if (areas) return;
  try {
    const r = await fetch(AREAS);
    if (r.ok) useAreas(await r.json());
  } catch (e) {
    console.warn("areas", e); /* 読めなければ、役所からの距離で決める */
  }
}

function useAreas(j) {
  areas = MUNICIPAL.filter((m) => j?.areas?.[m.ja]).map((m) => ({ m, rings: j.areas[m.ja] }));
}

/* 座標に近い市町を、近い順に返す。中にあるものは km が 0。境界を読めていなければ null */
function areasNear(lat, lng) {
  if (!areas?.length || !valid(lat, lng)) return null;
  return areas.map(({ m, rings }) => ({ m, km: ringsKm(rings, lat, lng) })).sort((a, b) => a.km - b.km);
}

/* 輪の中なら 0、外なら縁までの距離(km) */
function ringsKm(rings, lat, lng) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.98;
  let best = Infinity;
  for (const r of rings) {
    let inside = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = (r[j] - lng) * kx;
      const ay = (r[j + 1] - lat) * ky;
      const bx = (r[i] - lng) * kx;
      const by = (r[i + 1] - lat) * ky;
      if ((ay > 0) !== (by > 0) && ax + ((bx - ax) * ay) / (ay - by) > 0) inside = !inside;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
    if (inside) return 0;
  }
  return best;
}

/* 判定の順番
   1. 座標がどの市町の中にあるか。海の上なら、1.5km以内でいちばん近い市町
      市境のそばだけは、本文に市町の名前が1つだけ書いてあればそれを採る
   2. 座標がどの市町からも遠い → 本文の地名。複数あれば近いほう
   境界のデータを読めなかったときは、本文の地名、最寄りの役所の順に決める。 */
function inferMunicipality(text, lat, lng) {
  const named = textMatches(text).map((h) => h.m);
  const near = areasNear(lat, lng);
  let m = null;
  if (near && near[0].km <= COAST_KM) {
    const s = String(text || "").toLowerCase();
    const edge = near.filter((a) => a.km <= EDGE_KM && [a.m.ja, a.m.en].some((n) => hasTerm(s, n.toLowerCase())));
    m = edge.length === 1 ? edge[0].m : near[0].m;
  } else {
    m = named.length === 1 ? named[0]
      : named.length > 1 ? nearestOf(named, lat, lng)
      : near ? null : inferByCoords(lat, lng);
  }
  return namesOf(m || REGION);
}

function namesOf({ ja, en, ko, zh }) { return { ja, en, ko, zh }; }

/* ---- 市区町村の一括付け替え ---- */

function openBulk() {
  const opts = (sel) => MUNICIPAL.map((m) => `<option value="${attr(m.ja)}"${m.ja === sel ? " selected" : ""}>${esc(m[S.lang] || m.ja)}</option>`).join("");
  E.bulkFrom.innerHTML = `<option value="">${esc(tr("bulkAll"))}</option>` +
    `<option value="${attr(REGION.ja)}">${esc(REGION[S.lang])}</option>` + opts("");
  E.bulkTo.innerHTML = opts(MUNICIPAL[0].ja);
  E.bulkFrom.onchange = showBulkCount;
  showBulkCount();
  openModal(E.bulkModal, E.bulkFrom);
}

function bulkTargets() {
  const from = E.bulkFrom.value;
  return from ? S.spots.filter((p) => (p.municipality?.ja || "") === from) : filtered();
}

function showBulkCount() {
  E.bulkCount.textContent = tr("bulkCount", { count: bulkTargets().length });
}

async function applyBulk(ev) {
  ev.preventDefault();
  const rows = bulkTargets();
  const to = MUNICIPAL.find((m) => m.ja === E.bulkTo.value);
  if (!rows.length || !to) return closeModal(E.bulkModal);
  const before = S.spots;
  const ids = new Set(rows.map((p) => p.id));
  S.spots = S.spots.map((p) => (ids.has(p.id)
    ? { ...p, municipality: namesOf(to), group: to.ja, updatedAt: new Date().toISOString() }
    : p));
  status(tr("saving"));
  try {
    await syncGh("Reassign Noto map municipalities");
    closeModal(E.bulkModal);
    render();
    toast(tr("bulkDone", { count: rows.length }));
  } catch (e) {
    S.spots = before;
    saveLocal();
    render();
    status(`${tr("syncFailed")} ${e.message || ""}`);
  }
}

/* ======================= 10. GitHub 連携 ======================= */

function ghCfg() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(GHCFG) || "{}"); } catch { c = {}; }
  return {
    repo: c.repo || REPO,
    branch: c.branch || BRANCH,
    token: store(GHTOKEN) || sessionStorage.getItem(GHTOKEN) || "",
  };
}

function ghReady() {
  const c = ghCfg();
  return !!(c.repo && c.branch && c.token);
}

/* token 欄には保存済みの値を書き戻さない。伏せ字なので中身が読めず、
   貼り付けが置換ではなく連結になって壊れた token が保存されてしまう。 */
function fillGh() {
  const c = ghCfg();
  E.githubRepoInput.value = c.repo;
  E.githubBranchInput.value = c.branch;
  E.githubTokenInput.value = "";
  E.githubSyncStatus.textContent = c.token ? tr("tokenStored") : tr("tokenCopy");
  E.githubSyncError.hidden = true;
}

function requestSync() {
  fillGh();
  openModal(E.githubSyncModal, E.githubTokenInput);
  status(tr("syncRequired"));
}

function reconnect(err) {
  requestSync();
  E.githubSyncError.hidden = false;
  E.githubSyncError.textContent = err?.message || tr("syncRequired");
}

async function connectGh(ev) {
  ev.preventDefault();
  E.githubSyncError.hidden = true;
  store(GHCFG, JSON.stringify({
    repo: E.githubRepoInput.value.trim() || REPO,
    branch: E.githubBranchInput.value.trim() || BRANCH,
  }));
  const typed = E.githubTokenInput.value.trim();
  if (typed) store(GHTOKEN, typed);
  try {
    if (!ghReady()) throw new Error(tr("token"));
    await loadRemote();
    await syncGh("Sync Noto museum map posts");
    closeModal(E.githubSyncModal);
    status(tr("syncConnected"));
    render();
  } catch (e) {
    E.githubSyncError.hidden = false;
    E.githubSyncError.textContent = `${tr("syncFailed")} ${e.message || ""}`;
  }
}

async function loadRemote() {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${DATA}?v=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    if (!Array.isArray(j)) return;
    const remote = j.map(norm).filter(Boolean);
    S.spots = mergeSpots(remote, S.spots);
    markSynced(remote);
    saveLocal();
  } catch (e) {
    console.warn("Remote data could not be loaded.", e);
  }
}

function mergeSpots(remote, local) {
  const byId = new Map();
  const at = (s) => Date.parse(s?.updatedAt || s?.createdAt || "") || 0;
  const put = (s) => {
    if (!s?.id) return;
    const cur = byId.get(s.id);
    if (!cur || at(s) >= at(cur)) byId.set(s.id, s);
  };
  remote.forEach(put);
  local.filter(isLocalOnly).forEach(put);
  return [...byId.values()].sort((a, b) => at(b) - at(a));
}

function isLocalOnly(spot) {
  return !!spot?.localOnly || (spot?.photos || []).some((p) => String(p?.src || "").startsWith("data:"));
}

/* data/spots.json は、別の端末や自動取り込み(automation/)からも書き換わる。
   画面を開いたときの一覧で丸ごと上書きすると、その間に増えた作品が消えてしまう。
   そこで、最後に読み込んだ内容(S.base)と見比べて、この画面で変えた分だけを
   最新の内容に重ねてから保存する。 */
async function syncGh(message) {
  const mine = [];
  for (const spot of S.spots) mine.push({ ...bare(spot), photos: await persistPhotos(spot) });
  let rows = mine;
  await retryConflict(async () => {
    const cur = await readRows(DATA);
    rows = cur ? overlay(cur.rows, mine) : mine;
    await putGh(DATA, b64(`${JSON.stringify(rows, null, 2)}\n`), message, cur?.sha || null, true);
  });
  S.spots = rows.map(norm).filter(Boolean);
  markSynced(S.spots);
  saveLocal();
  await publishFeeds(rows).catch((e) => console.warn("feed", e));
}

/* 画面のためだけに付けている項目を外した、保存用の形 */
function bare(spot) {
  const { localOnly, artists, topics, archive, ...rest } = spot;
  return rest;
}

function markSynced(rows) {
  S.base = new Map(rows.map((p) => [p.id, JSON.stringify(bare(p))]));
}

function overlay(remote, mine) {
  const changed = (p) => S.base.get(p.id) !== JSON.stringify(p);
  const own = new Map(mine.map((p) => [p.id, p]));
  const there = new Set(remote.map((p) => p?.id));
  const at = (p) => Date.parse(p?.updatedAt || p?.createdAt || "") || 0;
  return [
    /* ここで増やした投稿。裏で消された投稿は、ここで直していたときだけ残す */
    ...mine.filter((p) => !there.has(p.id) && changed(p)),
    /* S.base にあって手元に無いのは、ここで消した投稿。S.base に無いのは裏で増えた投稿 */
    ...remote.filter((p) => own.has(p?.id) || !S.base.has(p?.id))
      .map((p) => { const o = own.get(p?.id); return o && changed(o) ? o : p; }),
  ].sort((a, b) => at(b) - at(a));
}

async function readRows(path) {
  const cur = await getGh(path);
  if (!cur) return null;
  /* 1MB を超えたファイルは中身が付いてこないので、別の窓口から読む */
  const { content } = cur.content ? cur : await callGh(`git/blobs/${cur.sha}`);
  const bytes = Uint8Array.from(atob(content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
  const rows = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(rows)) throw new Error(path);
  return { rows, sha: cur.sha };
}

/* ほかの保存と同じ瞬間に重なると 409 が返る。少し待って、最新の内容からやり直す。 */
async function retryConflict(work) {
  for (let tries = 1; ; tries++) {
    try {
      return await work();
    } catch (e) {
      if (e.status !== 409 || tries >= 6) throw e;
      await new Promise((ok) => setTimeout(ok, 400 * tries));
    }
  }
}

/* 投稿を保存するたびに sitemap.xml と feed.xml も更新する。
   静的サイトなので、ここで書かないと新着が検索・購読に載らない。 */
async function publishFeeds(rows) {
  for (const [path, text] of feedFiles(rows)) {
    await retryConflict(async () => {
      const cur = await getGh(path).catch(() => null);
      await putGh(path, b64(text), "Update Noto map feeds", cur?.sha || null, true);
    });
  }
}

/* 公開する sitemap.xml と feed.xml の中身を作る。書き込みとは切り離してある。 */
function feedFiles(rows, site = `${location.origin}${location.pathname}`.replace(/index\.html$/, "")) {
  const live = rows.filter((p) => !p.draft);
  const esc2 = (t) => String(t ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const when = (p) => (p.updatedAt || p.createdAt || new Date().toISOString());

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${esc2(site)}</loc><changefreq>weekly</changefreq></url>
${live.map((p) => `  <url><loc>${esc2(`${site}?id=${p.id}`)}</loc><lastmod>${when(p).slice(0, 10)}</lastmod></url>`).join("\n")}
</urlset>
`;

  const items = live.slice(0, 40).map((p) => `    <item>
      <title>${esc2(p.title?.ja || "")}</title>
      <link>${esc2(`${site}?id=${p.id}`)}</link>
      <guid isPermaLink="true">${esc2(`${site}?id=${p.id}`)}</guid>
      <pubDate>${new Date(when(p)).toUTCString()}</pubDate>
      <category>${esc2(p.municipality?.ja || "")}</category>
      <description>${esc2((p.description?.ja || "").slice(0, 400))}</description>
    </item>`).join("\n");

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
    <title>のとのおと美術館デジタルマップ</title>
    <link>${esc2(site)}</link>
    <description>能登と氷見で出会った風景を、AIを使って美術史のさまざまな視点から描き直すデジタル美術館</description>
    <language>ja</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
</channel></rss>
`;

  return [["sitemap.xml", sitemap], ["feed.xml", feed]];
}

async function persistPhotos(spot) {
  const out = [];
  const shots = spot.photos || [];
  for (let i = 0; i < shots.length; i++) {
    const p = shots[i];
    if (!p?.src) continue;
    if (String(p.src).startsWith("data:")) out.push(await uploadDataPhoto(p.src, spot.id, i, p.alt || `photo-${i + 1}`));
    else out.push(p);
  }
  return out;
}

async function uploadDataPhoto(dataUrl, spotId, index, alt) {
  const parts = String(dataUrl).split(",");
  if (parts.length < 2) return { src: dataUrl, alt };
  const ext = parts[0].includes("png") ? "png" : parts[0].includes("webp") ? "webp" : "jpg";
  const path = `${MEDIA}/${Date.now()}-${spotId}-${index + 1}-${slug(alt)}.${ext}`;
  await retryConflict(() => putGh(path, parts.slice(1).join(","), `Add Noto map photo ${spotId}`, null, true));
  return { src: raw(path), alt, path };
}

async function makePhoto(file, spotId, index) {
  if (!ghReady()) throw new Error(tr("syncRequired"));
  const p = await prepImage(file);
  const path = `${MEDIA}/${Date.now()}-${spotId}-${index + 1}-${slug(file.name)}.${p.ext}`;
  await retryConflict(() => putGh(path, p.base64, `Add Noto map photo ${spotId}`, null, true));
  return { src: raw(path), alt: file.name, path };
}

/* 原風景の写真。縮めて作り直すので、撮影地点などの埋め込み情報は消える。ファイル名も残さない */
async function makeScene(x, spotId, index) {
  if (!x.file) return x;
  const { file, ...rest } = x;
  const p = await prepImage(file, true);
  const path = `${SCENES}/${Date.now()}-${spotId}-${index + 1}.${p.ext}`;
  await retryConflict(() => putGh(path, p.base64, `Add Noto map scene ${spotId}`, null, true));
  return { ...rest, src: raw(path), path };
}

/* strict のときは、開けない写真をそのまま送らずに止める */
function prepImage(file, strict = false) {
  return new Promise((resolve, reject) => {
    const fallback = () => (strict ? reject(new Error(tr("sceneUnreadable"))) : readDataUrl(file).then(
      (dataUrl) => resolve({ dataUrl, base64: dataUrl.split(",")[1] || "", ext: ext(file) }),
      reject,
    ));
    if (!strict && (!file.type.startsWith("image/") || /hei[cf]/i.test(file.name))) return fallback();
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL("image/jpeg", JPEG_Q);
      resolve({ dataUrl, base64: dataUrl.split(",")[1], ext: "jpg" });
    };
    img.onerror = () => { URL.revokeObjectURL(url); fallback(); };
    img.src = url;
  });
}

function readDataUrl(file) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result || ""));
    r.onerror = () => no(r.error || new Error("read failed"));
    r.readAsDataURL(file);
  });
}

async function getGh(path) {
  return callGh(`contents/${path}?ref=${encodeURIComponent(ghCfg().branch)}`);
}

/* GitHub は応答を60秒使い回してよいと返してくる。続けて保存すると古い内容に
   重ねてしまうので、必ず取りに行く。 */
async function callGh(path) {
  const c = ghCfg();
  const r = await fetch(`https://api.github.com/repos/${c.repo}/${path}`, { headers: ghHeaders(c.token), cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw await ghFail(r);
  return r.json();
}

async function putGh(path, content, message, sha, is64) {
  const c = ghCfg();
  const body = { message, branch: c.branch, content: is64 ? content : b64(content) };
  if (sha) body.sha = sha;
  const r = await fetch(`https://api.github.com/repos/${c.repo}/contents/${path}`,
    { method: "PUT", headers: ghHeaders(c.token), body: JSON.stringify(body) });
  if (!r.ok) throw await ghFail(r);
  return r.json();
}

/* 401 は token が死んでいる。保持し続けると入れ直す導線が消えるので破棄する。
   403 は権限や回数制限なので token はそのまま残す。 */
async function ghFail(r) {
  const body = await r.text().catch(() => "");
  if (r.status === 401) {
    localStorage.removeItem(GHTOKEN);
    sessionStorage.removeItem(GHTOKEN);
    return new Error(tr("tokenInvalid"));
  }
  return Object.assign(new Error(`${r.status} ${r.statusText} ${body}`.trim()), { status: r.status });
}

function ghHeaders(token) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function raw(path) {
  const c = ghCfg();
  return `https://raw.githubusercontent.com/${c.repo}/${c.branch}/${path}?v=${Date.now()}`;
}

/* 写真・題名・地名を1枚の画像にして保存する（SNS投稿用） */
async function exportCard(id) {
  const p = S.spots.find((x) => x.id === id);
  if (!p) return;
  const src = photo(p);
  if (!src) return status(tr("noPreview"));
  status(tr("cardMaking"));
  try {
    const img = await loadImage(src);
    const W = 1200;
    const H = 630;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#0f2a3d";
    g.fillRect(0, 0, W, H);
    /* 写真は左 62% を覆う形で配置 */
    const bw = Math.round(W * 0.62);
    const scale = Math.max(bw / img.width, H / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    g.save();
    g.beginPath();
    g.rect(0, 0, bw, H);
    g.clip();
    g.drawImage(img, (bw - dw) / 2, (H - dh) / 2, dw, dh);
    g.restore();

    const x = bw + 44;
    const w = W - x - 44;
    g.fillStyle = "#cfe0ea";
    g.font = "600 22px 'BIZ UDPGothic', sans-serif";
    g.fillText(txt(p, "municipality"), x, 132);
    if (p.archive) g.fillText(`Archive ${p.archive}`, x, 100);
    g.fillStyle = "#ffffff";
    g.font = "700 40px 'BIZ UDPGothic', sans-serif";
    wrapText(g, txt(p, "title"), x, 200, w, 54, 5);
    g.fillStyle = "#9fc3d8";
    g.font = "400 22px 'BIZ UDPGothic', sans-serif";
    g.fillText(tr("siteTitle"), x, H - 48);

    const url = c.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(txt(p, "title")) || "noto"}-card.png`;
    a.click();
    toast(tr("cardDone"));
  } catch (e) {
    status(`${tr("cardFailed")} ${e.message || ""}`);
  }
}

function loadImage(src) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => no(new Error("image"));
    img.src = src;
  });
}

function wrapText(g, text, x, y, maxW, lineH, maxLines) {
  const chars = [...String(text || "")];
  let line = "";
  let n = 0;
  for (const ch of chars) {
    if (g.measureText(line + ch).width > maxW && line) {
      g.fillText(line, x, y + n * lineH);
      line = ch;
      if (++n >= maxLines - 1) break;
    } else {
      line += ch;
    }
  }
  if (line && n < maxLines) g.fillText(line, x, y + n * lineH);
}

function exportJson() {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(S.spots, null, 2)}\n`], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "spots.json";
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = async () => {
    try {
      const j = JSON.parse(String(r.result || "[]"));
      if (!Array.isArray(j)) return;
      S.spots = j.map(norm).filter(Boolean);
      saveLocal();
      if (ghReady()) await syncGh("Import Noto map posts");
      render();
    } catch (e) {
      status(`${tr("syncFailed")} ${e.message || ""}`);
    }
  };
  r.readAsText(file);
  E.importInput.value = "";
}

/* ======================== 11. 共通処理 ======================== */

function localSpots() {
  try {
    const j = JSON.parse(localStorage.getItem(LS) || "[]");
    return Array.isArray(j) ? j.map(norm).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveLocal() {
  try { localStorage.setItem(LS, JSON.stringify(S.spots)); } catch (e) { console.warn("local save failed", e); }
}

function norm(p) {
  if (!p) return null;
  /* 0,0 で保存された投稿は locationText から座標を取り戻す */
  let lat = Number(p.lat);
  let lng = Number(p.lng);
  if (!valid(lat, lng)) {
    const c = coords(p.locationText);
    if (!c) return null;
    lat = c.lat;
    lng = c.lng;
  }
  /* 保存済みの en/ko/zh は語中一致で壊れているものがあるので、ja から作り直す */
  const rawTitle = typeof p.title === "string" ? p.title : p.title?.ja || "Untitled";
  const rawBody = typeof p.description === "string" ? p.description : p.description?.ja || "";
  const title = titleObj(rawTitle, rawBody);
  const description = bodyObj(rawBody);
  let municipality = p.municipality;
  let group = p.group;
  /* 未分類のまま残っている投稿は、地名か座標から入れ直す */
  if (!municipality || municipality.ja === REGION.ja) {
    municipality = inferMunicipality([group, title.ja, description.ja, p.locationText].join("\n"), lat, lng);
    if (!group || group === REGION.ja) group = municipality.ja;
  }
  return {
    ...p,
    id: p.id || idNew(),
    title,
    description,
    municipality,
    group: group || municipality.ja,
    lat,
    lng,
    photos: Array.isArray(p.photos) ? p.photos.filter((x) => x?.src) : [],
    /* 本文から読み取るだけの項目。保存はしない（syncGh で外す）。 */
    artists: parseArtists(rawBody),
    topics: parseTopics(rawBody),
    archive: parseArchive(rawBody),
  };
}

/* ---- 本文のハッシュタグを読み解く ----
   作者は #InspiredByPaulKlee のように作家を、#ModernismNoto のように
   様式・主題を書いている。市区町村タグと美術館名は絞り込みに使わない。 */

const TAG_SKIP = /^(NotoNoOtoMuseum|CentralNotoPeninsula)$/i;

function hashtags(body) {
  return [...String(body || "").normalize("NFC").matchAll(/#([A-Za-z][A-Za-z0-9\u00C0-\u024F]*)/g)].map((m) => m[1]);
}

/* 同じ作家の書き方の違いをそろえる。そろえないと、絞り込みが2つに割れる */
const ARTIST_ALIAS = {
  HirayamaIkuo: "IkuoHirayama", LeonardFoujita: "TsuguharuFoujita", Millet: "JeanFrancoisMillet", Munch: "EdvardMunch",
  Picasso: "PabloPicasso", ReneMagritte: "RenéMagritte", Seurat: "GeorgesSeurat", VanGogh: "VincentVanGogh",
};

function artistName(tag) { return ARTIST_ALIAS[tag] || tag; }

function isPlaceTag(tag) {
  if (/(City|Town|Village)$/.test(tag)) return true;
  const low = tag.toLowerCase();
  return MUNICIPAL.some((m) => [m.en, ...m.aliases].some((a) => low === String(a).toLowerCase().replace(/\s+/g, "")));
}

function parseArtists(body) {
  return [...new Set(hashtags(body).filter((t) => /^InspiredBy./.test(t)).map((t) => artistName(t.slice(10))))];
}

function parseTopics(body) {
  return [...new Set(hashtags(body).filter((t) => !/^InspiredBy/.test(t) && !TAG_SKIP.test(t) && !isPlaceTag(t)))];
}

function parseArchive(body) {
  const m = String(body || "").match(/Archive\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

/* 人名タグを読みやすく割る: PaulKlee → Paul Klee */
function spaceCamel(s) {
  return String(s).replace(/([a-z0-9\u00DF-\u00FF])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
}

/* ---- 多言語 ----
   作者は本文に「日本語の行 → その英訳の行」の順で書いている（102件中92件）。
   機械置換ではなく、その英訳をそのまま使う。
   韓国語・中国語の訳は存在しないので日本語を出す。以前は語中一致で
   Ishikawa が I시카마치wa のように壊れていた。訳せないものは訳さない。 */

function isLatinLine(line) {
  const jp = (line.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length;
  const la = (line.match(/[A-Za-z]/g) || []).length;
  return la > 0 && jp === 0;
}

function isPlaceLine(line) {
  return /,\s*(Japan|Ishikawa|Toyama|Noto Peninsula)\b/i.test(line);
}

function isMetaLine(line) {
  return !line || line.startsWith("#") || /^Archive\s*\d+/i.test(line) || !!coords(line);
}

/* 本文から作者自身の英訳を取り出す */
function englishParts(body) {
  const lines = String(body || "").split(/\r?\n/).map((l) => l.trim());
  const kept = lines.filter((l) => l && !isMetaLine(l) && isLatinLine(l));
  const lead = [];
  for (const l of kept) {
    if (isPlaceLine(l)) break;
    lead.push(l);
    if (lead.length >= 3) break;
  }
  return { title: lead.join(" ").trim(), body: kept.join("\n").trim() };
}

function titleObj(s, body) {
  const m = String(s).trim().match(/^(.*?)【(.+?)】/);
  const ja = m ? m[1].trim() || String(s).trim() : String(s).trim();
  const inside = m ? m[2].replace(/[｜|]/g, " / ").trim() : "";
  const en = inside || englishParts(body).title || ja;
  return { ja, en, ko: ja, zh: ja };
}

function bodyObj(s) {
  const clean = String(s || "").trim();
  /* ハッシュタグのローマ字が多いので「英字が多いか」では判定できない。
     ローマ字だけの行が取れればそれが作者の英訳。 */
  const en = englishParts(clean).body || clean;
  return { ja: clean, en, ko: clean, zh: clean };
}

function tr(key, vars = {}) {
  let s = I[S.lang]?.[key] ?? I.ja[key] ?? key;
  Object.keys(vars).forEach((k) => { s = s.replaceAll(`{${k}}`, vars[k]); });
  return s;
}

/* 画面に出す本文。ハッシュタグ・Archive 番号・座標は別に表示しているので省く。
   保存してある文章そのものは変えない。 */
function readableBody(p) {
  return txt(p, "description")
    .split(/\r?\n/)
    .filter((l) => {
      const t = normalizeCoordText(l).trim();
      if (!t) return true;
      if (t.startsWith("#")) return false;
      if (/^Archive\s*\d+/i.test(t)) return false;
      if (coords(t) && t.replace(/[\d\s°'"NSEW.,+-]/gi, "") === "") return false;
      return true;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function txt(p, key) {
  const v = p[key];
  return typeof v === "string" ? v : v?.[S.lang] || v?.ja || v?.en || "";
}

/* 市区町村・タグ・検索語の3つで絞り、選ばれた順に並べる */
function filtered(id = S.group) {
  const show = showNow();
  if (show) return showRows(show); /* 企画展の中では、企画した人が決めた順 */
  let rows = S.spots.filter(isShown);
  if (id !== "all") rows = rows.filter((p) => gid(p.group || p.municipality?.ja) === id);
  if (S.tags.size) rows = rows.filter((p) => [...S.tags].every((t) => spotTags(p).includes(t)));
  const q = S.q.trim().toLowerCase();
  if (q) rows = rows.filter((p) => searchText(p).includes(q));
  return sortRows(rows);
}

function spotTags(p) {
  return [...(p.topics || []), ...(p.artists || []).map((a) => `@${a}`)];
}

function searchText(p) {
  return [
    p.title?.ja, p.title?.en, p.description?.ja, p.description?.en,
    p.municipality?.ja, p.municipality?.en, p.group, p.locationText,
    ...(p.topics || []), ...(p.artists || []).map(spaceCamel),
    p.archive ? `archive ${p.archive}` : "",
  ].join("\n").toLowerCase();
}

function sortRows(rows) {
  /* 新着順は、作品が加わった順。原風景を足すなど、あとから直しても先頭には来ない */
  const at = (s) => Date.parse(s?.createdAt || s?.updatedAt || "") || 0;
  const copy = [...rows];
  if (S.sort === "old") return copy.sort((a, b) => at(a) - at(b));
  if (S.sort === "archive") return copy.sort((a, b) => (a.archive ?? 1e9) - (b.archive ?? 1e9) || at(b) - at(a));
  if (S.sort === "title") return copy.sort((a, b) => txt(a, "title").localeCompare(txt(b, "title"), S.lang));
  return copy.sort((a, b) => at(b) - at(a));
}

function filtersActive() {
  return S.group !== "all" || S.tags.size > 0 || !!S.q.trim();
}

function clearFilters() {
  S.group = "all";
  S.tags.clear();
  S.q = "";
  E.searchInput.value = "";
  S.fitKey = "";
  render();
  syncUrl();
}

function photo(p) { return p.photos?.[0]?.src || ""; }

/* 0,0 は「未入力」の結果であって能登の座標ではない。地図に出さない。 */
function valid(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    && !(lat === 0 && lng === 0);
}

function idNew(kind = "spot") { return `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
function gid(s) { return String(s || "all").toLowerCase().replace(/\s+/g, "-"); }
function ext(file) {
  const m = file.name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : file.type.includes("png") ? "png" : "jpg";
}
function slug(s) {
  return String(s || "photo").toLowerCase().replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 42) || "photo";
}
function short(s, n) { s = String(s || ""); return s.length > n ? `${s.slice(0, n - 1)}…` : s; }
function esc(s) {
  return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}
function attr(s) { return esc(s); }
function rx(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.slice(i, i + 0x8000));
  return btoa(bin);
}

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
    return value;
  } catch {
    return null;
  }
}

/* 下から出す編集パネルがヘッダーを覆わないよう、実測した高さを CSS に渡す */
function trackHeaderHeight() {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const set = () => document.documentElement.style.setProperty("--header-h", `${Math.ceil(bar.getBoundingClientRect().height)}px`);
  set();
  if (window.ResizeObserver) new ResizeObserver(set).observe(bar);
  window.addEventListener("resize", set);
}

/* 縦に積む画面幅か */
function narrow() { return window.matchMedia("(max-width: 860px)").matches; }

function reducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function applyTheme(value) {
  const v = ["light", "dark", "system"].includes(value) ? value : "system";
  if (v === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", v);
  E.themeGroup?.querySelectorAll("[data-theme-value]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.themeValue === v)));
}

function applyTextSize(value) {
  const v = value === "large" ? "large" : "normal";
  document.documentElement.setAttribute("data-text", v);
  E.textSizeGroup?.querySelectorAll("[data-size-value]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.sizeValue === v)));
}

/* ---- モーダル・通知 ---- */

let lastFocus = null;

function openModal(el, focusTarget) {
  lastFocus = document.activeElement;
  el.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  (focusTarget || el.querySelector("input, button"))?.focus();
  /* 必ずブロックで書く。式のまま書くと Tab 以外のキーで false が返り、
     onkeydown に直接代入したハンドラの戻り値 false は入力の取り消しになる。
     つまり文字が1つも打てなくなる。 */
  el.onkeydown = (ev) => { if (ev.key === "Tab") trapFocus(ev, el); };
}

function closeModal(el) {
  el.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  el.onkeydown = null;
  lastFocus?.focus();
}

function trapFocus(ev, el) {
  const nodes = [...el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea')]
    .filter((n) => n.offsetParent !== null);
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
}

function openLightbox(src, caption, index = 0) {
  lastFocus = document.activeElement;
  S.lightRows = filtered();
  S.lightAt = S.lightRows.findIndex((x) => x.id === S.selected);
  S.lightShot = index;
  S.lightReal = S.world === "reality";
  E.lightbox.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  paintLightbox(src, caption);
  E.lightboxClose.focus();
}

function paintLightbox(src, caption) {
  E.lightboxImage.src = src;
  E.lightboxImage.alt = caption || "";
  E.lightboxCaption.textContent = caption || "";
  const rows = S.lightRows || [];
  E.lightboxPrev.disabled = !(S.lightAt > 0);
  E.lightboxNext.disabled = !(S.lightAt >= 0 && S.lightAt < rows.length - 1);
  E.lightboxPos.textContent = rows.length ? `${S.lightAt + 1} / ${rows.length}` : "";
  E.lightboxSwap.hidden = !!S.curating || !lightScene();
  E.lightboxSwapText.textContent = tr(S.lightReal ? "seeArt" : "seeReality");
  paintLightPick();
  icons();
}

/* 企画展をつくっている間は、大きく見ながら加えられる */
function paintLightPick() {
  E.lightboxPick.hidden = !S.curating;
  if (!S.curating) return;
  const n = S.curating.works.indexOf(S.selected) + 1;
  E.lightboxPick.setAttribute("aria-pressed", String(n > 0));
  E.lightboxPick.innerHTML = `<i data-lucide="${n ? "check" : "plus"}" aria-hidden="true"></i><span>${esc(n ? tr("addedWork", { n }) : tr("addWork"))}</span>`;
}

/* 拡大したまま、作品と原風景を入れ替えて見比べる */
function lightScene() {
  const p = S.spots.find((x) => x.id === S.selected);
  const rows = p ? scenesOf(p) : [];
  return rows[S.scene] || rows[0] || null;
}

function swapLightbox() {
  const p = S.spots.find((x) => x.id === S.selected);
  const scene = lightScene();
  if (!p || !scene) return;
  S.lightReal = !S.lightReal;
  if (S.lightReal) track("open_world", { world: "reality", spot_id: p.id });
  const title = txt(p, "title");
  paintLightbox(S.lightReal ? scene.src : photo(p), S.lightReal ? `${title}（${tr("worldReality")}）` : title);
}

/* 拡大したまま隣の作品へ送る */
function stepLightbox(dir) {
  const rows = S.lightRows || [];
  const at = S.lightAt + dir;
  if (at < 0 || at >= rows.length) return;
  S.lightAt = at;
  const p = rows[at];
  setSelected(p.id);
  S.lightShot = 0;
  S.lightReal = false;
  list();
  renderDetail();
  syncUrl();
  paintLightbox(photo(p), txt(p, "title"));
}

function closeLightbox() {
  E.lightbox.setAttribute("aria-hidden", "true");
  E.lightboxImage.src = "";
  document.body.classList.remove("modal-open");
  /* 送っている間に一覧や詳細が描き直されていたら、いまの作品のところへ戻す */
  const back = lastFocus?.isConnected ? lastFocus
    : E.detailPanel.querySelector(".thumb") || E.spotList.querySelector('[aria-current="true"]');
  back?.focus();
}

/* 消した直後だけ、戻せるようにしておく */
function offerUndo(spot) {
  S.undo = spot;
  toast(tr("deleted"), true);
  clearTimeout(offerUndo.timer);
  offerUndo.timer = setTimeout(() => { S.undo = null; E.undoButton.hidden = true; }, 12000);
}

async function undoDelete() {
  const spot = S.undo;
  if (!spot) return;
  S.undo = null;
  E.undoButton.hidden = true;
  const before = S.spots;
  S.spots = [spot, ...S.spots];
  status(tr("saving"));
  try {
    await syncGh("Restore Noto map post");
    render();
    toast(tr("restored"));
  } catch (e) {
    S.spots = before;
    saveLocal();
    render();
    status(`${tr("syncFailed")} ${e.message || ""}`);
  }
}

function status(message) {
  E.mapStatus.textContent = message;
  E.mapStatus.classList.add("is-on");
  /* スマホでは地図が編集画面の下に隠れるので、開いている画面の中にも出す */
  document.querySelectorAll(".form-status").forEach((n) => { n.textContent = message; });
  clearTimeout(status.timer);
  status.timer = setTimeout(() => E.mapStatus.classList.remove("is-on"), 4000);
}

function clearFormStatus() {
  document.querySelectorAll(".form-status").forEach((n) => { n.textContent = ""; });
}

function toast(message, withUndo = false) {
  E.toastText.textContent = message;
  E.undoButton.hidden = !withUndo;
  E.toast.classList.add("is-on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    E.toast.classList.remove("is-on");
    E.undoButton.hidden = true;
  }, withUndo ? 12000 : 4200);
}

/* ====================== 12. アクセス解析 ======================
   Google アナリティクス(GA4)。GA_ID が空なら何もしない。
   ・利用者が「協力しない」を選べる。ブラウザの「トラッキング拒否」も尊重する。
   ・編集者として使った端末は測らない（運営の操作で数字が膨らまないように）。
   ・広告用のデータ連携は切ってある。名前・連絡先・投稿内容は送らない。
   ・作品の閲覧は spot_view イベントで数える（SPA なのでページ遷移では数えられない）。 */

let gaLoaded = false;

const gaEnabled = () => /^G-[A-Z0-9]{6,}$/.test(GA_ID);
const gaBlocked = () => navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
const gaWanted = () => gaEnabled() && !gaBlocked() && store(ANALYTICS) !== "off";

function initAnalytics() {
  E.analyticsSection.hidden = !gaEnabled();
  paintAnalytics();
  loadAnalytics();
}

function loadAnalytics() {
  if (gaLoaded || !gaWanted()) return;
  gaLoaded = true;
  window[`ga-disable-${GA_ID}`] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  /* 開いたときの URL を渡す。QR やリンクに付けた utm_source は、このあと画面の操作で URL から消える */
  window.gtag("config", GA_ID, {
    page_location: location.href, allow_google_signals: false, allow_ad_personalization_signals: false,
  });
  const el = document.createElement("script");
  el.async = true;
  el.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.append(el);
}

function setAnalytics(on) {
  if (!gaEnabled()) return;
  store(ANALYTICS, on ? "on" : "off");
  if (on) {
    loadAnalytics();
    window[`ga-disable-${GA_ID}`] = !gaWanted();
  } else {
    window[`ga-disable-${GA_ID}`] = true;
    /* すでに置かれた計測用の Cookie も消す */
    document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => n.startsWith("_ga"))
      .forEach((n) => { document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`; });
  }
  paintAnalytics();
}

function paintAnalytics() {
  if (!E.analyticsGroup) return;
  const on = gaWanted();
  E.analyticsGroup.querySelectorAll("[data-analytics-value]").forEach((b) =>
    b.setAttribute("aria-pressed", String((b.dataset.analyticsValue === "on") === on)));
  E.analyticsState.hidden = !gaBlocked();
  E.analyticsState.textContent = gaBlocked() ? tr("analyticsDnt") : "";
}

function track(name, params) {
  if (!gaLoaded || window[`ga-disable-${GA_ID}`]) return;
  try { window.gtag("event", name, params || {}); } catch { /* 計測の失敗で画面を止めない */ }
}

/* ======================== 13. 企画展 ========================
   収蔵作品から数点を選び、順番を決め、趣旨を添えて公開する。
   data/exhibitions.json に { id, title, curator, statement, works, draft } を並べる。
   works は作品の id を鑑賞する順に持つだけなので、作品のデータには触れない。
   展覧会名と趣旨の書き方は作品と同じ（「日本語【English】」と、英字だけの行）。 */

const SHOW_FEW = 3; /* 欄に最初から出す数 */

function normShow(x) {
  if (!x?.id || !Array.isArray(x.works)) return null;
  return { ...x, name: titleObj(x.title || "", ""), about: bodyObj(x.statement) };
}

async function loadShows() {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${SHOWS}?v=${Date.now()}`, { cache: "no-store" });
    if (!r.ok && r.status !== 404) return; /* 404 は、まだ1つも作っていないとき */
    setShows(r.ok ? await r.json() : []);
  } catch (e) {
    console.warn("exhibitions", e);
  }
}

function setShows(rows) {
  if (!Array.isArray(rows)) return;
  S.shows = rows.map(normShow).filter(Boolean)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  store(LS_SHOWS, JSON.stringify(rows));
}

function localShows() {
  try {
    const j = JSON.parse(store(LS_SHOWS) || "[]");
    return Array.isArray(j) ? j.map(normShow).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/* 下書きと、見せられる作品が1点もないものは、編集者にだけ見せる */
function canSee(x) {
  return S.role === "editor" || (!x.draft && showRows(x).length > 0);
}

function showNow() {
  const x = S.show ? S.shows.find((s) => s.id === S.show) : null;
  return x && canSee(x) ? x : null;
}

function showRows(x) {
  if (!x) return [];
  return x.works.map((id) => S.spots.find((p) => p.id === id))
    .filter((p) => p && isShown(p));
}

/* 企画展の欄。1つ開いているときは、美術館の紹介や検索と入れ替えて、その展覧会の入口にする */
function shows() {
  const now = showNow();
  const rows = S.shows.filter(canSee);
  document.body.classList.toggle("in-show", !!now);
  E.showOpen.hidden = !now;
  E.showBlock.hidden = !!now || !!S.curating || (!rows.length && S.role !== "editor");
  if (now) return paintShow(now);
  E.showOpen.innerHTML = "";
  E.showList.innerHTML = (S.showAll ? rows : rows.slice(0, SHOW_FEW)).map((x) => {
    const works = showRows(x);
    const cover = works.map(photo).filter(Boolean).slice(0, 4);
    return `<button type="button" class="show-card" data-show="${attr(x.id)}">
      <span class="show-cover" aria-hidden="true">${cover.map((src) => `<img src="${attr(src)}" alt="" loading="lazy" onerror="this.remove()">`).join("")}</span>
      <span class="show-text">
        <span class="show-name">${esc(txt(x, "name"))}${x.draft ? `<span class="badge badge-draft">${esc(tr("draft"))}</span>` : ""}</span>
        <span class="show-meta">${esc([x.curator && tr("showBy", { name: x.curator }), tr("showSize", { count: works.length })].filter(Boolean).join("・"))}</span>
      </span></button>`;
  }).join("");
  E.allShowsButton.hidden = rows.length <= SHOW_FEW;
  E.allShowsButton.textContent = tr(S.showAll ? "fewerShows" : "allShows", { count: rows.length });
}

function paintShow(x) {
  const button = (act, icon, label, kind = "ghost") => `<button type="button" class="button button-${kind}" data-show-act="${act}">
      <i data-lucide="${icon}" aria-hidden="true"></i><span>${esc(tr(label))}</span></button>`;
  E.showOpen.innerHTML = `
    <button type="button" class="link-button show-back" data-show-act="leave">
      <i data-lucide="arrow-left" aria-hidden="true"></i><span>${esc(tr("showBack"))}</span></button>
    <p class="eyebrow">${esc(tr("shows"))}</p>
    <h2 class="show-title" tabindex="-1">${esc(txt(x, "name"))}${x.draft ? `<span class="badge badge-draft">${esc(tr("draft"))}</span>` : ""}</h2>
    ${x.curator ? `<p class="show-meta">${esc(tr("showBy", { name: x.curator }))}</p>` : ""}
    ${txt(x, "about") ? `<p class="show-about">${esc(txt(x, "about"))}</p>` : ""}
    <div class="row">
      ${showRows(x).length ? button("first", "play", "showStart", "primary") : ""}
      ${button("share", "share-2", "share")}
      ${S.role === "editor" ? button("edit", "pencil", "editShow") : ""}
    </div>`;
}

function openShow(id, focus = true) {
  const x = S.shows.find((s) => s.id === id);
  if (!x || !canSee(x)) return;
  S.show = id;
  S.fitKey = "";
  setSelected("");
  track("open_exhibition", { exhibition: id, exhibition_name: x.title });
  render();
  syncUrl();
  if (!focus) return;
  E.sidePanel.scrollTop = 0;
  E.showOpen.querySelector(".show-title").focus({ preventScroll: true });
  if (narrow()) showAt(E.showOpen, "start");
}

function leaveShow() {
  const id = S.show;
  S.show = "";
  S.fitKey = "";
  setSelected("");
  render();
  syncUrl();
  const card = E.showList.querySelector(`[data-show="${CSS.escape(id)}"]`);
  (card || E.allShowsButton).focus();
}

function bindShows() {
  E.showList.onclick = (ev) => {
    const b = ev.target.closest("[data-show]");
    if (b) openShow(b.dataset.show);
  };
  E.allShowsButton.onclick = () => { S.showAll = !S.showAll; shows(); };
  E.showOpen.onclick = (ev) => {
    const act = ev.target.closest("[data-show-act]")?.dataset.showAct;
    if (act === "leave") leaveShow();
    if (act === "first") { S.fromList = true; selectSpot(showRows(showNow())[0].id, true); }
    if (act === "share") share("", S.show);
    if (act === "edit") startShow(S.show);
  };
  E.newShowButton.onclick = () => startShow("");
  E.closeShowButton.onclick = closeShowPanel;
  E.showForm.onsubmit = saveShow;
  E.showForm.oninput = () => { clearFormStatus(); keepShowDraft(); };
  E.deleteShowButton.onclick = removeShow;
  E.pickWorksButton.onclick = startPicking;
  E.pickDoneButton.onclick = endPicking;
  E.pickedList.onclick = pickedClick;
}

/* ---- 企画展をつくる ----
   作品は、いつもの作品一覧から「加える」で選ぶ。検索や絞り込みがそのまま使える。
   狭い画面では一覧がこの画面の下に隠れるので、選んでいる間は下の帯だけを残す。 */

function startShow(id) {
  if (S.role !== "editor") return;
  if (document.body.classList.contains("editor-open")) closeEditor();
  const x = S.shows.find((s) => s.id === id);
  const kept = showDraft(x);
  const from = kept || x || { draft: true }; /* 新しい企画展は、まず下書きから */
  S.curating = { id: x?.id || "", works: (from.works || []).filter((w) => S.spots.some((p) => p.id === w)) };
  S.show = "";
  S.fitKey = "";
  setSelected("");
  E.showName.value = from.title || "";
  E.showCurator.value = from.curator || "";
  E.showStatement.value = from.statement || "";
  E.showDraft.checked = !!from.draft;
  E.deleteShowButton.hidden = !x;
  clearFormStatus();
  document.body.classList.add("curating");
  render();
  syncUrl();
  if (kept) status(tr("draftRestored"));
  E.showName.focus();
}

function closeShowPanel() {
  S.curating = null;
  setSelected("");
  document.body.classList.remove("curating", "picking-works");
  render();
  syncUrl();
  E.newShowButton.focus();
}

/* 書きかけを端末に残す。ほかの端末で直された企画展には、古い書きかけを戻さない */
function keepShowDraft() {
  if (!S.curating) return;
  const { id, works } = S.curating;
  const body = { ...showForm(), works };
  const empty = !id && !works.length && !body.title && !body.curator && !body.statement;
  store(SHOWDRAFT, empty ? "" : JSON.stringify({ ...body, id, at: S.shows.find((s) => s.id === id)?.updatedAt || "" }));
}

function showDraft(x) {
  try {
    const d = JSON.parse(store(SHOWDRAFT) || "null");
    return d && d.id === (x?.id || "") && d.at === (x?.updatedAt || "") ? d : null;
  } catch {
    return null;
  }
}

function showForm() {
  return {
    title: E.showName.value.trim(), curator: E.showCurator.value.trim(),
    statement: E.showStatement.value.trim(), draft: E.showDraft.checked,
  };
}

function pickButton(p) {
  const n = S.curating.works.indexOf(p.id) + 1;
  return `<div class="card-tools"><button type="button" class="button button-${n ? "primary" : "quiet"}" data-action="pick"
    data-id="${attr(p.id)}" aria-pressed="${n > 0}"><i data-lucide="${n ? "check" : "plus"}" aria-hidden="true"></i>
    <span>${esc(n ? tr("addedWork", { n }) : tr("addWork"))}</span></button></div>`;
}

function togglePick(id) {
  const w = S.curating.works;
  w.includes(id) ? w.splice(w.indexOf(id), 1) : w.push(id);
  worksChanged();
}

/* つくっている間は、詳細の欄を開く代わりに絵だけを大きく見せる。一覧の見ていた場所を失わない */
function previewWork(id) {
  const p = S.spots.find((x) => x.id === id);
  if (!p || !photo(p)) return;
  setSelected(id);
  openLightbox(photo(p), txt(p, "title"));
}

/* 選んだ作品か順番が変わった。一覧は作り直さず、ボタンの番号だけを書き換える */
function worksChanged() {
  keepShowDraft();
  clearFormStatus();
  renderPicked();
  E.spotList.querySelectorAll('[data-action="pick"]').forEach((b) => {
    b.parentElement.outerHTML = pickButton({ id: b.dataset.id });
  });
  markers();
  icons();
}

function renderPicked() {
  const rows = showRows(S.curating);
  E.showPanelTitle.textContent = tr(S.curating.id ? "editShow" : "newShow");
  E.showPicked.textContent = tr("showSize", { count: rows.length });
  E.pickBarCount.textContent = tr("picked", { count: rows.length });
  E.pickedList.innerHTML = rows.map((p, i) => {
    const title = txt(p, "title");
    const button = (act, icon, label, off) => `<button type="button" class="icon-button" data-picked="${act}" data-id="${attr(p.id)}"
      aria-label="${attr(tr(label, { title }))}" ${off ? "disabled" : ""}><i data-lucide="${icon}" aria-hidden="true"></i></button>`;
    return `<li class="picked">
      <span class="order" aria-hidden="true">${i + 1}</span>
      <span class="near-thumb">${photo(p) ? `<img src="${attr(photo(p))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
      <span class="picked-name">${esc(title)}</span>
      <span class="picked-tools">${button("up", "arrow-up", "moveUp", i === 0)}${
        button("down", "arrow-down", "moveDown", i === rows.length - 1)}${button("off", "x", "removeWork")}</span>
    </li>`;
  }).join("") || `<li class="empty">${esc(tr("noWorksYet"))}</li>`;
}

function pickedClick(ev) {
  const b = ev.target.closest("[data-picked]");
  if (!b) return;
  const { picked, id } = b.dataset;
  const w = S.curating.works;
  const at = w.indexOf(id);
  w.splice(at, 1);
  if (picked !== "off") w.splice(at + (picked === "up" ? -1 : 1), 0, id);
  worksChanged();
  /* 動かした作品のボタンにフォーカスを残し、続けて動かせるようにする */
  const mine = [...E.pickedList.querySelectorAll(`[data-id="${CSS.escape(picked === "off" ? w[at] || w[at - 1] || "" : id)}"]`)];
  (mine.find((n) => n.dataset.picked === picked && !n.disabled) || mine.find((n) => !n.disabled) || E.showName).focus();
}

function startPicking() {
  document.body.classList.add("picking-works");
  showAt(E.findBlock, "start");
  E.findBlock.focus({ preventScroll: true }); /* 検索欄に入れると、キーボードが出て一覧が隠れる */
}

function endPicking() {
  document.body.classList.remove("picking-works");
  E.pickWorksButton.focus();
}

async function saveShow(ev) {
  ev.preventDefault();
  if (!ghReady()) return requestSync();
  const { draft, ...body } = showForm();
  const works = showRows(S.curating).map((p) => p.id);
  if (!body.title || !works.length) return status(tr("showInvalid"));
  const old = S.shows.find((s) => s.id === S.curating.id);
  const now = new Date().toISOString();
  const row = { id: old?.id || idNew("show"), ...body, works, ...(draft && { draft }), createdAt: old?.createdAt || now, updatedAt: now };
  const done = await putShows(
    (rows) => (rows.some((x) => x.id === row.id) ? rows.map((x) => (x.id === row.id ? row : x)) : [row, ...rows]),
    old ? "Edit Noto map exhibition" : "Add Noto map exhibition",
  );
  if (!done) return;
  openShow(row.id);
  toast(tr(draft ? "showSaved" : "showPublished"));
}

async function removeShow() {
  const x = S.shows.find((s) => s.id === S.curating?.id);
  if (!x) return;
  if (!ghReady()) return requestSync();
  if (!window.confirm(tr("showDeleteConfirm", { title: txt(x, "name") }))) return;
  if (await putShows((rows) => rows.filter((r) => r.id !== x.id), "Delete Noto map exhibition")) toast(tr("showDeleted"));
}

/* 最新の一覧を読み、1つの企画展だけを入れ替えて書く。
   ほかの人が同じころに別の企画展を保存しても、互いに消し合わない。 */
async function putShows(change, message) {
  E.saveShowButton.disabled = E.deleteShowButton.disabled = true;
  status(tr("saving"));
  try {
    await retryConflict(async () => {
      const cur = await readRows(SHOWS);
      const rows = change(cur?.rows || []);
      await putGh(SHOWS, b64(`${JSON.stringify(rows, null, 2)}\n`), message, cur?.sha || null, true);
      setShows(rows);
    });
    store(SHOWDRAFT, "");
    closeShowPanel();
    return true;
  } catch (e) {
    status(`${tr("syncFailed")} ${e.message || ""}`);
    if (!ghReady()) reconnect(e);
    return false;
  } finally {
    E.saveShowButton.disabled = E.deleteShowButton.disabled = false;
  }
}

/* ==================== 14. 作品データの点検 ====================
   座標・市区町村・説明文・番号の食い違いを探す。見つけたものを勝手には直さない。
   直してよいと人が判断したものだけ、ボタンで直す。 */

async function openCheck() {
  E.checkList.innerHTML = "";
  E.checkMissing.textContent = "";
  E.checkSummary.textContent = tr("checkComparing");
  openModal(E.checkModal, E.checkClose);
  await loadAreas();
  S.twins = [];
  paintCheck(true);
  S.twins = await findTwins(S.spots);
  paintCheck();
}

/* 1点ずつ確かめる。問題がなければ null */
function checkSpot(p) {
  const text = [p.title?.ja, p.description?.ja, p.locationText].join("\n");
  const near = areasNear(p.lat, p.lng)?.[0];
  const name = (m) => m[S.lang] || m.ja;
  if (near && near.km > COAST_KM) {
    return { p, edit: true, say: tr("checkFar", { near: name(near.m), km: near.km.toFixed(1) }) };
  }
  if (near) {
    const to = inferMunicipality(text, p.lat, p.lng);
    const named = MUNICIPAL.filter((m) => [m.ja, m.en].some((n) => hasTerm(text.toLowerCase(), n.toLowerCase())));
    if (named.length && !named.some((m) => m.ja === to.ja)) {
      return { p, edit: true, say: tr("checkText", { named: named.map(name).join("・"), to: name(to) }) };
    }
    const from = [p.municipality?.ja, p.group].find((x) => x && x !== to.ja);
    const known = [...MUNICIPAL, REGION].find((m) => m.ja === from);
    if (known) return { p, to, say: tr("checkArea", { to: name(to), from: name(known) }) };
    if (from) return { p, to, say: tr("checkGroup", { from }) };
  }
  if (!p.archive) return { p, edit: true, say: tr("checkNoNumber") };
  return null;
}

function paintCheck(comparing = false) {
  const found = [...S.spots].sort((a, b) => (b.archive || 0) - (a.archive || 0)).map(checkSpot).filter(Boolean);
  const count = found.length + S.twins.length;
  E.checkSummary.textContent = [
    count || !comparing ? tr(count ? "checkFound" : "checkClear", { count }) : "", comparing ? tr("checkComparing") : "",
  ].filter(Boolean).join(" ");
  const button = (act, p, icon, label) => `<button type="button" class="button button-ghost" data-check="${act}" data-id="${attr(p.id)}">
    <i data-lucide="${icon}" aria-hidden="true"></i><span>${esc(label)}</span></button>`;
  const row = (p, say, buttons) => `<li class="check-item">
    <span class="near-thumb">${photo(p) ? `<img src="${attr(photo(p))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
    <span class="near-text"><span class="near-title">${p.archive ? `No.${p.archive} ` : ""}${esc(txt(p, "title"))}</span>
    <span>${esc(say)}</span></span>
    <span class="row">${buttons}</span></li>`;
  E.checkList.innerHTML = [
    ...found.map(({ p, say, to, edit }) => row(p, say, [
      to ? button("fix", p, "check", tr("checkFix", { to: to[S.lang] || to.ja })) : "",
      button("open", p, "map-pin", tr("checkOpen")),
      edit ? button("edit", p, "pencil", tr("editShort")) : "",
    ].join(""))),
    ...S.twins.map((same) => row(same[0], tr("checkTwin", { count: same.length }),
      same.map((p) => button("open", p, "map-pin", `${tr("checkOpen")}（${showDate(p.createdAt)}）`)).join(""))),
  ].join("");
  const gaps = missingNumbers();
  E.checkMissing.textContent = gaps ? tr("checkMissing", { list: gaps }) : "";
  icons();
}

/* 1 から最後の番号までで、作品のない番号。続いているところは「23〜29」とまとめる */
function missingNumbers() {
  const have = new Set(S.spots.map((p) => p.archive));
  const last = Math.max(0, ...[...have].filter(Boolean));
  const gaps = [];
  for (let n = 1; n <= last; n++) {
    if (have.has(n)) continue;
    const run = gaps.at(-1);
    if (run && run[1] === n - 1) run[1] = n;
    else gaps.push([n, n]);
  }
  return gaps.map(([a, b]) => (a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(", ");
}

/* 同じ番号の作品どうしで、同じ絵を2回載せていないかを見比べる。
   1点を2人の作家の見かたで描いた組もあるので、番号が同じだけでは数えない。 */
async function findTwins(rows) {
  const byNo = new Map();
  rows.filter((p) => p.archive && photo(p)).forEach((p) => byNo.set(p.archive, [...(byNo.get(p.archive) || []), p]));
  const out = await Promise.all([...byNo.values()].filter((same) => same.length > 1).map(async (same) => {
    const looks = await Promise.all(same.map((p) => tinyLook(photo(p)).catch(() => null)));
    const twin = same.filter((p, i) => looks[i] && looks.some((b, j) => j !== i && b
      && b.reduce((sum, v, k) => sum + Math.abs(v - looks[i][k]), 0) / b.length < 6));
    return twin.length > 1 ? twin : null;
  }));
  return out.filter(Boolean);
}

/* 絵を 16×16 の濃淡にする。保存し直して画質が変わっていても、同じ絵なら近い値になる */
async function tinyLook(src) {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, 16, 16);
  const { data } = g.getImageData(0, 0, 16, 16);
  return Array.from({ length: 256 }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11);
}

function checkClick(ev) {
  const b = ev.target.closest("[data-check]");
  if (!b) return;
  const { check, id } = b.dataset;
  if (check === "fix") return fixPlace(id);
  closeModal(E.checkModal);
  check === "edit" ? editSpot(id) : selectSpot(id, true);
}

/* 分類だけを直す。作品を直したわけではないので、更新日は変えない */
async function fixPlace(id) {
  if (!ghReady()) { closeModal(E.checkModal); return requestSync(); }
  const p = S.spots.find((x) => x.id === id);
  const to = p && checkSpot(p)?.to;
  if (!to) return;
  const before = S.spots;
  E.checkList.querySelectorAll("button").forEach((n) => { n.disabled = true; });
  E.checkSummary.textContent = tr("saving");
  let say;
  try {
    S.spots = S.spots.map((x) => (x === p ? { ...p, municipality: namesOf(to), group: to.ja } : x));
    await syncGh("Correct Noto map municipality");
    say = tr("checkFixed", { to: to[S.lang] || to.ja });
  } catch (e) {
    S.spots = before;
    saveLocal();
    say = `${tr("syncFailed")} ${e.message || ""}`;
  }
  render();
  paintCheck();
  E.checkSummary.textContent = `${say} ${E.checkSummary.textContent}`;
  E.checkClose.focus();
}
