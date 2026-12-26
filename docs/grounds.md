# 値から作る屋外の広場と水辺

広場、通り、階段、岸壁、公園、橋の架かる川、池のほとり、集合住宅の中庭、布のテントの中を、値から作ります。家並み、遠くの景色、木の並べ方、街灯、段の高さ、川の幅、橋の種類、つないである舟などを選べます。時刻と天気は、ほかの舞台と同じく場面が決めます。雪の場面では雪が積もり、雨の場面では地面が濡れて、灯りと人が映ります。

シアターでは19種の舞台として使えます。作品の側で値を替えると、その作品だけの広場になります。

```json
"stages": {
  "verona": {
    "name": "ヴェローナの通り",
    "like": "stone-town",
    "values": { "centre": "none", "tree": "cedar", "floors": 4 }
  }
}
```

場面の `stage` に `verona` と書きます（[作品の舞台](play.md#作品の舞台)）。制作画面では、場面の設定の「舞台の景色」で選びます（[制作画面](../studio/README.md)）。

## 試す

```sh
bun scripts/ground.ts                                         # 19種と、値の一覧
bun scripts/ground.ts page                                    # つまみで試す HTML を1つ作る。サーバー無しで開ける
bun scripts/ground.ts stone-town log-yard                     # 種類ごとに、朝・昼・夕方・夜・雨・雪の絵
bun scripts/ground.ts stone-town --town=adobe --time=evening  # 値を選んだ1枚
bun scripts/ground.ts stone-town --trees=grove --plan         # 何がどこに立つかを JSON で
bun scripts/ground.ts stone-bridge --bridge=japanese --paint=black   # 橋を替えた1枚
```

試す HTML の「舟を通す」を押すと、動く橋ではレバーで橋が上がり、帆の舟が通って、橋が閉まります。動かない橋では、手漕ぎの舟が下を通ります。

出る所は `verification-reports/grounds/` です。

## 型と景色

**型**は、人が立つ所、道、座る所、見る場所を決めます。**景色**は、そのまわりに立つ物を決めます。景色をどう替えても、型の側は動きません。値を替えても、台本はそのまま演じられます。

| 型 | 中身 | 立ち位置 | 見る場所（ほかに `wide`・`medium`・`above`） |
| --- | --- | --- | --- |
| `square` 広場 | 三方に家、手前が開く。奥を一段高くできる | `centre`・`left`・`right`・`back`・`bench`（`centre`・`back`・`bench` には隣の `-beside`） | `at-the-left`・`at-the-right`・`at-the-back`・`at-the-bench` |
| `street` 通り | 両側に家が並ぶ道を、奥へ見通す | `mid-street`・`further`（隣も）、`left-side`・`right-side`、`down-the-street` | `at-the-left`・`at-the-right`・`further-along` |
| `steps` 階段 | 踊り場のある広い階段と、その上のテラス。高さ1.44 m。上の人は、下の人の頭越しに見える | `foot`・`landing`・`top`（隣も）、`foot-left`・`foot-right` | `on-the-landing`・`at-the-top`・`at-the-left`・`at-the-right` |
| `quay` 岸壁 | 石の岸の先が水面 | `promenade`・`by-the-water`・`bench`（隣も）、`left`・`right` | `at-the-water`・`at-the-bench`・`at-the-left`・`at-the-right` |
| `park` 公園 | 草の中の道と、小さな広場 | `on-the-path`・`further`・`bench`（隣も）、`on-the-path-left`・`on-the-path-right` | `at-the-left`・`at-the-right`・`further-back`・`at-the-bench` |
| `river` 川と橋 | 川が手前から奥へ流れ、橋が左右に渡る。見る人は川の上から橋を見る | `mid-bridge`・`left-bank`・`right-bank`・`up-the-river`・`bench`（隣も）。舟だけの場所が4つ | `at-the-left`・`at-the-right`・`up-the-river`・`at-the-bench`・`low-over-the-water` |
| `pond` 池のほとり | 手前が岸の小道、その奥が池。右に桟橋が出て、奥のくびれに橋が架かる | `bank`・`by-the-water`・`jetty`・`bench`（隣も）、`bank-left`・`bank-right` | `at-the-left`・`at-the-right`・`at-the-water`・`on-the-jetty`・`at-the-bench` |
| `court` 中庭 | 四方を高い家に囲まれた中庭。真ん中に[馬](play.md#馬)、奥の隅に馬小屋 | `ring`（馬の場所）、`by-the-horse`（馬の右肩。隣も）、`facing-the-horse`・`before-the-horse`、`easel`（馬に見せる札の場所）と `behind-the-easel`（隣も）、`left`・`right`（隣も）、`gate`・`stable-door`、馬だけの `stable`・`into-the-stable` | `the-hat`・`the-brim`・`the-card`（地面の近くから、足と帽子と札）、`from-the-left`・`from-the-right`・`from-the-back`・`from-the-gate`・`at-the-stable` |
| `tent` テント | 中庭に張った大きな布のテントの中。右奥が開く | `court` の、馬のまわりの立ち位置と、`left`・`gate`、馬だけの `far-side` | `court` の、馬のまわりの見る場所 |

`square`・`quay`・`park`・`river`・`pond` には座れるベンチが1つあり、座る所は `bench-seat` と `bench-seat-beside` です。

| 舞台 | 型 | 初めの景色 |
| --- | --- | --- |
| `stone-town` 石の町の広場 | `square` | 石の家、泉、並木、ガス灯、カフェの机 |
| `mud-village` 土壁の村の広場 | `square` | 土の家、井戸、大木1本、たいまつ |
| `log-yard` 丸太の家の庭 | `square` | 丸太の家、高い山、杉、井戸 |
| `seaside-town` 海辺の町の広場 | `square` | 白い板張りの家、奥は手すりと海、松 |
| `festival-square` 夏祭りの広場 | `square` | 瓦の町家、屋台、石灯籠 |
| `shopping-street` いまの商店街 | `street` | 商店、並木、いまの街灯 |
| `front-steps` 住宅の前の階段 | `steps` | 白い板張りの家、花の鉢 |
| `stone-quay` 石の岸壁 | `quay` | 両側に石の家、海、船をつなぐ杭 |
| `city-park` 町の公園 | `park` | 林と湖、丸い街灯 |
| `farmland` 畑の中の道 | `park` | 畑、大木1本、柵 |
| `stone-bridge` 石橋のある運河 | `river` | 石の家、石のアーチ橋、ガス灯、手漕ぎの舟 |
| `edo-canal` 江戸の町の太鼓橋 | `river` | 町家、赤い木の反り橋、桜、和船 |
| `water-town` 中国の水郷 | `river` | 瓦の町家、白い石の太鼓橋、篷船（ほうせん） |
| `bascule-bridge` いまの港町の跳ね上げ橋 | `river` | 事務所の塔、真ん中から開く鋼の橋、モーターボート |
| `dutch-canal` オランダの運河 | `river` | 煉瓦の家、白い木の跳ね橋、帆の舟 |
| `lily-pond` 睡蓮の池 | `pond` | 睡蓮、葦、緑の反り橋、かえで |
| `forest-pond` 森の池 | `pond` | 岩の岸、杉の森、手漕ぎの舟。橋は無い |
| `apartment-court` 集合住宅の中庭 | `court` | 煉瓦の高い家、丸石、馬小屋 |
| `canvas-tent` 布のテント | `tent` | 帆布の壁と屋根、綱と杭 |

## 値

値は `src/algorithms/grounds/values.ts` の `scenery` にあります。どれも省けます。省いた値は、元にした舞台の初めの景色のままです。

| 分け | 値 |
| --- | --- |
| 家 | `town`（なし・石・木組み・丸太・土・町家・煉瓦・板張り・いまの商店・事務所の塔）、`houses`（建てる側）、`floors` 1〜12（階数の最大。家の種類ごとの上限は超えない）、`gaps` 0〜1（家と家のあき）、`shops` 0〜1（1階が店の割合。丸太と土の家には無い） |
| 遠く | `beyond`（なし・丘・山・海・湖・森・畑・街）、`sunset`（夕方の日が沈む側。見る側の後ろ `behind`・正面の空 `ahead`。`ahead` にすると、奥の空の少し右に、低い太陽と照り返しが見え、人は後ろから照らされる。曇りや雨では薄れ、昼と夜には効かない） |
| 地面 | `floor`（丸石・石板・タイル・アスファルト・土・砂利・草・砂）、`steps` 0〜0.48 m（奥の高さ。`square` だけ） |
| 天気の跡 | `puddles` 0〜1（雨の日の水たまりの多さ）、`snow` 0〜0.35 m（雪の日に積もる厚さ） |
| 縁 | `border`（家の無い側の縁。なし・塀・柵・生け垣・石の手すり） |
| 真ん中 | `centre`（なし・泉・井戸・時計・石碑・木・屋台） |
| 木 | `trees`（並べ方。並木・一列・四隅・輪・寄せ植え・まばら・1本・なし）、`tree`（けやき・樫・ぶな・桜・かえで・いちょう・しらかば・松・杉）、`tall` 2.5〜12 m |
| 灯り | `lamps`（一列・並木・四隅・なし）、`lamp`（ガス灯・丸い灯・いまの街灯・石灯籠・たいまつ） |
| 数 | `benches`・`bins`・`planters`・`bollards`・`tables` 0〜6。整数だけ |
| 水（`river`・`pond` だけ） | `water`（幅。川は4〜7 m、池は12〜30 m）、`winding` 0〜1（曲がり方）、`bank`（石垣・自然の石・草・葦・木の杭）、`lilies` 0〜1（睡蓮。`pond` だけ） |
| 橋（`river`・`pond` だけ） | `bridge`（下の表）、`arch` 0〜1（反り）、`rail`（欄干。橋に合わせる・なし・縁石・鉄の柵・格子・横木・丸い柱・彫った板・壁）、`paint`（橋に合わせる・塗らない・赤・緑・白・黒。塗れるのは木と鉄だけで、石や煉瓦の橋は色が変わらない）、`bridgeLamps` 0〜4（橋のたもとの街灯。種類は `lamp`） |
| 舟（`river`・`pond` だけ） | `boats` 0〜4（つないである数）、`boat`（手漕ぎ・和船・篷船・屋形船・運河の細長い船・帆の舟・モーターボート） |

- 知らない名前、範囲の外、選択肢に無い言葉は、検査が使える値を付けて指摘し、直す編集も付けます。
- 型に合わない値は、一覧に出ません（岸壁の奥に家は建たない、など）。
- 置く所が足りなければ、入る分だけ置きます。置けなかった数は、計画の `told` に入り、再生画面と制作画面に「場所が足りません」と出ます。
- 家の窓の形や木の枝ぶりのような細かい所は、舞台ごとの決まった番号から決まります。同じ値なら、いつも同じ景色です。

## 橋と舟

| 橋 | 形 |
| --- | --- |
| `stone`・`brick` | 石か煉瓦の丸い穴と、壁の欄干 |
| `iron` | 鋳鉄の弓形の骨と、鉄の柵 |
| `chinese` | 白い石の太鼓橋。段で上がり、彫った柱と板の欄干が付く |
| `japanese` | 木の反り橋。橋脚と梁、擬宝珠（ぎぼし）の付いた欄干 |
| `plank` | 丸太の脚に板を渡した橋 |
| `modern` | 薄い桁と金属の柵 |
| `bascule` | 鋼の床が、真ん中から両岸へ跳ね上がる。`river` だけ |
| `dutch` | 白い門と天秤の腕で、床を引き上げる。`river` だけ |

`bascule` と `dutch` の舞台には、左岸に操作のレバー（備え付け `drawbridge`）が立ちます。

```json
{ "id": "e1", "do": "use", "who": "ann", "what": "drawbridge", "how": "open" }
{ "id": "e2", "do": "drift", "what": "ship", "along": "towards-us" }
```

- 橋は7秒で上がり、7秒で下ります。その間、次の拍は始まりません。レバーから手を離すのは先でかまいません。
- 舟は小道具 `boat` です。流れ `towards-us`（手前へ）と `away-from-us`（奥へ）に乗せます。舟の種類は、小道具の値 `kind` で選びます。
- 検査は次の5つを指摘します。人か物が上にある橋を開けること（橋が開いた状態で始まる場面で、上に人か物を置くことも含む）。開いている橋を渡ること。橋より高い舟を、閉じた橋へ流すこと。動かない橋の下へ、橋より高い舟を流すこと。水の上で2隻がぶつかること。
- 帆の舟は高さ5.2 m なので、動く橋か、橋の無い川だけを通れます。ほかの舟がくぐれるかは、橋の種類と反りで決まります。

## 雪と雨

**雪の場面**では、屋根、塀、欄干、ベンチ、街灯の笠、舟など、空に向いた面に、厚みのある雪が積もります。厚さは `snow` です。細い物には少なく、急な面には積もりません。軒下と橋の下には積もらず、人がよく通る道は踏み固められて薄く灰色になります。橋が上がると、傾いた床の雪は落ちます。

**上演中の足跡**は、雪の場面と、地面が `sand` の場面に残ります。人が一歩を着いた時刻に、着いた場所と向きで付きます。時刻だけで決まるので、途中から再生しても、戻しても同じです。水の中と、場面が替わった後には残りません。

**雨の場面**では、地面が濡れて暗くなり、くぼみに水たまりができます。水たまりの場所は、地面の起伏から計算したくぼみです。1つの水たまりの水面は平らで、石の頭は水から出ます。川と池は水が流れ込む先なので、その上や橋の上に水たまりはできません。水たまりには輪が広がり、雨粒がはねます。濡れた地面には、人、家、街灯の光が映ります。映り込みは縦に伸びます。`puddles` は、水が地面を覆う割合の目安です。川と池の水面にも雨の輪が出ます。

どちらも、足元の地面（`floor`）の種類に合わせて変わります。草、土、砂は石より映り込みが弱くなります。

## 置き方の決まり

- 立ち位置、道、座る所、見る場所から人までの線を先に空けます。残った所に、決まった順で置きます。木の下枝が線にかかる所には、木を植えません。
- 木の枝の広がりと下枝の高さは、実際に育てた木を測った表（`crowns`）で見積もります。
- 海と湖の岸は、いちばん奥の家と舗装より後ろに来ます。奥に家を建てると、水は家のすき間からだけ見えます。水を見せたいときは、`houses` を `sides` にします。
- 街灯は8本までです。夜は、人にも地面にもその8つの灯りが当たります。
- 舟は岸に沿ってつなぎ、流れの通り道（川の真ん中2.2 m）を空けます。舟どうしも離します。川幅に対して太い舟や長い舟は、頼んだ数だけ置けないことがあります。
- 橋のたもとの街灯は、人と見る線を避けて立てます。`dutch` の右岸は、上がる腕の外側に立てるので、川の型ではたいてい置けません。
- 段は1段12 cm までで、立ち位置の足元はどこも平らです。段のある舞台の人は、段に足を合わせて上り下りします。

## 層

| 場所 | 受け持つこと | 読む物 |
| --- | --- | --- |
| `src/algorithms/house/` | 値と種から、家1軒の外側の形 | `algorithms` だけ |
| `src/algorithms/bridge/`・`boat/` | 橋と舟の形。橋は、渡る人の高さと、下を通れる高さも返す | `algorithms` だけ |
| `src/algorithms/snow/` | どんな形にも、上に積もる雪の形 | `algorithms` だけ |
| `src/algorithms/grounds/` | 型、値の表、値から計画、土地と水の形。数と名前だけ | `algorithms` だけ |
| `src/things/` の `bench`・`bin`・`boat`・`bollard`・`clock`・`fence`・`fountain`・`lamppost`・`lever`・`monument`・`planter`・`stall`・`well` | 広場に置く物。1つずつでも[使える](things.md) | `algorithms`、材料の名前の型 |
| `src/parts/grounds/` | 地面の模様、家の塗り、街灯の光、積もった雪、濡れた地面の映り込みと水はね | `parts`、`algorithms`、three.js |
| `src/stages/open.ts` と `open-*.ts` | 屋外の舞台に共通の描き方。空、日と影、天気、遠くの山、映り込みのある水面（`open-water.ts`・`mirror.ts`）、木。[川辺](play.md#川辺river-bank)も使う | `parts`、`algorithms`、three.js |
| `src/stages/grounds/` | 19種の表（`presets.ts`）と、計画から舞台にする所 | 上の全部 |

計画（`planned(型, 値, 番号)` が返す物）は、ただの JSON です。家、木、街灯、置いた物の場所と向きが並びます。

## 足し方

- **舞台。** `src/stages/grounds/presets.ts` の `presets` に、型と初めの景色を1つ書きます。`scripts/play/japanese.ts` に日本語の名前、`scripts/judge/acting.ts` の `grounds` に地面、`test/versions.test.ts` の `PRINTS` に1行、`scripts/sound/common.ts` の `feet` に足音を足します。
- **家の種類。** `src/algorithms/house/styles.ts` の `styles` に1つ書きます。塗りが足りなければ `src/parts/grounds/built.ts` に足します。
- **橋の種類。** `src/algorithms/bridge/styles.ts` に1つ書きます。形の作り方が新しければ、`index.ts` に足します。
- **舟の種類。** `src/algorithms/boat/index.ts` の `boats` に1つ書きます。
- **置く物。** `src/things/` に1点足し（[足し方](things.md#1点足す)）、`src/algorithms/grounds/values.ts` に選ぶ値、`plan.ts` に置き方を書きます。
- **型。** `src/algorithms/grounds/layouts/` にファイルを1つ足し、`index.ts` に並べます。

足したら `bun scripts/ground.ts <名前>` の絵を見ます。

## 確かめ方

```sh
bun test --environment=jsdom test/grounds.test.ts       # でたらめな値の広場。道と線の空き、重なり、段、家の形、木の広がり
bun test --environment=jsdom test/waterside.test.ts     # 橋の段と高さ、舟の通り道、つなぐ場所、積もる雪の形
bun test --environment=jsdom test/drawbridge.test.ts    # 台本で橋を開け、舟を通す。できないことの指摘
bun test --environment=jsdom test/stages-cut.test.ts    # 立ち位置・道・見る場所
bun run test:browser browser/stages.spec.ts -g stone-town   # 人の見え方、同じ秒の絵が同じこと、雨と雪、1枚の時間
```

## いまできないこと

- 立ち位置を増やすこと、動かすこと。足りない場面には、別の型を選びます。
- 家の中に入ること。扉は開きません。家の中は[部屋の舞台](rooms.md)で演じます。
- 水に入ること、泳ぐこと、舟に乗り込むこと。舟は人を乗せずに流れます。
- 川と池の奥を海や湖にすること。水面の高さが2つになるためです。
- 屋台、井戸、泉は景色です。備え付けとして使う動きはありません。
- 季節は、ほかの舞台と同じ4月です（雪の日だけ冬）。
- 人混みと車は出ません。
