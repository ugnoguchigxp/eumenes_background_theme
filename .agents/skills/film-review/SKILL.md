---
name: film-review
description: 静止画、候補、動き、観測値の比較から修正箇所を絞り、結果を再確認するときに使う。
---

# 絵から修正箇所に戻る

`bun run film contact works/autumn-train/main.ts --every 1 --last --width 960` で構図の変化を見渡す。気になる秒の前後は `--at 6.7,6.8,6.9` で同じ寸法に揃える。候補は行、時刻は列。ラベルの無い原寸の各 WebP も残る。

`report.json` の source、cut、localFrame、take から元のカットに戻る。`inspect` の指定と測った値を区別する。隠れた割合や貫通が未取得なら別角度や断面を撮る。静止画が合ったら `preview` で勢いと継ぎ目を見て、採用した候補を作品の既定値に戻す。
