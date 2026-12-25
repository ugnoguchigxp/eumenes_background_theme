# 座面と足元

`src/play/seats.ts` で立ち位置から座面までの後退量 back と座面高 high を確認する。`works/autumn-train/main.ts` では立ち位置の Z が0.36、座面中心が0、高さが0.44。`scripts/play/acting/sitting.ts` の足の置き方を体格ごとに見る。

側面から腰、膝、かかとと床を同時に撮る。段差があれば groundAt の座標と床面を合わせる。座面が高く足が届かない場合は、足を引き伸ばさず足置きや座面の位置を検討する。
