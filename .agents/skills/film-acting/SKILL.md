---
name: film-acting
description: 芝居、目線、表情、受け渡し、足の接地や座り方を調べ、人物の動きを直すときに使う。
---

# 芝居の崩れる瞬間を絞る

`bun run film contact works/autumn-train/main.ts --at 5,5.9,6.8,7.5,9` で視線が動く前から笑うまでを見る。`bun run film inspect works/autumn-train/main.ts --at 7.5 --json` の `images[].state` にある指定と投影結果を分けて読む。

`film/cast.ts` の `pose` は `src/play/scene.ts` の PersonNow と舞台上の目標点を受け取る。演技を新しく実装するときは film-animation と `scripts/play/acting/act.ts` で更新順を調べる。次の資料は問題がある箇所だけ開く。

- [目と首、目標点の座標系](references/gaze.md)
- [手渡しの直前と直後](references/handoff.md)
- [座面・床・つま先](references/seating.md)
