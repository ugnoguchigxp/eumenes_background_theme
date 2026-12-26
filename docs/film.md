# TypeScript で3D映像を作る

原本は `works/<作品名>/main.ts` とそこから読むコードや素材。コーディングエージェントがリポジトリの根から直接ビルドし、絵を見て手直しし、検査済みの動画を出す。Studio、データベース、MCP、サーバーは使わない。制作中に音は鳴らない。

## 最初の1枚

`package.json` で指定した Bun と依存、Playwright の Chromium が必要。動画には H.264 と AAC を扱える FFmpeg、ffprobe も使う。初回は `bun install --frozen-lockfile`、必要なら `bun x playwright install chromium` を実行する。

```sh
bun run film guide
bun run film guide film-start
bun run film catalog things/mug
bun run film sample things/mug
bun run film validate examples/film/cup/main.ts
bun run film frame examples/film/cup/main.ts --at 1.5
```

`guide` は動画の実行環境と [19本の手引き](../.agents/skills/) の名前、説明、場所を返す。本文は必要なものだけ開く。`catalog` はファイル名、説明、エクスポートする名前から探し、利用例と使える操作を返す。ソースを読むだけで作品は実行しない。`sample` は対応する日用品と魔法の既存の撮影処理を使う。撮影時には自分で確認したソースを使う。

## 見本を作品にする

| 見本 | 試せること |
| --- | --- |
| [コーヒーのマグ](../examples/film/cup/main.ts) | 3秒。物の生成、液面、影、移動するカメラ |
| [天体模型](../examples/film/orrery/main.ts) と [動き](../examples/film/orrery/motion.ts) | 6秒。固定カメラ、蝶番、伸縮する支柱、親子の回転、ループ |
| [字幕と効果音](../examples/film/sound/main.ts) | 天体模型に手元の音を重ねる |
| [黒板に書いていく](../examples/film/board/main.ts) | 8秒。1画ずつ書く黒板、寄りのカメラ |
| [カット編集](../examples/film/edit/main.ts) | 8秒。2素材の切り出しと連結 |
| [地震で揺れるカメラ](../examples/film/quake/main.ts) | 8秒。同じ部屋を弱い・強い・激しいの3通りで撮り比べる |
| [海沿いを走る列車](../works/autumn-train/main.ts) | 15秒。着席、視線、表情、寄り、車窓、反射の比較 |
| [一対一](../works/one-on-one/main.ts) | 11秒。2人の打ち合い。よける、受ける、打たれてよろける、倒れる、蹴りの前のスロー |
| [柔道の投げ技](../works/judo/main.ts) | 61秒。小内刈、大外刈、背負投、巴投げ、巴投げ返しを実速とスローで。組み手、フェイントと崩し、投げ、受け身、宙返りの着地 |

新しいフォルダーにマグの `main.ts` を写す場合は、`examples/film/cup/` より1階層浅くなる。`../../../` を `../../` に直す。作品を公開パッケージの exports やメニューに登録する必要はない。

[Film の型](../film/types.ts) に合わせて duration を秒、fps を正の整数、size を幅と高さ、seed を整数で指定して `export default` する。`create` でシーンと素材を準備し、Shot の `draw({frame, time})` でその瞬間の状態を作り、渡された renderer に描く。独自の合成結果は同じ寸法の canvas を返してもよい。`dispose` で作品が持つ形、材質、テクスチャーや描画先を解放する。レンダラーはホストが解放する。

