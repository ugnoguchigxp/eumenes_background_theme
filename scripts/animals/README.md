# 4足動物の作り手（パラメトリック生成）

犬・狼・猫などの食肉目14種と偶蹄目3種を、2系統の素体と共通の骨格45本から作ります。Blender で四角面の素体を細分割し、種ごとの差と体形の変化量を保存します。TypeScript で体格を決め、鼻と口を顔の表面に合わせます。羊毛とたてがみは体表を膨らませ、角・口ひげ・あごひげなどは部品として加えます。[初版の設計](../../spec/parametric-quadrupeds-2026-12-26.md)と[造形と接地の検証](../../spec/animals-shape-2026-12-26.md)に詳しく記録しています。

## 座標系規約
- 単位：メートル
- `+X`：動物の左、`+Y`：上（足裏最小値 `y = 0`）、`+Z`：前（鼻先方向）

## コマンド

```sh
# 1. Blender で2系統ベースメッシュとプロトタイプを生成（必ず scripts/blender.ts 経由）
bun scripts/blender.ts --factory-startup --python-exit-code 1 --python scripts/animals/build/make_bases.py -- verification-reports/animals/raw

# 2. Int16 量子化残差・解剖学座標を animals.bin にパック（決定論・バイト一致）
bun scripts/animals.ts reduce

# 3. 1体を Web 向け軽量 GLB（約68〜81 KiB、meshopt 圧縮・読む側に MeshoptDecoder が要る）に書き出し（--plain で通常 glTF・meshopt と輪郭線無し）
bun scripts/animals.ts make --species shiba --seed 12 --out verification-reports/animals/shiba.glb

# 4. 確認用一覧シートを撮影（verification-reports/animals/*.webp）
bun scripts/animals.ts look

# 5. 単一ファイル制作画面 creator.html を生成（サーバー不要・JSON 保存/読込対応）
bun scripts/animals.ts creator

# 6. 無作為 1,000 体検査（check とは分離）
bun scripts/animals.ts check-many 1000

# 7. GLB 書き出し＋gltf-validator（nonRoot=0 強制）＋GLTFLoader 読み戻し足滑り（<0.5%）＋30体 FPS 計測
bun scripts/animals.ts verify-glb
```

## 対象17種
- **食肉目（14種）**: `wolf`, `shiba`, `husky`, `dachshund`, `corgi`, `chihuahua`, `bulldog`, `greyhound`, `retriever`, `golden`, `poodle`, `cat`, `tiger`, `lion`
- **偶蹄目（3種）**: `deer`, `goat`, `sheep`

同一系統内のみ `between(a, b, t)` / `mixWith` で連続ブレンド可能。別系統の混血は `understood()` / `settled()` で拒否されます。

## ゴールデン・レトリーバーと長毛

制作画面の「ゴールデン・レトリーバー」から、毛色見本で標準、淡色、濃色を選べます。主色と副色だけが切り替わります。「レトリバー」も従来の名前で選べます。どの動物も「毛の種類」を長毛にすると、胸、腹、脚の後ろ、尾に毛の厚みと流れがつきます。襟毛と尾の毛量は個別に変えられます。

- 生成には `{ species: "golden", seed: 12, sex: 0.6 }` を使います。ほかの動物は `coat: { kind: "long" }` で長毛にできます。
- 手順2まで済ませ、`bun scripts/animals.ts look golden` で2種類のレトリバーを同じ3方向から確認できます。全種の一覧は `lineup-17.webp` です。
- `bun run film render works/golden/main.ts` で歩行から減速、停止、振り向き、首を傾げる様子までを7秒の無音映像にします。1920×1080、毎秒60コマです。停止までの足運びと呼びかけへの反応は短編用です。

## 犬の気分

制作画面で犬かオオカミを選ぶと「犬の気分」が表示されます。ボタンで動きを選び、強さを0〜100%で変えられます。「動作・ポーズ」を押すと基本の動きに戻ります。

| 選択 | クリップ名 | 動き |
| --- | --- | --- |
| 喜・うきうき | `joy` | 胸を弾ませ、手首を折って前足を高く上げる |
| 怒・むすっ | `anger` | 尾を高く保ち、首を前へ突き出して小さく踏み込む |
| 哀・しょんぼり | `sadness` | 耳と尾を下げ、うつむいてゆっくり歩く |
| 楽・遊ぼう | `play` | 前足を伸ばして腰を高く保ち、胸を二度沈めて尾を振る |

「GLB 書出（基本6＋気分4）」で、今の強さを4動作すべてに適用して書き出します。通常のGLBは従来の6動作です。まぶたと口角の変化は制作画面と映像で描きます。JSONに保存するのは個体の設定です。

映像には `buildMoodMotion(animal, "joy", 0.8)` のように強さを0〜1で渡し、`at(秒)` で姿勢を取り出します。足を地面に合わせるには、前進方向に毎秒 `speed` メートル移動させます。`play` はその場で繰り返します。

```sh
# 「呼んだ？」ごきげん版
bun run film render works/golden/main.ts --take prance
# 同じゴールデンの喜怒哀楽を4分割で比較
bun run film render works/golden/main.ts --take moods
```

## 姿勢と検査

- 基本のGLBには待機、歩行、速歩、走行、座り、草を食べる動作の6本を入れます。伏せは制作画面で `lie` を選びます。静止画には `pose: "lie"`、映像には `buildLieMotion` を使えます。鹿・ヤギ・羊の座りは伏せと同じ姿勢です。
- 歩行では体格と前脚の長さで歩幅を決めます。肩甲骨、背骨、骨盤を動かした後で脚を接地点に合わせます。ゴールデンの短編では `walkDistance` と `walkPose` に同じ歩行周期と停止時点を渡し、着地済みの足を床に残したまま最後の歩幅を詰めます。
- `verify-glb` は17種を Chromium で読み戻します。歩行の1周期を128等分し、前後左右の各足について、着地から離地までの81点を調べます。前進速度を足して床に対する位置を復元し、着地点からの水平移動と床からの高さを肩高比で検査します。測定対象の骨、歩行クリップ、正の速度がそろわない場合は失敗します。
- 座るときは骨盤から胸までの背骨を曲げ、尻と尾の下面に合わせて高さを決めます。顔のつまみは、配合後の顔の長さや下顎の厚さに応じて調整量が変わります。
- 映像は1024×1024、制作画面とGLBは512×512の毛柄を使います。映像の `poseAt` の第5引数は目を閉じる量（0で開き、1で閉じる）、第6引数は目線の移動量（左、上の順に各−1〜1）です。GLBの6動作には含みません。
- 映像と制作画面では曲げた肩と腰の表面をならします。GLB はスキニングだけで再生するので、肩や脚の折れ方に差があります。足滑りの数値は歩行中の足先の骨が対象です。速歩・走行や姿勢間の移り変わりは含みません。
- `animals.bin` と制作画面、GLB、確認画像は `verification-reports/animals/` に出ます。初回と掃除の後は上の手順1、2から再生成してください。素体の定義を変えたときも両方の手順を行い、古い生成データを更新してください。
- 短編「縁側の日だまり」は手順2の後、`bun run film render works/veranda-nap/main.ts` で生成できます。映像と検査結果の出力先は `verification-reports/film/veranda-nap/` です。
