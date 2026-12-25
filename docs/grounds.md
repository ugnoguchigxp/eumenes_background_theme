# 値から作る屋外の広場

広場、通り、階段、岸壁、公園を、値から作ります。家並み、遠くの景色、木の並べ方、街灯、ベンチ、植木鉢、段の高さなどを選べます。時刻と天気は、ほかの舞台と同じく場面が決めます。

シアターでは10種の舞台として使えます。作品の側で値を替えると、その作品だけの広場になります。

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
bun scripts/ground.ts                                         # 10種と、値の一覧
bun scripts/ground.ts page                                    # つまみで試す HTML を1つ作る。サーバー無しで開ける
bun scripts/ground.ts stone-town log-yard                     # 種類ごとに、朝・昼・夕方・夜・雨・雪の絵
bun scripts/ground.ts stone-town --town=adobe --time=evening  # 値を選んだ1枚
bun scripts/ground.ts stone-town --trees=grove --plan         # 何がどこに立つかを JSON で
```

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

`square`・`quay`・`park` には座れるベンチが1つあり、座る所は `bench-seat` と `bench-seat-beside` です。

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

## 値

値は `src/algorithms/grounds/values.ts` の `scenery` にあります。どれも省けます。省いた値は、元にした舞台の初めの景色のままです。

| 分け | 値 |
| --- | --- |
| 家 | `town`（なし・石・木組み・丸太・土・町家・煉瓦・板張り・いまの商店・事務所の塔）、`houses`（建てる側）、`floors` 1〜12（階数の最大。家の種類ごとの上限は超えない）、`gaps` 0〜1（家と家のあき）、`shops` 0〜1（1階が店の割合。丸太と土の家には無い） |
| 遠く | `beyond`（なし・丘・山・海・湖・森・畑・街） |
| 地面 | `floor`（丸石・石板・タイル・アスファルト・土・砂利・草・砂）、`steps` 0〜0.48 m（奥の高さ。`square` だけ） |
| 縁 | `border`（家の無い側の縁。なし・塀・柵・生け垣・石の手すり） |
| 真ん中 | `centre`（なし・泉・井戸・時計・石碑・木・屋台） |
| 木 | `trees`（並べ方。並木・一列・四隅・輪・寄せ植え・まばら・1本・なし）、`tree`（けやき・樫・ぶな・桜・かえで・いちょう・しらかば・松・杉）、`tall` 2.5〜12 m |
| 灯り | `lamps`（一列・並木・四隅・なし）、`lamp`（ガス灯・丸い灯・いまの街灯・石灯籠・たいまつ） |
| 数 | `benches`・`bins`・`planters`・`bollards`・`tables` 0〜6。整数だけ |

- 知らない名前、範囲の外、選択肢に無い言葉は、検査が使える値を付けて指摘し、直す編集も付けます。
- 型に合わない値は、一覧に出ません（岸壁の奥に家は建たない、など）。
- 置く所が足りなければ、入る分だけ置きます。置けなかった数は、計画の `told` に入り、再生画面と制作画面に「場所が足りません」と出ます。
- 家の窓の形や木の枝ぶりのような細かい所は、舞台ごとの決まった番号から決まります。同じ値なら、いつも同じ景色です。

## 置き方の決まり

- 立ち位置、道、座る所、見る場所から人までの線を先に空けます。残った所に、決まった順で置きます。木の下枝が線にかかる所には、木を植えません。
- 木の枝の広がりと下枝の高さは、実際に育てた木を測った表（`crowns`）で見積もります。
- 海と湖の岸は、いちばん奥の家と舗装より後ろに来ます。奥に家を建てると、水は家のすき間からだけ見えます。水を見せたいときは、`houses` を `sides` にします。
- 街灯は8本までです。夜は、人にも地面にもその8つの灯りが当たります。
- 段は1段12 cm までで、立ち位置の足元はどこも平らです。段のある舞台の人は、段に足を合わせて上り下りします。

## 層

| 場所 | 受け持つこと | 読む物 |
| --- | --- | --- |
| `src/algorithms/house/` | 値と種から、家1軒の外側の形 | `algorithms` だけ |
| `src/algorithms/grounds/` | 型、値の表、値から計画、土地の高さ。数と名前だけ | `algorithms` だけ |
| `src/things/` の `bench`・`bin`・`bollard`・`clock`・`fence`・`fountain`・`lamppost`・`monument`・`planter`・`stall`・`well` | 広場に置く物。1つずつでも[使える](things.md) | `algorithms`、材料の名前の型 |
| `src/parts/grounds/` | 地面の模様、家の塗り、街灯の光 | `parts`、`algorithms`、three.js |
| `src/stages/open.ts` と `open-*.ts` | 屋外の舞台に共通の描き方。空、日と影、天気、遠くの山、水面、木。[川辺](play.md#川辺river-bank)も使う | `parts`、`algorithms`、three.js |
| `src/stages/grounds/` | 10種の表（`presets.ts`）と、計画から舞台にする所 | 上の全部 |

計画（`planned(型, 値, 番号)` が返す物）は、ただの JSON です。家、木、街灯、置いた物の場所と向きが並びます。

## 足し方

- **舞台。** `src/stages/grounds/presets.ts` の `presets` に、型と初めの景色を1つ書きます。`scripts/play/japanese.ts` に日本語の名前、`scripts/judge/acting.ts` の `grounds` に地面、`test/versions.test.ts` の `PRINTS` に1行、`scripts/sound/common.ts` の `feet` に足音を足します。
- **家の種類。** `src/algorithms/house/styles.ts` の `styles` に1つ書きます。塗りが足りなければ `src/parts/grounds/built.ts` に足します。
- **置く物。** `src/things/` に1点足し（[足し方](things.md#1点足す)）、`src/algorithms/grounds/values.ts` に選ぶ値、`plan.ts` に置き方を書きます。
- **型。** `src/algorithms/grounds/layouts/` にファイルを1つ足し、`index.ts` に並べます。

足したら `bun scripts/ground.ts <名前>` の絵を見ます。

## 確かめ方

```sh
bun test --environment=jsdom test/grounds.test.ts       # でたらめな値の広場。道と線の空き、重なり、段、家の形、木の広がり
bun test --environment=jsdom test/stages-cut.test.ts    # 立ち位置・道・見る場所
bun run test:browser browser/stages.spec.ts -g stone-town   # 人の見え方、同じ秒の絵が同じこと、雨と雪、1枚の時間
```

## いまできないこと

- 立ち位置を増やすこと、動かすこと。足りない場面には、別の型を選びます。
- 家の中に入ること。扉は開きません。家の中は[部屋の舞台](rooms.md)で演じます。
- 屋台、井戸、泉は景色です。備え付けとして使う動きはありません。
- 季節は、ほかの舞台と同じ4月です（雪の日だけ冬）。
- 人混みと車は出ません。
