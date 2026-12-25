---
name: film-start
description: TypeScript で新しい3D映像を作り始めるとき、既存の作品を引き継いで最初の1枚を確かめるときに使う。
---

# 最初のカットを撮る

リポジトリの根で `bun run film guide` を実行し、Chromium と動画用の道具を確認する。依存が無い環境では `bun install --frozen-lockfile`、ブラウザーが無ければ `bun x playwright install chromium` を使う。静止画には FFmpeg は要らない。

1. 新作は `works/<作品名>/main.ts` に置く。既存の入口があれば原本と前の報告を読む。空の作品なら `examples/film/cup/main.ts` を写し、相対 import の先頭を `../../../` から `../../` に直す。型は `film/types.ts`。
2. `bun run film validate examples/film/cup/main.ts` の引数を原本に替えて実行する。`bun run film frame examples/film/cup/main.ts --at 1.5` で WebP を開く。
3. 画角か注視点を1つ変え、同じ秒を撮る。`bun run film contact examples/film/cup/main.ts --at 0,1.5 --last` で全体を見て、`bun run film preview examples/film/cup/main.ts --from 1 --to 2` で動きを見る。
4. `bun run film render examples/film/cup/main.ts` で完成を検査し、MP4 と変更した原本、残る問題を返す。出力先は実行ごとに変わる。素材探しは film-assets、動きの実装は film-animation、失敗は film-debug を開く。
