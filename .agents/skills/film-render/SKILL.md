---
name: film-render
description: 試写、指定区間、本番の MP4 を出力し、検査結果や中断後の再開を確かめるときに使う。
---

# 完成ファイルを検査する

`bun run film guide` で動画環境を確認する。`bun run film preview examples/film/edit/main.ts --from 1 --to 3` で境界を試写し、`bun run film render examples/film/edit/main.ts --cache` で本番を出す。MP4 は縦横とも偶数。既定の試写は半分の寸法で、fps は変えない。

再現可能な素材だけ `--cache` を使う。中断後も同じ命令で再開する。依存が追えないときは外す。`report.json` の drawn、reused、video、files を調べる。完成時には ffprobe の照合と全編の復号が済む。冒頭、つなぎ、終端も絵で確認し、出力先の MP4 と原本を返す。
