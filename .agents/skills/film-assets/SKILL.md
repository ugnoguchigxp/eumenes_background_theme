---
name: film-assets
description: 既存の小道具を探し、寸法・材質・持ち方を比べて映像に使うときに読む。形の見本と、舞台で必要な状態の違いを確認する。
---

# 小道具を探して撮る

`bun run film catalog things/mug` で実装と使用例を調べ、`bun run film sample things/mug` で形と指定値の両端を見る。実際の液面は `examples/film/cup/main.ts` で確かめる。ほかの素材も `bun run film catalog railway` のように名前を短くして探す。

`bun scripts/thing.ts` で名前と指定できる値を調べる。寸法はメートル単位。
種類の選択肢と比率は各項目の説明で確認する。

マグなら `bun scripts/thing.ts mug --high=0.09 --stuff=stoneware --drink=coffee`。
出力された `verification-reports/models/things/` の WebP で側面・上面・人物との大きさを確認する。
値の両端も比べたいときは引数を名前だけにして `mug-range.webp` を開く。

`src/things/mug.ts` の `drink` は注いだときの中身の種類を決める。
形の見本では器が空のままでもよい。液面が必要なら `src/props/made-drawn.ts` の
`drawnBy` が返す物で `turns?.(1)` を呼び、作品のカメラから液面まで見えるか確かめる。

手に持たせるときは `src/things/kit/thing.ts` の握り位置と `src/props/made.ts` の
舞台座標への変換を確認する。手と取っ手の接点を本番の姿勢でもう一度撮る。
一覧に無ければ `src/props/modelled/plans.ts` と作品内のソースも探せる。
