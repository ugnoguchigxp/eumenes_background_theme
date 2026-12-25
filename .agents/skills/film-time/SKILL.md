---
name: film-time
description: 秒とコマを対応させ、区間、繰り返し、逆再生、途中からの再現性や乱数を扱うときに使う。
---

# 時刻を決める

`scripts/film/clock.ts` で境界を確認する。`bun run film frame works/autumn-train/main.ts --at 7.5` は225番を描く。末尾は `--last`。30 fps の5〜10秒は150番から299番まで。試写中も最初の time は5。編集リストでは `localFrame` が素材内のコマになる。

速度を変えるなら `(time - start) * speed`、逆方向なら素材の最終コマから引く。周期は `film/animation.ts` の `loop` を使う。材質の乱数は `src/algorithms/random.ts` の `randomOf(seed, objectNumber)` で個別に作る。描画順で変わる処理があれば film-animation の固定刻みを使い、直接描いた1枚と通しの同じコマを比べる。
