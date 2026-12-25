---
name: film-debug
description: 作品の読み込みや出力が失敗する、黒い、途中から変わる、描画が遅い場合に原因を絞るために使う。
---

# 同じ条件を小さく再現する

`report.json` の stage、frame、error、replay を調べる。`bun run film validate examples/film/cup/main.ts` で実行環境を分けて調べ、対象の作品でも同じ検査をする。素材は元ファイルに対する相対パスと大文字小文字を確認する。シェーダーは `frame` を撮るときに初めてコンパイルされることがある。

`--cache` を外して該当コマを再現し、前後を含む一覧と比べる。`sources` のビルドと読み込み、`metrics` の準備、最初の1枚、画素転送、各画像の calls、triangles を見る。初回のシェーダー準備と定常時を分ける。必要なら `browser/film-page.ts` のように同じ環境の圧縮前画素を比較する。
