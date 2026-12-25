---
name: film-camera
description: 構図、寄り、レンズの画角、追従、画面上の人物位置を調整するときに使う。
---

# カメラを置いて比べる

`examples/film/cup/main.ts` の PerspectiveCamera は縦画角を度で受け取る。`width / height` で縦横比を合わせ、near と far を必要な奥行きに寄せる。画角を変更したら `updateProjectionMatrix()` を呼ぶ。

`works/autumn-train/main.ts` は振り向きが終わった後に位置と注視点を移す。寄りの開始、中間、終端で `inspect` を使う。`film/cast.ts` の頭と両眼の x、y は画面左上が0、右下が1。輪郭や遮蔽は WebP を開いて確かめる。頭上の余白、鼻と背景の縦線の重なりも見る。
