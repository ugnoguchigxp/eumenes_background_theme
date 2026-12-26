# 4足動物の作り手（パラメトリック生成）

食肉目（犬種10種・猫・虎・ライオン）と偶蹄目（鹿・ヤギ・羊）の計16種を、自前2系統ベースメッシュ＋共通45本リグ＋アフィン骨格連動変形＋差し替え部位（角・たてがみ・襟毛・羊毛・あごひげ・尾毛・ひげ）＋解剖学座標ベースの毛柄ペイント＋脚長適応歩容で生成します。設計と経緯は [`spec/parametric-quadrupeds-2026-12-26.md`](../../spec/parametric-quadrupeds-2026-12-26.md) にあります。

## 座標系規約
- 単位：メートル
- `+X`：動物の左、`+Y`：上（足裏最小値 `y = 0`）、`+Z`：前（鼻先方向）

## コマンド

```sh
# 1. Blender で2系統ベースメッシュとプロトタイプを生成（必ず scripts/blender.ts 経由）
bun scripts/blender.ts --factory-startup --python scripts/animals/build/make_bases.py -- verification-reports/animals/raw

# 2. Int16 量子化残差・解剖学座標を animals.bin にパック（決定論・バイト一致）
bun scripts/animals.ts reduce

# 3. 1体を Web 向け軽量 GLB（約52〜67 KB、meshopt 圧縮・読む側に MeshoptDecoder が要る）に書き出し（--plain で通常 glTF・圧縮/輪郭線無し）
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

## 対象16種
- **食肉目（13種）**: `wolf`, `shiba`, `husky`, `dachshund`, `corgi`, `chihuahua`, `bulldog`, `greyhound`, `retriever`, `poodle`, `cat`, `tiger`, `lion`
- **偶蹄目（3種）**: `deer`, `goat`, `sheep`

同一系統内のみ `between(a, b, t)` / `mixWith` で連続ブレンド可能。別系統の混血は `understood()` / `settled()` で拒否されます。

## 現状の置き場所と制限
- `animals.bin` は現行 `test/kept-files.test.ts` の `.bin` 許可規則を変更しないため、**`verification-reports/animals/animals.bin`** に置いて動作させています（`AGENTS.md` 改訂後に `scripts/animals/animals.bin` へ昇格可能）。
- 形状生成は純 TypeScript（平均 3〜5 ms）、毛柄描画・WebP 化・GLB 書き出しは Playwright ヘッドレス Chromium 経由です。
- 顔面の造形（口元ライン・まぶた・肉球の個別指分離）や被毛シェル（ライオンのたてがみ・羊の羊毛）はまだ簡易なプロトタイプ品質で、今後の仕上げ（Fable / Astra 等）で強化する余地があります。
