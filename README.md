# eumenes_background_theme

コーディングエージェントが TypeScript と three.js で3D映像を作れるリポジトリです。作品ごとにモデルやアニメーション、カメラ、光を直接書き、消音した Chromium で撮影して MP4 にします。サーバーや制作画面の操作は不要です。

```sh
bun run film guide film-start
bun run film contact examples/film/orrery/main.ts --at 0,1.2,2.1,3,4.8 --last
bun run film render works/autumn-train/main.ts
```

[制作と出力](docs/film.md) · [最小の見本](examples/film/cup/main.ts) · [動く天体模型](examples/film/orrery/) · [15秒の列車の短編](works/autumn-train/) · [作業別の手引き](.agents/skills/)

## 配布している背景と部品

[Eumenes](https://github.com/ugnoguchigxp/eumenes) の会話背景のテーマ5つと、それを組み立てる three.js 向けの部品です。パッケージ名は `@eumenes/backdrops` です。会話、感情、声、設定、人物のモデルは何も知りません。

- 6つのテーマが何をどう描くか：[背景テーマの見え方](docs/themes.md)
- 部品の使い方：[背景テーマの部品](docs/avatar-parts.md)
- 形を作る計算だけを使う：[形を作るアルゴリズム](docs/algorithms.md)
- マグや机を、値を変えて作る：[物を作る関数](docs/things.md)
- 火の玉・雷・氷などの魔法を出す：[魔法を出す関数](docs/spells.md)
- 作品（JSON）を人と小道具に演じさせる：[作品を演じる仕組み](docs/play.md)
- 窓や扉、間取り、様式を選んで部屋を作る：[値から作る部屋](docs/rooms.md)
- 飛行機の客室（3クラス）、電車の客室（席の置き方や吊り革を選べる）、貨車を作る：[値から作る乗り物の室内](docs/cabins.md)
- 家並み、遠くの景色、木、街灯、段差、川と橋、池を選んで、屋外の広場と水辺を作る：[値から作る屋外の広場と水辺](docs/grounds.md)
- 品種、年齢、毛色、馬具を選んで、歩いて動く馬を作る：[値から作る馬](docs/horses.md)
- 登場人物に声を割り当て、台詞の音声を作る：[配役と台詞の声](docs/voices.md)
- 散歩の景色から舞台を切り出す：[場所と舞台](docs/places.md)
- 日本と西洋の駅を、年代と屋根と階段の値から作る：[値から作る駅](docs/stations.md)
- [シアターの制作画面](studio/README.md)で作品を作り、試写し、HTML に書き出す。初回の準備後は、リポジトリの根で `bun run dev` を実行し、[localhost:4413](http://localhost:4413/) を開く。
- 設計と記録、これからの計画：[設計書の一覧](spec/README.md)
- 作業の決まり：[AGENTS.md](AGENTS.md)

2026-12-24に Eumenes の `packages/backdrops` から分けました。それより前の経緯は Eumenes の git にあります。

## 5つのテーマ

どれも実際の描画です（人物とメニューは含みません）。時刻・季節・天候・場所によって見え方は変わります。

### 宇宙旅行

| 彗星と岩の惑星 | 氷の惑星 | 次の星系へのジャンプ |
| :-: | :-: | :-: |
| ![宇宙旅行：彗星と岩の惑星](docs/images/space-comet.webp) | ![宇宙旅行：氷の惑星](docs/images/space-ice-world.webp) | ![宇宙旅行：次の星系へのジャンプ](docs/images/space-jump.webp) |

### 車窓

| 夕方の都市部 | 紅葉の山 | 夕方の海 |
| :-: | :-: | :-: |
| ![車窓：夕方の都市部](docs/images/train-city.webp) | ![車窓：紅葉の山](docs/images/train-mountains.webp) | ![車窓：夕方の海](docs/images/train-sea.webp) |

### 海中探索

| イルカの群れ | サンゴ礁 | 沈んだ古代都市 |
| :-: | :-: | :-: |
| ![海中探索：イルカの群れ](docs/images/submarine-dolphins.webp) | ![海中探索：サンゴ礁](docs/images/submarine-reef.webp) | ![海中探索：沈んだ古代都市](docs/images/submarine-ancient-city.webp) |

### モンサンミッシェル

橋から門、大通り、大階段、修道院の中、庭、城壁を通って戻る、約 2 km の1周です。形は、フランスの国土地理院（IGN）の LiDAR HD と BD TOPO（Licence Ouverte 2.0）から作りました（[出典](THIRD-PARTY-LICENSES.txt)）。

| 橋から | 大通り | 城壁 |
| :-: | :-: | :-: |
| ![モンサンミッシェル：橋から](docs/images/mont-bridge.webp) | ![モンサンミッシェル：大通り](docs/images/mont-street.webp) | ![モンサンミッシェル：城壁](docs/images/mont-ramparts.webp) |
| **教会** | **回廊** | **騎士の間** |
| ![モンサンミッシェル：教会](docs/images/mont-church.webp) | ![モンサンミッシェル：回廊](docs/images/mont-cloister.webp) | ![モンサンミッシェル：騎士の間](docs/images/mont-knights.webp) |
| **満潮** | **日の入り** | **夜** |
| ![モンサンミッシェル：満潮](docs/images/mont-tide.webp) | ![モンサンミッシェル：日の入り](docs/images/mont-sunset.webp) | ![モンサンミッシェル：夜](docs/images/mont-night.webp) |

### 散歩

| 自然（春） | 自然（雪） | サイバーパンク |
| :-: | :-: | :-: |
| ![散歩：自然（春）](docs/images/walk-nature.webp) | ![散歩：自然（雪）](docs/images/walk-nature-snow.webp) | ![散歩：サイバーパンク](docs/images/walk-cyberpunk.webp) |
| **スチームパンク** | **宇宙ステーション** | **整備ドック** |
| ![散歩：スチームパンク](docs/images/walk-steampunk.webp) | ![散歩：宇宙ステーション](docs/images/walk-spacestation.webp) | ![散歩：整備ドック](docs/images/walk-hangar.webp) |
| **日本庭園（縁側と石庭）** | **日本庭園（門）** | **日本庭園（渡り廊下）** |
| ![散歩：日本庭園（縁側と石庭）](docs/images/walk-garden-court.webp) | ![散歩：日本庭園（門）](docs/images/walk-garden-gate.webp) | ![散歩：日本庭園（渡り廊下）](docs/images/walk-garden-corridor.webp) |
| **日本庭園（池と石橋）** | **日本庭園（五重塔）** | **日本庭園（竹林）** |
| ![散歩：日本庭園（池と石橋）](docs/images/walk-garden-pond.webp) | ![散歩：日本庭園（五重塔）](docs/images/walk-garden-pagoda.webp) | ![散歩：日本庭園（竹林）](docs/images/walk-garden-bamboo.webp) |
| **小人の散歩（書斎の机の上）** | **小人の散歩（台所）** | **小人の散歩（朝露の庭）** |
| ![散歩：小人の散歩（書斎の机の上）](docs/images/walk-tiny-study.webp) | ![散歩：小人の散歩（台所）](docs/images/walk-tiny-kitchen.webp) | ![散歩：小人の散歩（朝露の庭）](docs/images/walk-tiny-garden.webp) |

### 飛行

| 雲海 | 氷河 | 火山地帯 |
| :-: | :-: | :-: |
| ![飛行：雲海](docs/images/flight-clouds.webp) | ![飛行：氷河](docs/images/flight-glacier.webp) | ![飛行：火山地帯](docs/images/flight-volcano.webp) |

## 構成

| 場所 | 中身 | 読んでよいもの |
| --- | --- | --- |
| `src/algorithms/` | 形を作る計算（いまは山・岩・岩壁・砂丘・散布・造り物・ろくろと板・丸天井・稲妻の道筋・部屋・乗り物の室内・家・屋外の広場・NYC のビル群・マンハッタン全島）と、共通の計算 | 自分の中だけ |
| `src/things/` | 名前のある物を作る関数と、変えられる値の表（マグ・やかん・箱・たらい・刀など13点）。数と名前だけ（[説明](docs/things.md)） | アルゴリズム、日用品の材料の名前の型 |
| `src/rooms/` | 値と様式から、窓・扉・シャッター・柱・灯りの付いた部屋を作る関数と、乗り物の室内を作る関数（`cabins/`）。数と名前だけ（[部屋](docs/rooms.md)、[乗り物](docs/cabins.md)） | アルゴリズム、物、材料の名前 |
| `src/parts/` | 部品36種（空・雲・山・火山・水・沢と滝・木・下草・林の床・岩・岩壁・建物・古い造り物・石積み・歩く人の目・錆と付着・草と花・道・霧・砂丘・魚群・海の生き物・鳥・町の土台・モデルの読み込み・巨大都市の通り・石造りの古い町・回る輪の町・機体の並ぶ格納庫・石庭と寺の庭・家の日用品・マンハッタン全島・宇宙船・時刻と天候・雨と雪・ビジョン）と、共通のファイル | アルゴリズム、部品、three.js |
| `src/places/` | 散歩と車窓が通る場所4つ（街と庭・自然・家・線路）。目の位置と光を受け取って描く（[説明](docs/places.md)） | 自分のフォルダ、アルゴリズム、部品、three.js |
| `src/themes/` | テーマ6つ（`flight`・`mont`・`space`・`submarine`・`train`・`walk`） | 自分のフォルダ、場所、アルゴリズム、部品、three.js |
| `src/spells/` | 魔法の見た目を出す関数と、その時刻と値の表。場所と秒だけで絵が決まる（[説明](docs/spells.md)） | 自分、アルゴリズム、部品、three.js |
| `src/play/` | 作品の形・検査・編集・時刻表・場面の計算。数と文字だけ（[説明](docs/play.md)） | 自分、アルゴリズム、Zod |
| `src/player/` | 作品の再生：時計、見る場所、字幕、描く順番 | 自分、`play`、部品、three.js |
| `src/stages/`、`src/props/` | 作品の舞台（川辺、昔の家、いまの台所と、景色から切り出した5つ）と小道具 | 自分、`play` と `player` の型、場所、部品、アルゴリズム、three.js |
| `src/testing.ts` | 人物と背景を合わせて試すときに使うもの。画面のコードからは読まない | テーマ、部品 |
| `test/` | 固定試験（`bun test`） | このリポジトリの中 |
| `browser/` | 部品とテーマを1つずつ描く見本のページと、そのブラウザー試験 | このリポジトリの中 |
| `scripts/` | モデルと絵の[作り元](scripts/README.md) | このリポジトリの中 |

モデルと絵は、使う部品やテーマの `assets/` にあります。境界は `test/parts-boundary.test.ts`、ファイルと関数の長さは `test/size.test.ts` が確かめます。

## 外から読める入口

`package.json` の `exports` にあるものだけです。

| 入口 | 中身 |
| --- | --- |
| `@eumenes/backdrops/themes/<名前>` | テーマを作る関数、選択肢の表と既定値、人物に渡す値の型 |
| `@eumenes/backdrops/algorithms/boat` | 小さな舟の形と、種類の表。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/bolt` | 稲妻の道筋（折れ線と枝）を作る関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/bridge` | 洋風・中華風・和風・いまの橋を作る関数、渡る高さと下を通れる高さ、種類の表。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/crag` | 崖・沖の岩・岩のアーチ・石柱を組んで1つの形にする関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/dune` | 風が作る砂丘の地形を作る関数、種類の表、高さの読み方。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/manhattan` | 2016年のマンハッタン全島を、市の測量のファイルから読み、建物・地面・道・木・橋の形にする関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/mountain` | 山の地形を作る関数、種類の表、高さの読み方。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/nyc` | 2016年の NYC の建物と街区を、市の法律と実測の表から作る関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/rock` | 岩と、積み重なった岩の形を作る関数、種類の表。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/scatter` | 岩などを地面に散らす置き方を作る関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/snow` | 渡した形の上に積もる雪の形を作る関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/solid` | ろくろ・線に沿わせる棒・板・箱など、器や家具の部材を組んで1つの形にする関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/vault` | 石の丸天井（かまぼこ形・交差・リブ付き）と、それを支えるアーチを作る関数。three.js も画面も要らない |
| `@eumenes/backdrops/algorithms/works` | 梁・板・縄・石積み・古い木などを組んで1つの形にする関数。three.js も画面も要らない |
| `@eumenes/backdrops/things/<名前>` | 物を1つ作る関数と、その値の表（`chest`・`kettle`・`mug`・`plate`・`stool`・`table`）。three.js も画面も要らない |
| `@eumenes/backdrops/spells/<名前>` | 魔法を1つ出す関数（`fire`・`thunder` など）。three.js の場面に足し、秒を渡して描く |
| `@eumenes/backdrops/spells/plans` | 魔法の名前・時刻・値の表と、距離から時刻を出す関数。three.js も画面も要らない |
| `@eumenes/backdrops/parts/climate/choice` | 時刻・季節・天候の選択肢 |
| `@eumenes/backdrops/parts/manhattan/three` | そのファイルの場所（`cityFile`）と、全島を three.js の物にする `createManhattan` |
| `@eumenes/backdrops/parts/pixels` | 描く画素数の決め方 |
| `@eumenes/backdrops/parts/compile-ahead` | 描く前のシェーダーの準備 |
| `@eumenes/backdrops/parts/vision/kinds`・`/patterns`・`/boards`・`/fire`・`/three` | ビジョンの名前、模様の式、画面いっぱいに式を描く道具、描き終えた絵を描き替える段（人物を同じ見え方で描くため） |
| `@eumenes/backdrops/parts/elements/kinds`・`/glsl`・`/three` | 元素（火・水・土・風・雷・闇・光）の名前と式、物の材質を元素に作り替える `createElement` |
| `@eumenes/backdrops/parts/corrosion/kinds`・`/three`、`/parts/post` | 錆の種類と描き方、描き終えた後の段（同上） |
| `@eumenes/backdrops/parts/making` | 画面を止めずに、時間のかかる物を別スレッドで作る道具（人物の立方体の模型を作るため） |
| `@eumenes/backdrops/parts/backdrop-gl` | three.js なしの WebGL2 の道具（光のリボンが使う） |
| `@eumenes/backdrops/testing`・`/testing/files` | 試験用。後者は、別スレッドと素材を試験のページへ渡す。Playwright が Node で直接読むので、これだけは素の JavaScript（型は `.d.ts`） |

```ts
import { createWalk, defaultWalkChoice } from "@eumenes/backdrops/themes/walk";

const walk = createWalk(host); // host の中に canvas を1つ足す
walk.resize();
walk.render(seconds, false); // 毎コマ。時計は呼ぶ側が持つ
walk.dispose();
```

`Bun.build` で使う側は、素材と Worker を出力する変換（Eumenes では [`scripts/web-build-files.ts`](https://github.com/ugnoguchigxp/eumenes/blob/main/scripts/web-build-files.ts) の `neighbourFiles`）を加えます。無いと、ビルドは成功しても素材と Worker が出力されません。素材は `new URL("./assets/….glb?no-inline", import.meta.url)` の形で1つずつ書きます。名前を組み立てて書くと見つかりません。

canvas の置き方（親いっぱいに広げ、人物の後ろに置く）は使う側の CSS が決めます。class は `avatar-<テーマ名>` です。three.js は使う側と同じ1つを使います（`peerDependencies`）。

## 確かめ方

```sh
bun install
bun run check                                   # 整形・lint・型検査・使われていないコード・固定試験。最初の失敗で止まる
bun run test:browser browser/parts.spec.ts      # 見本を描く。ファイルを指して1つずつ。サーバーは要らない
bun run test:browser browser/speed.spec.ts      # 全テーマの速さを測る。結果は verification-reports/speed/table.md
```

確認用の絵は、git に入らない `verification-reports/images/` に出ます。人物・メニュー・設定と合わせた画面の試験は、Eumenes の `tests/browser/avatar-*.spec.ts` にあります。

main への push とプルリクエストでは、GitHub Actions が同じ検査を、試験は4つに分けて、同時に走らせます。

## Eumenes の画面で見る

隣に Eumenes を置き、そちらで次を走らせます。ここを tgz に詰めて `vendor/backdrops/` に置き、入れ直します。コミットしていない変更も入るので、見ながら直せます。

```sh
cd ../eumenes
bun run vendor:backdrops
bun run dev:apply -- --web
```

選択肢（時刻、景色、エリアなど）や公開する入口を変えたときは、Eumenes の設定の型と合うまで、あちらの型検査が通りません。