- [動き](../film/animation.ts) は秒から直接評価する。数値は `keyframes`、速度付きの軌道は `trajectory`、向きは `rotations`、繰り返しは `loop`。骨の局所回転を合成する `blendPose` とクリップを任意の秒で評価する `clipAt` の使い方は [film-animation](../.agents/skills/film-animation/SKILL.md) にある。
- [2人の格闘](../film/fighting/) は、腰、足、手の行き先を秒ごとに書いた表から、2人の全身を決める。手首、足首、首は人の曲がる範囲に収まる。手や腰の行き先は相手の体の場所でも書けるので、襟や袖をつかむ、背中に乗せて運ぶ動きも作れる。書き方は [1つの技](../works/judo/kouchi.ts)、技の足し方は [2人の組み合わせ](../works/judo/pair.ts) の `Throw` を見る。書いた動きは [釣り合いの計算](../film/fighting/balance.ts) に通す。体重を足の上に戻し、組んだ相手に寄りかかる分、打たれて押される分、宙を飛ぶ間の落ち方も、腰の位置を直して合わせる。直す量が30cmを超える所は、足の置き場所か時間の書き方が合っていないので、表の方を直す。投げる前に相手の重心が足から外れているか（崩し）も含めて、`test/film-fighting.test.ts` が確かめる。
- [地震の揺れ](../film/quake.ts) は、できあがったカメラに後から重ねる。値の一覧は[下の表](#地震の揺れ)。
- 履歴のある動きには `simulation` の固定刻みを使える。初期状態は複製可能な値にし、速度や乱数の状態も含める。途中状態はこの実行のメモリー上で1秒ごとに保存する。
- [登場人物](../film/cast.ts) は作り手ごとにモデルを共有する。舞台座標の目標点と PersonNow を `pose` に渡す。目と首を別々に調べる手順は `bun run film guide film-acting`。
- ファイルは `new URL("./scene.glb", import.meta.url)` のように相対パスの文字列リテラルで指定する。WebP やバイナリも同じ。Worker のエントリーは別に束ねる。入れ子の Worker は扱わない。ブラウザーにはビルド済みのファイルだけを渡す。
- [音](../film/audio.ts) は用意済みの音源を `sound` に渡し、Shot の audio に置く。字幕は Film の `subtitle` で表示中だけ文字列を返す。音が無い作品には音声トラックを付けない。

## 地震の揺れ

`quake` に値を渡し、描く直前にカメラを通す。小刻みな縦揺れで始まり、大きな揺れに変わって収まる。渡したカメラは書き換えないので、止まったカメラにも動くカメラにも使え、どの秒から描いても同じ絵になる。

```ts
const shake = quake({ seed, from: 2, lasts: 6, strength: 0.8 });
// three.js のカメラ
renderer.render(scene, shake.camera(camera, time));
// 舞台（src/stages）の視点
stage.draw(shake.seen(view, time), time, hour);
```

| 値 | 決めること | 省いたとき |
| --- | --- | --- |
| `seed` | 揺れ方の種。同じ値なら同じ揺れ | 必須 |
| `from`・`lasts` | 始まる秒と、収まるまでの秒数 | 0・必須 |
| `strength` | 全体の強さ。0で止まり、2で2倍 | 1（強い揺れ） |
| `rattles` | 大きな揺れの前の、小刻みな縦揺れの秒数。0ならすぐ大きく揺れる | `lasts` の15% |
| `grows`・`fades` | 大きくなる秒数と、収まっていく秒数。`rattles` との合計は `lasts` まで | 10%・40% |
| `hz` | 1秒に揺れるおよその回数。細かい揺れはこの約4倍まで速くなるので、4倍しても fps の半分に届かない値にする | 2.5 |
| `rough` | 大きな揺れに混ぜる細かい揺れの割合。0〜1 | 0.3 |
| `sway`・`heave` | 左右と上下に動く最大の距離（m）。被写体が数十 cm の寄りでは小さくする | 0.1・0.05 |
| `turn`・`roll` | 上下左右に振れる最大の角度と、横に傾く最大の角度（度） | 1.6・1.2 |

揺れるのはカメラだけで、つり下げた照明などは動かない。舞台の視点には傾きの欄が無いので、`seen` では `roll` が効かない。余震は、2つめの `quake` に1つめの結果を渡して重ねる。`at(time)` はその秒のずれを返すので、`inspect` に載せて確かめられる。

## 候補を比べて書き出す

```sh
work=works/autumn-train/main.ts
bun run film contact "$work" --every 1 --last --width 960
bun run film contact "$work" --at 5,6.8,7.5,9 --takes off,soft,strong
bun run film inspect "$work" --at 7.5 --json
bun run film preview "$work" --from 5 --to 10
bun run film render "$work"
```

候補は `export const takes = { off: shot(0), soft: shot(0.2), strong: shot(0.6) }` のように同じ寸法、fps、コマ数の Film を用意する。`--take soft` で1つを選べる。列車の既定値は `export default takes.soft`。`contact` は行に候補、列に時刻を並べて最大12枚ずつに分け、ラベルの無い各原画も残す。

`validate` は型、ビルド、基本設定、作品が定義した検査、描画準備を確認する。実際のシェーダーと構図は `frame` で確かめる。`inspect` でも同じ WebP を出す。Shot の `inspect()` で JSON にできる観測値を返せる。列車では演出の指定を declared、カメラと実際の関節の投影位置を measured に記録する。瞳の向きや遮蔽率は関節の座標だけでは決められないため、未取得の理由を返す。

[時刻の変換](../scripts/film/clock.ts) は0始まりで、総コマ数は `ceil(duration × fps)`。`--at` はその時刻を含むコマで、終端を含まない。最終コマは `--last`。`--from` と `--to` は各境界以上の最初のコマに切り上げ、終端を含めない。30 fps の5〜10秒は150〜299番、7.5秒は225番。`preview` は既定で幅と高さが半分、`render` は原寸。`--width` を付けると縦横比を保って高さを偶数に丸める。MP4 は幅と高さの両方を偶数にする。

## 台本、カット編集、再開

```sh
bun run film frame scripts/play/momotaro-river.json --at 7.5
bun run film preview scripts/play/momotaro.json --from 7 --to 8.5 --width 640
bun run film render examples/film/edit/main.ts --cache
```

既存の台本は JSON を直接指定する。[接続処理](../film/play.ts) は全体の時刻表を保持する。状態だけ使うなら `script`、既存の絵ごと使うなら `play` を呼ぶ。CLI は既存の音源を解決し、必要な声が見つからなければエラーを返す。

Edit の cuts に名前、編集ファイルからの相対パス、使うコマ数を並べる。素材内の開始コマ offset と候補 take は任意。同じ寸法と fps の Film と台本を使える。入れ子の編集リストには対応しない。撮影では指定区間に必要な素材を順に読み、検査時は全カットを準備する。音のある素材は全体の合成結果から区間を切り出す。コマ n の境界は `floor(n × 48000 / fps)` 番目のサンプル。音声はステレオで、無音のカットも尺を保つ。

`--cache` は再現可能な作品にだけ付ける。生成されたコードと同梱素材の内容、候補、寸法、実行環境ごとに圧縮前の画素を可逆圧縮し、観測値と一緒にコマ単位で保存する。中断後は同じ命令で再開する。変更した依存を含む素材は描き直す。音の合成と動画の符号化は毎回行う。時刻や環境による外部の状態が絵に影響する場合は `--cache` を外す。`verification-reports/film/.cache/` に保存し、掃除（`bun scripts/clean.ts --yes`）をするまで残る。

## 検査と結果

`verification-reports/film/<作品>/<実行番号>/` に WebP、MP4、`report.json` が入る。進捗は標準エラー、`--json` なら標準出力に報告を返す。終了コードでも成否が分かる。ffprobe で動画形式、寸法、尺、コマ数、音声を照合し、全編を復号した後で完成名にする。

報告の replay は引数の配列。作業中のソースを使うので、新しい版から過去の絵を完全に再現できるとは限らない。sources はビルドした内容のハッシュと所要時間、metrics は準備・描画・圧縮転送・再利用の集計。peakRssBytes はコマを読む際に観測した Bun プロセスの常駐メモリー最大値で、ブラウザーや GPU は含まない。`images` は原画ごとの時刻、元のカットとコマ、描画回数、三角形数、状態を持つ。失敗時は stage、error と該当する frame を見る。

Bun 側の入口は [runFilm](../scripts/film/run.ts)。繰り返し観測する場合は [openFilm](../scripts/film/session.ts) で開き、`try / finally` で `dispose` する。[ブラウザー試験](../browser/film-page.ts) が直接描画と通し描画、音、差分出力の比較例。`bun run test:browser browser/film.spec.ts` で実行できる。
