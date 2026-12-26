# モデルと絵の作り元

背景に出る生き物などを、式から作り直すためのスクリプトです。鳥と海の生き物は、2026-12-23に別のリポジトリ（web-blender）の git に入っていない作業フォルダから移しました。AIメイドさん・執事・操縦席の作り元は、Eumenes の `models/avatars/` にあります。

| 場所 | 作る物 | 作り直し方 |
| --- | --- | --- |
| [`creatures/`](creatures/GUIDE.md) | 海の動物・サンゴ・海綿・クジラの骨50点と、海草の絵（`src/parts/creatures/assets/`） | `bun creatures/make.ts <ID>…`、海草は `bun creatures/plants_webp.ts` |
| [`birds/`](birds/README.md) | 鳥7種（使っているのは飛ぶ5種。`src/parts/birds/assets/`） | `bun birds/make.ts [ID…]` |
| [`ai-lab/`](ai-lab/README.md) | AI研究室の部屋の原本 `AI-Lab-LowPoly.blend`（Blender 5.3.1）と、その書き出し。テーマ「AI研究室」は2026-12-24に外したので、**いまはどの画面でも使っていない**。部屋を作り直すときのために残している | `ai-lab/README.md` |
| `megacity/` | 巨大都市の通りの小物 | `make.ts` の先頭 |
| `steamtown/` | 石造りの古い町の小物13点（`src/parts/steamtown/assets/`） | `make.ts` の先頭 |
| `ringtown/` | 宇宙ステーションの小物20点（野菜4種、蔓、低木と花、藻の培養塔、台車、灯籠、検査の門、組み立て中のモーター、寝台、ポンプ、案内の端末、消火器の箱、水槽の岩、展示の模型3種。`src/parts/ringtown/assets/`。1点 16,000 バイトまで） | `make.ts` の先頭 |
| `craft/` | 宇宙旅行の小惑星4点と砕けた月（`src/parts/craft/assets/`。1点 22,000 バイト、砕けた月だけ 40,000 バイトまで） | `make.ts` の先頭 |
| [`garden/`](garden/GUIDE.md) | 散歩の「日本庭園」の小物28点（景石、灯籠、手水鉢、瓦、竹の道具、藁の飾り、鯉など。`src/parts/garden/assets/`。1点 5,000 バイトまで。画面で使っているのは、景石・沓脱石・草履・手水鉢・柄杓・灯籠・鬼瓦・鯉の19点） | `make.ts` の先頭。確認の写真は `look.ts` の先頭 |
| `household/` | 「小人の散歩」の家の物293品303点（食器、調理道具、玄関の物、布もの、文具、おもちゃ、庭の道具と、家具、家電、建具、食べ物、草木。名前の頭は品目の番号、開いた形と畳んだ形などは別の点。`src/parts/household/assets/`。画面で使っているのは約290点。シアターの台所と小道具も、同じファイルを使う）。実寸で、1点 5,000 バイトを目指し、超える物は `specs.ts` に上限を書く | `make.ts` の先頭。確認の写真は `look.ts` の先頭 |
| [`people/`](people/README.md) | 人の作り手。顔・体型・髪・服・表情・姿勢を数値と型で決めて、セル調の1人を作る。命令1つで、骨と動き（待機・歩き）の入った GLB を書き出す。つまみで作る画面と、確認の一覧の絵もある | `people/README.md` |
| `mont/` | テーマ「モンサンミッシェル」の島の外（`src/themes/mont/assets/island.glb.gz`。600,000 バイトまで）、近くで見る通り（`street.glb.gz`）、修道院の部屋（`rooms.glb.gz`）。3つで 1,900,000 バイトまで。GLB を gzip で詰めた物で、テーマが読むときにほどく。フランス国土地理院の測量を初めの1回だけ取り、Blender で組み、光を焼き、道順と見える組を調べ、測量と比べた差を出す。全部で約3分 | `bun scripts/mont/make.ts`。光を焼かずに形だけなら `sketch`（約25秒）、比べるだけなら `check`、見るページを1つの HTML にするのは `page`（`verification-reports/mont/mont.html`） |
| `stage-props/` | シアターの小道具のうち、Blender で作る32種47点（飾り箱3、どくろ、絵姿2、天秤の台、自転車、暖房器とカップ、文字を送る機械、解答台2、ぜんまいの鍵、ごちそうの食卓2、首飾り、大蛇の首3、斬れる寝首、大蛇の尾、くし、箸、手押しの警笛、速度計2、電卓、ふわふわを貼るロボット3、ふわふわのマット、港の模型2、旅客機2、毛だらけの犬、ストーブと猫4、[電話7種](../docs/play.md#blender-で作る小道具)。`src/props/modelled/assets/`。電話は1点 10,000 バイト、ほかは 90,000 バイトまで）。絵姿の元の絵は `pictures.ts` が、舞台の人の顔から描く。車を引くヤギ2頭だけは、`animals/` の素体から `goats.ts` が作る（`src/props/goats/assets/`、100,000 バイトまで）。走り方は書き出さず、描くときに進んだ距離から計算する（`src/props/goats/gait.ts`） | `bun scripts/stage-props/make.ts [名前…]`。ヤギは `bun scripts/stage-props/goats.ts`（先に [animals の手順1と2](animals/README.md#コマンド)）。確認の絵は `bun scripts/stage-props/look.ts [小道具…]`（`verification-reports/stage-props/look.webp`）。旅客機の塗りを値で試すのは `bun scripts/stage-props/livery.ts page`（[説明](../docs/play.md#旅客機の塗り)） |
| `logistics/` | Kakudo の物流の画面へ渡すモデル（`models/logistics/`）。フォークリフト、荷を載せたパレット、棚の柱の枠と梁。フォークリフトは Blender で作り、`forklift.blend` を隣に置く。部品の名前、親子、回転の中心は[設計書](../spec/logistics-sim-2026-12-25.md)の3章 | `make.ts` の先頭 |
| `hangar/` | 整備ドックの機体31点（`build.py`）と小物16点（`goods.py`。砲塔、操作卓、椅子、固定具、ホース、台車、扉、制御盤など）、廃棄所の14点（`wrecks.py`。座った機体、残骸、くず鉄の山、塊、クレーンの爪）（`src/parts/hangar/assets/`。1点 40,000 バイトまで）。機体を組み上げた1体は `machine.blend`（形は `machine.py` と同じ。色は付いていない） | `make.ts` の先頭 |

`steamtown/`・`ringtown/`・`craft/`・`garden/` は、作って、詰めて、寸法と大きさを確かめる所を [`props.ts`](props.ts) で共用します。

どの作り元の物にも使える道具が2つと、組み合わせから1点を作る道具が1つ、物を作る関数から1点を作る道具が1つ、街区を作る道具が1つ、マンハッタン全島を作って見る道具が1つあります。どれも Blender とサーバーは要りません。

| 命令 | すること | 出す所（git の対象外） |
| --- | --- | --- |
| `bun scripts/clean.ts [フォルダ…] [--yes] [--downloads]` | 作り直せる物をまとめて消す。何も付けなければ、消える物と残す物の大きさを出すだけで、`--yes` で消す。`--downloads` で、取り寄せた元データも消す。フォルダは `verification-reports/` の中の名前。git にある物、git に無い `.blend`、できあがったエピソード（`play.html`）、`KEEP.md` のあるフォルダは消さない（[決まり](../AGENTS.md#作った物の置き場所)） | 画面 |
| `bun scripts/look.ts <部品・部品/名前・GLB の場所>…` | 1点を1枚に撮る。まわりから、線、1.7 m の人の横、中くらいと遠くの形。裏から見えた面はマゼンタ。何点も渡すと一覧の絵も出る。素材番号だけを持つ小物は、どの系統でも町の模様で描くので、庭の本当の見え方は `garden/look.ts` で見る | `verification-reports/models/look/` |
| `bun scripts/bake.ts <部品・部品/名前>… [--detail=<0.25〜1>] [--draft]` | `town`・`steamtown`・`ringtown`・`craft`・`hangar` の、近くで見る形を、普通の材質の GLB にする。シェーダーが描く模様は絵に焼く。絵の細かさは `--detail` で選ぶ。何も付けなければ縦横が半分の 0.5（1点平均 238 KB）。近くで見る物は 1（平均 669 KB）、遠くに置く物や数の多い物は 0.25（平均 140 KB）まで。`--detail` も `--draft` も付けない物が完成品として git に残る。元のシェーダーとの色の差などが線を外れた物は `faulty/` に分ける。町が塗り分ける所は灰緑で塗る。模様は町の物で、テーマが後から足す物（機体の肩の印と錆など）は入らない | 完成品は `models/<部品>/`（git に載せる）、ほかと写真は `verification-reports/models/standard/` |
| `bun scripts/recipe.ts [名前] [--<値>=<数>]… [--seed=<整数>] [--detail=<0.25〜1>] [--draft]` | レシピ（`recipes/`）から1点を作り、普通の材質の GLB 1つと、撮った絵1枚にする。名前を付けなければ、あるレシピと、変えられる値の範囲を出す。`--draft` は絵を小さく、地面を粗くして手早く見る物で、`<名前>-draft` に出す。元の模様とは比べない。線やレシピの上限を外れた物は `faulty/` に分ける | 何も付けない物は `models/recipes/`（git に載せる）、ほかと写真は `verification-reports/models/recipes/` |
| `bun scripts/thing.ts [名前]…`、`bun scripts/thing.ts <名前> [--<値>=<数か言葉>]… [--seed=<整数>] [--plain]` | [物を作る関数](../docs/things.md)から1点を作り、ウェブ用に小さく詰めた GLB 1つ（10 KB 以下が目標。読む側に meshopt が要る）と、撮った絵1枚にする。名前を付けなければ、ある物と、変えられる値の範囲を出す。値を付けなければ、値ごとの両端と、開いた形を並べた絵（`<名前>-range.webp`）も出す。材料は色・粗さ・金属だけ。床の柄と、色が移り変わる部品だけは、小さな WebP を持つ。動く所は節になり、回る軸と角度は `extras` にある。`--plain` は、Blender などどのソフトでも読める、詰めない GLB を出す（`<名前>-plain`）。検査に落ちた物は `faulty/` に分ける | 値を付けない物は `models/things/`（git に載せる）、ほかと写真は `verification-reports/models/things/` |
| `bun scripts/letters.ts` | [板書の字](../docs/algorithms.md#手で書いた字algorithmswriting)の画の中心線を、公開フォント2つ（版と印を固定して取り寄せる）から作り直す | `src/parts/writing/assets/*.bin` |
| `bun scripts/typefaces.ts` | [立体の文字](../docs/things.md#立体の文字)の書体の輪郭と字の間を、公開フォント12個（版と印を固定して取り寄せる）から作り直す。フォントは `verification-reports/typefaces/` に取り置く | `src/things/kit/typefaces.ts` |
| `bun scripts/things/keep.ts [名前…]` | 物を作る関数の全部を、ふつうの値で、ウェブ用に詰めた GLB にする。写真は撮らないので、全部で30秒ほど。無くなった物の GLB は消す | `models/things/`（git に載せる） |
| `bun scripts/floor.ts [page・values・time・種類]… [--<値>=<数か言葉>]… [--seed=<整数>]` | [床と敷物](../docs/things.md#床と敷物)を、毛・柄・水まで描いて撮る。何も付けなければ31種を1枚に、種類を付けると遠くと近くから。`values` は値の両端、`page` は値を手で動かすページ（サーバー無しで開ける1つの HTML）、`time` は Full HD の1枚を描く時間 | `verification-reports/floors/` |
| `bun scripts/room.ts [page・様式・計画.json]… [--<値>=<数か言葉>]… [--seed=<整数>] [--hour=<時刻>] [--glb]` | [値から作る部屋](../docs/rooms.md)を試す。何も付けなければ、値の範囲と、様式ごとのふつうの値を出す。`page` は、値を手で動かすページ。サーバー無しで開ける。様式だけなら、昼・夕方・夜・上からの絵 | `verification-reports/interior/` |
| `bun scripts/cabin.ts [page・乗り物・計画.json] [様式]… [--<値>=<数か言葉>]… [--seed=<整数>] [--hour=<時刻>] [--weather=<天気>] [--view=<見る場所>] [--glb]` | [値から作る乗り物の室内](../docs/cabins.md)（飛行機・電車・貨車）を試す。何も付けなければ、値の範囲と、様式ごとのふつうの値を出す。`page` は、値を手で動かすページ。サーバー無しで開ける。乗り物だけなら、全部の様式の絵 | `verification-reports/cabins/` |
| `bun scripts/ground.ts [page・舞台の名前]… [--<値>=<数か言葉>]… [--time=<時刻>] [--weather=<天気>] [--shot=<見る場所>] [--plan]` | [値から作る屋外の広場と水辺](../docs/grounds.md)を試す。何も付けなければ、19種と値の範囲を出す。`page` は、値を手で動かすページ。サーバー無しで開ける。名前だけなら、朝・昼・夕方・夜・雨・雪の絵。`--plan` は、何がどこに立つかを JSON で | `verification-reports/grounds/` |
| `bun scripts/horses.ts [page・look <並べ方>…] [--<値>=<数か言葉>]…` | [値から作る馬](../docs/horses.md)を試す。何も付けなければ値の一覧を出す。`page` は、値と動きを手で選ぶページ。サーバー無しで開ける。`look` は、品種・毛色・馬具・動きなどを並べた絵（`--breed=draft` のように、値を選べる） | `verification-reports/horses/` |
| `bun scripts/station.ts [page・eight・one・views] [--<値>=<数か言葉>]… [--stage=<舞台>] [--shot=<見る場所>] [--time=<時刻>] [--weather=<天気>] [--plan]` | [値から作る駅](../docs/stations.md)を試す。何も付けなければ値の一覧を出す。`--name=夢ノ崎 --before=月見台` のように駅名も書ける。`page` は、値を手で動かすページ。サーバー無しで開ける。`eight` は8つの様式を並べ、`one` は選んだ値の1枚、`views --from=<一覧.json>` は何枚かを並べる。`--plan` は計画も JSON で | `verification-reports/stations/` |
| `bun scripts/spell.ts [page・名前]…`、`bun scripts/spell.ts <名前> --<値>=<数か言葉>… [--seed=<整数>]` | [魔法](../docs/spells.md)を試す。何も付けなければ、ある魔法と、時刻と、変えられる値の範囲を出す。`page` は、種類・値・昼夜・時刻を手で動かすページを、サーバー無しで開ける1つの HTML にする。名前を付けると、夜と昼の移り変わりと、値の両端を並べた絵を撮る | `verification-reports/spells/` |
| `bun scripts/nyc.ts <midtown・downtown・uptown> [--long=<m>] [--seed=<整数>] [--detail=<far・middle・near>]`、`bun scripts/nyc.ts <home・office・hotel> [--width= --depth= --floors= --year=] [--seed=] [--detail=]` | 2016年の NYC の1街区か1棟（[`algorithms/nyc`](../docs/algorithms.md)）を、普通の材質の GLB 1つと、撮った絵1枚にする。絵は持たず、色は角に付く。1街区で 1.4〜3.4 MB（`far` は 0.1 MB 以下、`middle` は約 0.2 MB）。検査に落ちた物は `faulty/` に分ける。色は [`nyc/finish.ts`](nyc/finish.ts) | `verification-reports/models/nyc/` |
| `bun scripts/manhattan.ts page` | 2016年のマンハッタン全島（[`parts/manhattan`](../docs/avatar-parts.md#マンハッタン全島)）を見るページを、1つの HTML にする。サーバー無しで開ける。約 5 MB | `verification-reports/manhattan/manhattan.html` |
| `bun scripts/manhattan.ts data` | 島のファイル `src/parts/manhattan/assets/manhattan.bin` を、市と国勢調査局のデータから作り直す。元のファイル（2.5 GB）は初めの1回だけ取り、`downloads/manhattan/` に取り置く | `src/parts/manhattan/assets/` |
| `bun scripts/play.ts [作品.json 出力.html]` | 作品を、舞台・人・小道具に[演じさせる画面](../docs/play.md)を1つの HTML にする。サーバー無しで開ける。約 8 MB。音の値が書いてある作品（いまは `momotaro.json`）には、見本の音も付ける | `verification-reports/play/play.html` |
| `bun scripts/sound/sample.ts` | 桃太郎で鳴る音を、いまの音付きの画面（`play.html`）から見本として写す。音の棚（`sound/shelf.ts`）になり、`bun scripts/play.ts` と制作画面と試験が読む | `scripts/sound/samples/momotaro/` |
| `bun scripts/sound.ts <台本.json>` | どんな台本でも、1回で声を付ける。声の無い人に配役し、LARM に言わせ、MP3 と、音の付いた画面にし、聞き取らせて違う所を出す（[説明](../docs/voices.md#作品の声を作る)） | `verification-reports/sound/<ファイル名>/`。台本が `scripts/play/` にあれば、録音はその隣 |
| `bun scripts/sound.ts <作品> [名前…]` | 作品（[`sound/scores.ts`](sound/scores.ts)。桃太郎と、題材28本の全部）の声・歌・効果音・BGM を LARM の API で作り、[音の付いた画面](../spec/theater-sound-2026-12-25.md)（`play.html`）と、1つずつ聴く画面（`listen.html`）にする。頼む文章、音量、配役、割り当ては、作品ごとに `sound/<作品>.ts` へ書く（題材は [`sound/tale.ts`](sound/tale.ts) の `taleScore` で短く書く。よく頼む音の種類は [`sound/kinds.ts`](sound/kinds.ts)、何本もの題材で鳴る音は [`sound/common.ts`](sound/common.ts)。桃太郎だけ、頼む文章は [`sound/wanted.ts`](sound/wanted.ts)）。無い物だけを作り、名前を付けた物は作り直す。同じ文で頼む音がほかの作品にもうあれば、頼まずに写す。音はすべて MP3。`LARM_API_TOKEN` と `ffmpeg` が要る。番地は `LARM_BASE_URL` か、隣の `eumenes` の設定から読む。録音がそろっていれば LARM は要らず、1本約6秒で画面を作り直せる | 録音は台本の隣の `play/tales/<作品>/`（git に載せる）、画面は `verification-reports/sound/` |
| `bun scripts/sound/catalog.ts` | LARM の声の目録（`theater-ja`）を取り直す。配役の決まりは[配役と台詞の声](../docs/voices.md) | `scripts/sound/theater-voices.json` |
| `bun scripts/sound/check.ts <作品> [hear [何番目から]\|reads]` | 作った音を、耳を使わずに確かめる。全編を1度描き、混ぜたときの最大の大きさと割れ、声がほかの音より何 dB 大きいか、長い無言、場面より先に終わる BGM、効果音と重なる言葉を出す。`hear` は、声を LARM に聞き取らせて台本と比べる。`reads` は、声が台本のとおりに読んだかを音で判定し、読み違い・抜け・途中切れ・速さの外れと、読みが2つある漢字だけを出す（[説明](../docs/voices.md)） | 画面 |
| `bun scripts/sound/like.ts <作品> [名前…]` | 効果音と合図の曲が、頼んだ言葉の音に聞こえるかを、耳を使わずに確かめる。頼んだ文の最初のコンマまでを、ほかの音の文や、ありがちな間違いと比べ、近い物が多ければ `✗` を付けて、何に聞こえるかを出す。比べるモデル（CLAP、620 MB）は初めの1回だけ取り、`downloads/clap/` に取り置く。`python3` に numpy・torch・transformers が、ほかに `ffmpeg` が要る | 画面 |
| `bun scripts/play/stills.ts <作品> [--quiet] [いつ…]` | 作品の1瞬ずつを大きく描いた絵。12枚で1枚にする。「いつ」は、秒（`92.5`）か、出来事の言葉とそこからの秒（`"open ring+1.5"`、`"「機械！+0.5"`）。書かなければ、全部の拍の真ん中。ふつうは音の付いた画面から描き、`--quiet` を付けると、いまの台本から音なしで描く | 作品の音と同じ所の `stills-<番号>.webp` |
| `bun scripts/play/shore.ts [<時刻>-<見る場所>…・steps・check]` | 作品の舞台「川辺」に人を立たせた絵。時刻と見る場所ごと、光を1段ずつ足した比較、1枚の時間 | `verification-reports/play/` |
| `bun scripts/play/acting/look.ts [名前…]` | 人の演技（歩く・拾う・運ぶ・置く・話す）を並べた絵 | `verification-reports/play/` |
| `bun scripts/write.ts "<頼み>" [--work=作品.json]`、`bun scripts/write.ts measure` | LLM（`claude` 命令）に作品を書かせるか直させ、検査を通す。`measure` は98の頼みで、通った割合・時間・トークン数を測る | 画面、`verification-reports/play/` |
| `bun scripts/judge.ts rules・pictures・broken・words・camera・marks [--from=測った結果か、作品1つの .json] [--only=名前,…]` | 書かせた作品の良さを測る。`rules` は規則（無言の長さ、顔の大きさ、ほかの作品と似ている割合など）、`pictures` は組ごとの絵の一覧、`broken` は一覧から2つのモデルが別々に見つけた壊れ。`camera` は、`--from` の作品1つの、場面ごとの撮り方の並びと、カメラが付いていけなかった歩きとその理由、人や物の後ろに隠れる人、置いた物を通り抜けて歩く人、だれも話さない5秒を超える所を、絵を描かずに出す。`marks` は、作品の舞台ごとの立ち位置と、離れた2つの間の長さ・歩く秒・その間に言える字数を出す。`pictures` に `--scene=<場面>,<場面>`（と `--every=秒`）を付けると、その場面だけを、1秒ごとに1枚ずつ並べる。`words` は、`--from` の作品1つのせりふ・動き・黒板の文だけを順に出す（筋の確かめ用。小物を作る前の台本でも出る） | `verification-reports/judge/` |

### レシピ

1点は `recipes/<名前>.ts` の1ファイルです。値の表（ふつうの値、下限、上限）、上限（重さと面の数）、作り方を書きます。いまあるのは小島（`islet`）だけです（`--stage` は桟橋の長さで、水が足りない所ではそれより短くなります）。形は `src/algorithms/` と部品が作ります。模様は部品のシェーダーから取りますが、砂と水だけは、合う物が部品に無いので `models/skins/ground.ts` で書いています。使える手は [`models/kit.ts`](models/kit.ts) にあります。

| 手 | 置く物 | 模様 |
| --- | --- | --- |
| `land(地形, { sea, seed })` | 丸く切った土地。水際から砂、その上に草。まわりに水。返る物で、岩を散らす（`strewn`）、地面の上の場所を聞く（`at`）、岸を探す（`shore`） | 継ぎ目のない1枚を実寸で敷き詰める。砂 2.5 m・草 2.2 m・岩 2 m の四方で1枚 |
| `rocks(岩)` | `src/parts/rocks/scatter.ts` で置いた岩 | 同じ |
| `tree(種類, 場所, 種, 向き)` | `src/parts/trees` の木 | 樹皮は敷き詰め、葉は1枚にまとめた絵 |
| `built(造り物)` | `src/algorithms/works` で組んだ物 | 1点ごとに広げて焼く |

模様の側は `models/skins/` にあり、1種類が1ファイルです。

検査で落ちた GLB は `src/parts/` に入りません（`town`・`steamtown`・`ringtown`・`craft`・`garden` は1点ずつ、`hangar` は全部まとめて）。落ちた物は作業フォルダに残り、場所が表示されるので、`look.ts` に渡せば見られます。共通の検査は [`models/check.ts`](models/check.ts) です。

`creatures/`・`birds/`・`hangar/`・`household/`・`mont/` は [`workshop.ts`](workshop.ts) を通して Blender を動かします。ほかの作り元と `blender.ts` も、同じ順番待ち（`blenderTurn`）に並びます。

- **このMacで同時に動く Blender は2つまで。** 空きが出るまで待ち、メモリーか時間の上限を超えたら止めます。`verification-reports/models/STOP` という名前のファイルを置くと、起動しなくなります。
- 途中の物（圧縮前の GLB、作業中の `.blend`、確認の写真）は作業フォルダ `verification-reports/models/<birds・creatures・hangar・household>/` に出ます。git の対象外で、消してもかまいません。
- 仕上がったモデルの最終の `.blend` だけは、作り元のフォルダ（`creatures/` など）の直下に置いて git に残します。
- 上限に収まった物だけが部品の `assets/` へ写ります。見て悪ければ、git で前の物に戻せます。

2026-12-23に全部を作り直して確かめました。50点のうち42点・海草の絵・鳥5種は、使っているファイルと1バイトも違いません。小さい魚8点（`sardine` `lanternfish` `reef-fish-1`〜`3` `bream` `rattail` `tuna`）は、作った後で共用の道具を直したため、色の絵だけがわずかに変わります（並べて見分けがつかない差）。使っているファイルは元のままです。
