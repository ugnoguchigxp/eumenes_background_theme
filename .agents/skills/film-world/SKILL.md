---
name: film-world
description: 舞台や車内と屋外の景色を組み合わせ、縮尺、足場、視差、光の整合をとるときに使う。
---

# 撮影する場所を決める

`bun run film catalog railway` と `docs/places.md` で使える場所の入力を読む。場所に渡す目の高さ、時刻、移動距離を決める。舞台を切り出す処理は `src/stages/cut.ts`。尺の途中から直接描いて景色の配置を比べる。

独自の車内は `works/autumn-train/carriage.ts`、車外は `works/autumn-train/coast.ts` を参照する。単位はメートル、上は Y。席の高さを姿勢にも渡す。カメラと人物を同じ車内に置き、車外だけに走行距離を反映する。近景と遠景の流れる速さ、地平線と窓枠の接点、手前の物の見切れを数秒ごとに見る。
