---
name: film-camera
description: 構図、寄り、レンズの画角、追従、画面上の人物位置、地震のようなカメラの揺れを調整するときに使う。
---

# カメラを置いて比べる

`examples/film/cup/main.ts` の PerspectiveCamera は縦画角を度で受け取る。`width / height` で縦横比を合わせ、near と far を必要な奥行きに寄せる。画角を変更したら `updateProjectionMatrix()` を呼ぶ。

`works/autumn-train/main.ts` は振り向きが終わった後に位置と注視点を移す。寄りの開始、中間、終端で `inspect` を使う。`film/cast.ts` の頭と両眼の x、y は画面左上が0、右下が1。輪郭や遮蔽は WebP を開いて確かめる。頭上の余白、鼻と背景の縦線の重なりも見る。

地震のように揺らすなら `film/quake.ts` の `quake` を、描く直前のカメラに通す。強さ、長さ、速さ、移動と傾きの量を指定でき、値の一覧は `docs/film.md` にある。`bun run film contact examples/film/quake/main.ts --at 2.4,2.5,2.6 --takes weak,strong,violent` で強さを比べ、速さは `preview` で見る。端に写ってはいけない物が見えたら、画角か `strength` を下げる。
