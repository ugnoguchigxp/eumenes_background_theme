# 物を作る関数

`src/things/` は、マグや机のような**名前のある物**を作る層です。1つの物が、1つの関数と1つの値の表です。

```ts
import { mug } from "@eumenes/backdrops/things/mug";

mug(); // 普通の1つ
mug({ high: 0.12, ear: "none" }, 7); // 値と種
mug.means; // 何か（1文）
mug.values; // 変えられる値の表
```

返るのは数と名前だけです。three.js も、画面も、サーバーも要りません。塗り方は、使う側が材料の名前から決めます。

## いまある物

| 物 | 値 | 動く所 |
| --- | --- | --- |
| `bed` ベッド。長い側が正面 | `wide`・`long`、`seat`（腰掛ける高さ）、`headboard`（板・丸い山形・格子・布張り・なし）、`headrise`（その高さ）、`footboard`（低い板・なし）、`posts`（なし・高い柱・天蓋）、`stands`（脚・箱・引き出し）、`bedding`（掛け布団・折り込んだ毛布・たたんだ布団・シーツだけ）、`headside`（頭の側。右・左）、`fabric`（布）、`wood` | |
| `bench` 屋外のベンチ | `wide`、`seat`（座面の高さ）、`back`（背の高さ。0 は背なし）、`frame`（鉄・木・全部が石）、`wood` | |
| `bigscreen` 大型パネル。テレビ、会議用の車輪付き、案内板、吊り下げ、多面の壁 | `inches`（1枚の対角。32〜110インチ）、`turned`（横・縦）、`across`（横の枚数。1〜5）・`rows`（縦の枚数。1〜4）、`curve`（曲がり。1÷半径 m。0 は平ら）、`stands`（テレビの脚・車輪の台・重い板の台・床までの柱形・天井から吊る棒・壁に付けるだけ）、`up`（床から画面の下までか、吊る棒の長さ）、`edge`（枠の幅）、`shows`（[映る物](#計算機と画面)）、`stuff` | |
| `bin` 屋外のゴミ箱 | `high`・`wide`、`kind`（木の桟・塗った鉄・飾りの無い筒） | |
| `blade` 片手で振る抜き身 | `long`、`blade`（反った片刃・まっすぐな両刃）、`edge`（傷みなし・大きく欠けた刃）、`metal` | |
| `barrel` 樽 | `high`・`wide`、`belly`（膨らみ。0 は酒樽のようにまっすぐ）、`hoops`（たが。竹・鉄）、`wood` | |
| `basket` 籐のかご | `wide`、`side`（側の高さ）、`handle`（弦の有無）、`holds`（なし・パン・果物・乾いたパスタ）、`stuff`（籐・濃い籐・わら） | |
| `board` 黒板とホワイトボード。[手で書いた字](#黒板とホワイトボード)が載る | `kind`（緑の黒板・黒い黒板・白い板）、`words`（書いてある文。240字まで）、`letters`（字の高さ。0.02〜0.8 m）、`hand`（ていねい・さらさら・なぐり書き）、`slant`（行の傾き。−12〜12度、正で右上がり）、`thick`（線の太さの倍率）、`ink`（白墨か黒・黄・赤・青・緑）、`runs`（横書き・縦書き）、`from`（上の隅から・真ん中に）、`wiped`（消した跡。0〜1）、`wide`（0.25〜3.6 m）・`face`（書く面の高さ）・`up`（床から書く面まで）、`stands`（車輪の台・イーゼル・なし）、`behind`（裏に何もない・白紙の面・同じ文）、`frame`（枠）、`tray`（受け皿。道具あり・空・なし） | |
| `boat` 小さな舟 | `kind`（手漕ぎ・和船・篷船・屋形船・運河の細長い船・帆の舟・モーターボート）、`paint`（種類に合わせる・塗らない・白・緑・青・赤・黒） | |
| `bollard` 車止めの杭。船をつなぐ杭にもなる | `high`・`wide`、`kind`（鉄・石・木） | |
| `bow` 弓。片手で握り、弦を張り、引いて射る | `long`（0.8〜1.8 m）、`like`（まっすぐな形・両端が反り返った形）、`wood` | 腕木がしなり、弦が動き、矢が離れる |
| `bracelet` 腕輪 | `kind`（バングル・オープンカフ・チェーン・ビーズ連）、`wide`（内径）、`thick`（太さ）、`count`（1〜3本）、`charm`（なし・しずく・玉）、`stuff`、`accent` | |
| `carbench` 電車の長い席。壁に沿うロングシートにも、向かい合わせのボックスにもなる | `wide`（0.5〜4.6 m）・`deep`、`seat`（座面の高さ）、`back`（背の高さ）、`places`（区切りなし・1人ずつ）、`ends`（端。なし・曲げたパイプ・板・ガラス・肘掛け）、`foot`（床までの箱・壁から出る）、`cover`、`frame` | |
| `carrot` にんじん | `long`・`thick`、`tops`（葉の長さ。0 で無し） | |
| `chair` 椅子。食卓の椅子、肘掛け椅子、カウンターの椅子、長椅子 | `seat`（座面の高さ）、`wide`（0.32〜2 m。広いと長椅子になり、脚や背の柱が増える）・`deep`、`back`（縦の桟・横の桟・一枚板・曲げ木・布張り・なし）、`rise`（背の高さ）、`lean`（背の傾き）、`arms`（なし・木・布張り）、`top`（板・すのこ・編みひも・布張り）、`stands`（貫のある脚・開いた脚・両端の板・金属の枠）、`base`（枠の金属。黒い鋼・鋼・真鍮・白い塗装）、`wood`、`cover` | |
| `chest` 蓋付きの箱 | `wide`・`deep`・`high`、`lid`（平ら・丸い）、`bands`（鉄の帯）、`stuff`（木3種・黒漆・朱漆・金・銀・鉛） | 蓋が開く |
| `clock` 柱の上の時計 | `high`、`face`（文字盤の幅）、`hour`（指す時刻。0〜12） | |
| `computer` [PC の本体](#計算機と画面) | `kind`（80年代の横置き・90年代のタワー・事務用・手のひら大・ゲーミング・全面ガラス）、`tall`・`broad`・`deep`（その種類のふつうを1とした倍率）、`side`（側面。種類に合わせる・閉じる・ガラス・開けて中を見せる）、`front`（ゲーミングの前面。網・ガラス・木の桟・飾りなし）、`drives`（前のドライブの数）、`fans`、`cooling`（空冷・水冷）、`card`（グラフィックカード。横・立てる・なし）、`lights`（光の色）、`power`、`stuff` | |
| `crate` 荷を入れる箱 | `wide`・`deep`・`high`、`kind`（板張りの木箱・すき間のある木箱・段ボール・樹脂の箱）、`stuff` | |
| `door` 扉と、その枠。壁の穴に入れる | `kind`（鏡板・平ら・ガラス・板張り・両開き・格子・引き戸）、`head`（上の形。平ら・アーチ・丸・尖り・馬蹄）、`wide`・`high`、`open`（開き具合。0〜1）、`stuff` | |
| `drivingseat` 運転席。車かバスのハンドルが、横の柱の腕に付いている。飛行機の操縦桿は、足の間の柱に付く | `seat`（座面の高さ）、`back`（背の高さ）、`wheel`（車・バス・操縦桿 `yoke`・なし。なしは助手席）、`cover`（張り地） | ハンドルが手前へ回り込み、左右に回る |
| `eyewear` メガネ・サングラス | `shape`（丸・ボストン・四角・ウェリントン・キャットアイ・ティアドロップ）、`rim`（フルリム・ハーフリム・縁なし）、`wide`・`tall`・`thick`、`bridge`（単橋・二重橋）、`lens`（透明・スモーク・緑・琥珀）、`frame` | 左右のつるがたたまる |
| `fence` 柵1つ分。並べてつなぐ | `wide`・`high`、`kind`（横木・縦の板・鉄の棒・石の手すり） | |
| `floor` 床と敷物。[31種](#床と敷物) | `kind`（種類）、`wide` 0〜6 m・`long` 0〜9 m（0 はその種類のふつう）、`form`（輪郭）、`ends`（端の始末）、`lies`（平ら・端を巻いた・全部巻いた・階段・しわ）と `much`（その量）、`laid`（張り方13種）・`unit`・`joint`・`turn`（1枚の大きさ・目地・向き）、`pile`（毛の長さの倍率）・`loops`（毛の先）、`pattern`（柄）、`tone`・`second`・`third`（色）、`shine`・`wear`・`uneven`、`wet`・`puddles`・`snow`（積もる雪。0〜0.6 m）・`trodden`（足跡の多さ） | |
| `fountain` 泉。水も入る | `high`・`wide`、`bowls`（受け皿。1つ・2つ）、`basin`（池の形。丸・八角・四角） | |
| `fridge` 冷蔵庫 | `high`・`wide`・`deep`、`hinge`（扉の軸の側）、`holds`（なし・食べ物）、`stuff`（白・灰色・緑・青） | 扉が開く |
| `gate` 上に開く大きな戸。ガレージや倉庫の壁の穴に入れる | `kind`（箱に巻き上がるシャッター・天井の下へ滑り込む板戸）、`wide`・`high`（戸が上がる先の0.3 m を入れた高さ）、`open`（上がり具合。0〜1）、`rails`（板戸のレールの長さの上限）、`stuff`（灰色・白・緑・青の塗装、アルミ、亜鉛めっき、黒い鋼） | |
| `hammer` 槌 | `long`、`head`（頭の長さ）、`shape`（四角・丸）、`stuff`（鉄・木・金）、`wood`（柄） | |
| `hob` 台に載せるこんろ | `wide`・`deep`・`high`、`stuff`（ステンレス・黒い鋼・ほうろう） | つまみが回り、火がつく |
| `homecomputer` [画面か鍵盤と一体の、初期のパソコン](#計算機と画面) | `kind`（1984年の縦型の一体機・画面と鍵盤が一体の卓上機・鍵盤が本体の機種・98年の丸い一体機）、`tall`・`broad`・`deep`（その種類のふつうを1とした倍率）、`drives`（前のドライブの数。0〜2）、`beside`（手前に置く物。種類に合わせる・キーボードとマウス・キーボード・なし）、`shows`（[映る物](#計算機と画面)。種類に合わせるも選べる）、`stuff` | |
| `kettle` やかん | `high`・`wide`、`spout`（注ぎ口の長さ）、`grip`（木・金属のまま）、`stuff` | 蓋が外れる、つるが倒れる |
| `keyboard` [キーボード](#計算機と画面) | `kind`（1990年ごろの厚い2色・事務用の黒・平らなアルミ・ゲーム用）、`keys`（104鍵・テンキー無しの87鍵・78鍵・61鍵。種類に合わせるも選べる）、`feet`（奥の足をたたむ・立てる）、`cord`（コードと端子）、`lights`（鍵の間の光）、`stuff`、`caps`（鍵の材料） | |
| `knife` 包丁 | `long`、`blade`（幅の広い・細い）、`wood`（柄） | |
| `lamp` 天井の灯り | `kind`（シャンデリア・傘・蛍光灯・天井に付く丸い灯り・紙・中華の灯籠・透かしの真鍮・ろうそくの輪・高い天井の笠）、`wide`、`high`（吊る長さを入れた高さ）、`stuff` | |
| `lamppost` 街灯 | `high`、`kind`（ガス灯・丸い灯・いまの街灯・石灯籠・たいまつ） | |
| `luggagerack` 席の上の荷棚。壁に付く | `wide`（0.4〜4.8 m）・`deep`、`kind`（網・棒・ガラス・板）、`metal` | |
| `lever` 床に立つ操作のレバー | `high`、`stuff` | レバーが倒れる |
| `letter` 1枚の紙。手紙・書き付け・地図 | `wide`・`deep`、`says`（細かい字・大きな字・地図・なし）、`stuff`（白い紙・古い紙・茶色い紙） | |
| `laptop` [ノートPC](#計算機と画面) | `kind`（角の丸いアルミの薄型・黒く角ばった仕事用）、`inches`（11〜18）、`ratio`（16:10・16:9・3:2・4:3）、`open`（開く角度。0〜180度。12度より小さいと閉じる。薄型は135度まで）、`thick`（厚み。1がいまのふつう、2 で2000年ごろ）、`shows`（[映る物](#計算機と画面)）、`stuff` | |
| `laundry` 両手で集めた洗濯物1枚 | `wide`、`stuff`（白い布・綿・青い綿・麻） | |
| `logo` AI のロゴ | `mark`（Claude Code の小さな生き物・Gemini・Grok・OpenAI・DeepSeek・Qwen・Muse）、`wide`、`thickness`（厚み。1がふつう）、`board`（後ろの板。なし・角の丸い四角・丸）、`foot`（なし・木の台） | |
| `monitor` [机に置くモニター](#計算機と画面) | `kind`（ブラウン管・初期の液晶・薄型）、`inches`（9〜57。ブラウン管は24まで）、`ratio`（4:3〜32:9）、`turned`（横・縦）、`curve`（曲がり。0.55 が 1800R、1 が 1000R。薄型だけ）、`stands`（台の脚・二股の脚・アーム・なし）、`up`（机から画面の下まで）、`tilt`（後ろへの傾き）、`shows`（映る物）、`lights`（裏と下の光）、`stuff` | |
| `monument` 段の上の石碑 | `high`、`kind`（とがった石柱・玉の載る柱・立てた石） | |
| `mouse` [マウス](#計算機と画面) | `kind`（1984年の四角い1ボタン・90年代の2ボタンのボール式・98年の丸型・ホイール付き・薄い一枚もの・ゲーム用・縦に握る形・トラックボール）、`size`（ふつうを1とした倍率）、`hand`（右手用・左手用）、`lies`（ふつうに置く・裏返す。裏のボールや光が見える）、`cord`、`lights`、`stuff` | |
| `mug` マグ。耳を無くすと湯のみ | `high`・`wide`、`belly`（膨らみ）、`ear`、`drink`（注ぐと入る物。紅茶・緑茶・コーヒー・牛乳・水）、`stuff` | |
| `necklace` ネックレス（平置き形） | `kind`（チェーン・真珠連・チョーカー・カラー）、`drop`（長さ）、`thick`（太さ）、`pendant`（なし・しずく・丸・ひし形・十字）、`pendantSize`、`metal`、`gem` | |
| `pen` 筆記具 | `like`（ペン・鉛筆・筆・羽根ペン・棒きれ）、`long` | |
| `phone` 電話 | `like`（画面の付いた板・受話器）、`long`、`stuff`（黒・白・青のプラスチック） | |
| `pistol` 拳銃。構えるだけで、撃つ部品は無い | `long`、`like`（平たい形・回る弾倉）、`stuff`（黒い鋼・鋼・真鍮）、`grip`（握り。くるみ・黒いプラスチック・白い陶） | |
| `photo` 台に立つ、写真の画面 | `shows`（馬・車）、`mark`（隅に、出どころの小さな字があるか）、`says`（下の帯の文。14字まで）、`wide`、`up`（下の縁の高さ） | |
| `pillar` 柱 | `kind`（角・丸・台と頭のある柱・石に載る丸太・細い柱・H形鋼）、`wide`・`high`、`stuff` | |
| `planter` 植木鉢と、植えた物 | `wide`、`pot`（鉢の高さ）、`kind`（素焼き・石・木の箱）、`plant`（丸く刈った木・花・茂み） | |
| `plate` 皿。高くすると鉢 | `wide`・`high`、`rim`（縁の幅）、`uneven`（手作りのゆがみ）、`stuff` | |
| `podseat` 殻に囲まれた席。前方の客室の物で、倒すと寝台になる | `wide`・`long`、`seat`（席の幅）、`wall`（壁の高さ。1.1 m で座る人が隠れ、1.5 m で個室）、`lies`（倒れ具合。0 は席、1 は寝台）、`side`（棚の側。乗り降りは反対側）、`door`（引き戸。なし・開く・半分・閉じる）、`screen`、`table`、`bedding`（なし・枕・枕と掛け布団）、`cover`・`shell`・`trim` | |
| `quantum` 量子コンピュータ。円板を重ねて吊った冷凍機 | `high`、`wide`（いちばん上の円板）、`stages`（円板の数。4〜8）、`narrows`（下へ行くほど小さくなる割合）、`lines`（細い線の多さ）、`vessel`（白い筒。なし・上半分だけ・全部）、`stands`（枠・ガラスの箱・天井）、`chip`（いちばん下。覆いの筒・むき出しのチップ）、`lights`、`metal`（金・銅・銀）、`stuff` | |
| `ring` 指輪 | `size`（内径）、`wide`（幅）、`profile`（甲丸・平打ち・ひねり）、`stone`（なし・丸・角・オーバル・印台）、`stoneSize`、`metal`、`gem` | |
| `rowseat` 横に並ぶ、背の倒れる席。飛行機や特急の物 | `across`（1〜4人）、`each`（1人の幅）、`seat`・`back`（高さ）、`recline`（倒れ具合）、`padding`（薄い・厚い）、`arms`（細い・布張り・広い）、`table`（背の机。なし・閉じる・開く）、`screen`（背の画面の幅。0 は無し）、`rest`（足置き。なし・棒・ふくらはぎの台）、`foot`（脚・回る台）、`cover`・`linen`・`shell` | |
| `scabbard` 腰に差す剣 | `long`、`blade`、`holds`（剣・なし。無ければ空の鞘）、`stuff`（黒漆・朱漆・くるみ）、`metal` | |
| `serverrack` サーバーラック。横に並べた列、開いた枠、60年代のテープ装置にもなる | `kind`（箱・開いた枠・テープ装置）、`high`・`wide`・`deep`、`many`（並べる台数。1〜6）、`holds`（取り混ぜ・サーバー・ディスク・通信機器・ブレード）、`full`（埋まり具合。0〜1）、`door`（なし・ガラス・網）、`cords`（ケーブルの多さ）・`loose`（その乱れ）、`lights`、`power`、`stuff` | |
| `shield` 盾。伏せて置き、裏の握りを片手で持つ | `wide`、`shape`（丸・下のとがった形）、`stuff`（なら・くるみ・革・青い塗り・鋼）、`metal`（縁と中央の金具） | |
| `sofa` ソファ。狭くすると1人掛け | `wide`・`deep`・`high`、`seat`（座面の高さ）、`clear`（床からの隙間。0 は床まで）、`arms`（箱形・丸い・木の枠・なし）、`back`（クッション・固い張り・縦の畝）、`plump`（柔らかさ）、`pillows`（小さい枕。なし・1つ・2つ）、`cover`、`wood` | |
| `staff` 棒 | `long`・`thick`、`like`（丸い棒・握りの曲がった杖・木の枝・平たい物差し）、`wood` | |
| `stall` 布の屋根の屋台 | `wide`・`high`、`crates`（台の上の木箱の有無） | |
| `stool` 腰掛け | `high`・`wide`、`seat`（丸・四角）、`legs`（3本・4本）、`splay`（脚の開き）、`wood` | |
| `strap` 棒に並ぶ吊り革。上の端が天井 | `wide`（棒の長さ）、`many`（本数）、`high`（天井から輪の下まで）、`bar`（天井から棒まで）、`ring`（輪の形。丸・三角・しずく）、`stuff`（輪）・`band`（帯）・`metal`（棒） | |
| `sword` 刀と剣 | `long`、`blade`（反った片刃・まっすぐな両刃）、`sheath`（黒漆・朱漆・くるみ・抜き身）、`metal`（鍔と柄頭） | |
| `table` 机。食卓、事務机、座卓、丸い小机、台所の台、壁付けの台 | `wide`（0.3〜3 m）・`deep`・`high`（0.2〜1.15 m。座卓は0.33、食卓は0.72、立って使う台は0.95）、`top`（上から見た形。四角・角丸・丸・長円・八角・半円・耳付きの一枚板）、`thickness`（天板の厚み。1がふつう）、`trim`（縁。角を落とす・薄く見せる・半円・段・金属の帯）、`stuff`（天板の材料。木・はぎ板・大理石2種・御影石・コンクリート・ガラス・漆・塗装・鋼・真鍮）、`stands`（丸い脚・四角い脚・開いた脚・1本脚・X形・両端の板・枠・箱）、`base`（脚の材料）、`leg`（脚の太さ）、`below`（なし・棚板・引き出し）、`cloth`（掛け布。なし・細長い布・短い布・床まで）、`wood`、`fabric` | |
| `tap` 蛇口 | `high`、`reach`（先の長さ）、`fall`（水の落ちる高さ）、`stuff` | レバーを押し下げると、水が流れる |
| `toggle` 灯りのスイッチ | `wide`・`high`、`stuff` | 押した側へ傾き、印が光る |
| `toilet` 便器。ふたは上げてある | `high`（タンクの上まで）、`seat`（座面の高さ）、`wide`、`stuff`（白い陶・せっ器・鋼） | |
| `skittles` 木のピン。数えて見せる | `many`（1〜9本）、`high`、`wood` | |
| `tub` たらい | `wide`、`side`（側の高さ）、`holds`（なし・洗濯物）、`hoops`、`wood` | |
| `well` 井戸 | `wide`・`high`、`over`（上に載る物。屋根・梁） | |
| `wrench` スパナ | `long`、`jaw`（口の開いた形・輪）、`stuff`（鋼・鉄・真鍮） | |
| `wordmark` [立体の文字](#立体の文字)。名前、題、番号、値段 | `words`（60字まで。改行できる）、`font`（12書体）、`weight`（線の太さ。−1〜1）、`letters`（大文字の高さ。0.02〜3 m）、`wide`（全体の幅の上限）、`depth`（奥行き。字の高さの 0.03〜3 倍）、`edges`（角のまま・平らに落とす・少し丸い・風船）、`bevel`（縁を落とす量）、`stuff`（43種の材料）、`sides`（側面と背面だけ別の材料）、`outline`（[縁取り](#立体の文字)。なし・外側の帯・二重・前面の枠・内側の線・鋲や電球の列）・`outlineStuff`・`outlineWide`、`slant`・`stretch`・`spacing`・`rows`・`align`、`curve`（弧に並べる。−180〜180度）、`on`（支え。なし・台・レール・板・両端の丸い板）、`support`（支えの材料） | |
| `window` 窓と、その枠。壁の穴に入れる | `kind`（上げ下げ・外開き・引き違い・細かい格子・はめ殺し・障子・中華の格子・透かし彫り）、`head`（上の形。平ら・アーチ・丸・尖り・馬蹄）、`wide`・`high`、`across`・`up`（桟で分ける数。0 は大きさから決める）、`stuff` | |

範囲は `bun scripts/thing.ts` が一覧にします。[値の両端の絵と GLB](../scripts/README.md)も同じ命令で出ます。ふつうの値の GLB は `models/things/` に入り、git に残ります（[GLB](#glb)）。

`scripts/play/made.ts` に登録した物は、シアターの小道具として使えます（[小道具の値](play.md#小道具の値)）。小道具は、`grips.both` があれば両手で、登録に `hand: "one"` と書けば `grips.one` で持ちます。`works` のある物（`fridge`・`hob`・`lever`・`tap`・`toggle`）は、舞台の備え付けにだけ使います（[置き場と備え付け](play.md#置き場と備え付け)）。

## 返る物（`Thing`）

| 項目 | 中身 |
| --- | --- |
| `parts` | 部位ごとの `name`・`stuff`（[日用品の材料の表](../src/parts/household/kinds.ts)の名前）・`shape`（[`Mesh`](algorithms.md#形mesh)）。`washes` があれば、ほかの材料の色を順に重ねる。1つずつ、色が全部ある所 `from` と、消える所 `to`（正面から見た x・y）を持つ。角ごとの色にするのも小さな絵にするのも、描く側（[`kit/washes.ts`](../src/things/kit/washes.ts)）。`on` があれば、その名前の `joints` と一緒に動く |
| `size` | 閉じたときの大きさ（幅・高さ・奥行き）。出来た形から計算する |
| `grips` | 手のひらの場所 `palm` と、そこから物への向き `into`。片手は `one`（右手。指の向き `along` と、腕を下ろして提げる物の `hangs` も）、両手は `both` の `left`・`right`。指を回して握る所には、太さ `about`。`both` の `tilt` は、持ったときに奥の縁を起こす角度（ラジアン。紙を読む向き） |
| `uses` | 使い方（`drink`・`call`・`show`・`cut`・`swing`・`pour`・`eat`・`wipe`・`stir`・`wash`・`aim`・`guard`）ごとに、使う所の場所 `at`。まわりのどこでもよければ、そこからの距離 `round` |
| `joints` | 動く所の中心 `at`。回るなら `turns` に、軸 `about`（右ねじの向き）と、いちばん開いた角度 `most`（ラジアン）。`turns` が無ければ、外れるだけ |
| `spots` | 物を載せる所、入れる所。まん中 `at`、広さ `wide`・`deep`、上に限りがあれば高さ `high` |
| `seats` | 腰掛ける人が並ぶときの、尻の場所。`chair`・`sofa`・`bed` は、広さに合わせて何人分かを返す。奥行きのある物でも、手前の縁から0.27 m までに置くので、膝から下が前に出る |
| `pours` | 注ぎ口の場所 `at` と向き `way` |
| `fills` | 中に入る物。底から、いっぱいの高さまでの内側の半径（`inside`）と、材料（`stuff`） |
| `works` | 置いたまま手で動かす所。手のひらか、指先（`tips`）の場所 `palm`、物への向き `into`、指の向き `along`、一緒に動く継ぎ目 `on`。戻すときに違う所へ触れるなら `shuts` |
| `seconds` | 2つ目の状態のときだけ見える部品（流れる水、火、光る印）。`from` から大きくなる |

家具（`chair`・`sofa`・`bed`・`table`）の `wood` は、木4種と、白・緑・青の塗装、漆から選べます（`src/things/kit/woods.ts` の `finishes`）。ほかの物の `wood` は木3種です。`cover`（張り地）は布4種と革、ベッドの `fabric` は同じ布4種です。柔らかい物の形（クッション、枕、垂れた布）は `src/things/kit/soft.ts` にあります。天板の形と縁、掛け布は `src/things/kit/tabletop.ts` にあります。

持ち手や置ける所は値から計算するので、大きさを変えてもずれません。

### ロゴを足す

`src/things/kit/marks.ts` の `marks` に1件足します。要るのは、SVG の `path` の `d` の文字列、材料の名前、板の材料の3つです。立体にする計算、台、持ち手は共通です。シアターで使うなら、`scripts/play/japanese.ts` に名前の読みも足します。

- 離れた部分があるロゴは、宙に浮かないように `bars` でつなぐ所を書きます。真ん中の下が支柱に向かない形は、`pin` に横の位置を書きます。真ん中の高さに何も無い形は、`held` に手で持つ高さを書きます。
- 色が移り変わるロゴは、`washes` に、重ねる色と、始まる所・消える所を書きます。
- 色は `src/parts/household/kinds.ts` の `sign-…` に置き、[絵の決まり](../AGENTS.md#絵の決まり)に合わせて灰色を混ぜます。
- 商標は各社の物です。形は変えず、その会社や製品を指すときだけに使います。

GLB は、`bun scripts/thing.ts logo --mark=<名前>` で書き出します。1点 5,000 バイト以下で、板を付けても同じです（利用者の決定、2026-12-26。`test/web-things.test.ts` が確かめます）。木の台も付けると、`deepseek`・`amazon`・`instagram` だけが越えます（5.1〜5.5 KB）。曲線が多くて越えるロゴは、`marks` の `fine` で、曲線からずれてよい幅を、板の無いとき（`alone`）と載せたとき（`board`）で別々に広げます。半回転しても同じ形のロゴは `turns` を付けると、半分だけがファイルに入ります。

## 黒板とホワイトボード

`board` は、渡した文を、その場で手で書いたように載せます。字は絵ではなく1画ずつの形なので、20 cm まで寄ってもぼけません。黒板はチョークの粒とかすれ、白い板はマーカーの筋になります。

```ts
board({ words: "{{三角形の面積}}\n底辺 × 高さ ÷ 2\n[[宿題：プリント３枚]]" });
board({ kind: "white", words: "締切は\n{{今日！}}", hand: "scrawl", letters: 0.26, thick: 1.6, from: "middle", ink: "red" });
```

- **一部だけ変える印。** `[[大事]]` は目立つ色（黒板は黄、白い板は赤）、`{{大きく}}` は1.7倍の字、`__線__` は下線です。重ねて使えます。改行は `\n` です。
- **書き方。** `neat` はていねいな板書、`quick` はさらさらと書いた字、`scrawl` はなぐり書きです。なぐり書きは、`slant` が0でも行が右上がりになり、字が傾き、近い画がつながります。`slant` で、もっと傾けたり、水平に戻したりできます。
- **はみ出しません。** 行が少し長いだけなら字を縮めて1行に収め（0.6倍まで）、それより長ければ折り返し、それでも入らなければもっと縮めます。句読点は行の頭に来ません。
- 書ける字は約7,500です（ひらがな・カタカナ・JIS 第1・第2水準の漢字・英数字・よく使う記号）。半角のカナは全角で書きます。絵文字のように無い字は、代わりに「〓」が出ます。筆順は正しいとは限りません。
- 三角形は、4行の板書でおよそ1万です。字の無い板には足しません。
- 板書を足すのは `src/props/written.ts` です。`drawnBy(onStage(board))(値)` で作り、`ready` を待つと字が載ります。TypeScript の映像では、`writes(0〜1)` で書いている途中を見せられます（[見本](../examples/film/board/main.ts)）。
- `bun scripts/thing.ts board` の GLB には、板だけが入り、字は入りません。

## 立体の文字

`wordmark` は、渡した文を、公開フォントの輪郭から立体の文字にします。「Opus 5.6」のような名前や番号を、字の絵ではなく、厚みのある物として置けます。

```ts
wordmark({ words: "Opus 5.6" }); // 白い文字
wordmark({ words: "Opus 5.6", outline: "band" }); // 黒い縁取り
wordmark({ words: "Opus 5.6", stuff: "sign-clay", outline: "bands", outlineStuff: "white-plastic" }); // 二重の縁取り
wordmark({ words: "OPEN", font: "poster", stuff: "sign-red", outline: "studs", outlineStuff: "glow" }); // 電球の看板
wordmark({ words: "Opus 5.6", font: "serif", stuff: "marble", depth: 0.6, on: "block" });
wordmark({ words: "OPEN", font: "round", stuff: "lit-white", sides: "black-steel", on: "rails" }); // 夜の看板
wordmark({ words: "Claude\nOpus 5.6", font: "poster", edges: "puffy", stuff: "sign-clay", letters: 0.5 });
```

- **書体**（`font`）は12種です：`sans`（飾りの無い）・`round`（端の丸い）・`serif`（細い飾り）・`heavy-serif`（太い飾り）・`poster`（縦に長い）・`script`（続け字）・`code`（プログラム）・`future`（未来風）・`pixel`（四角い点）・`comic`（漫画）・`gothic`（古い洋書）・`stencil`（型紙）。`comic` には小文字の形が無く、大文字になります。
- **大きさ**は `letters`（大文字の高さ）で決めます。`wide` を越える長い文は、全体を同じ割合で縮めます。`depth`・`bevel`・`spacing` は字の高さに対する割合なので、大きさを変えても見た目は同じです。
- **質感**は `stuff` です。金属・石・木・焼き物・ガラスと宝石・革と布・樹脂・光る面から選びます。`sides` を変えると、前だけ光る看板になります。
- **縁取り**は `outline` です。材料は `outlineStuff`、太さは `outlineWide` で変えます。
  - `band`：字の後ろに、ひと回り大きい帯を敷きます。近い字の帯はつながります。`bands` は二重で、いちばん外は字と同じ材料です。
  - `rim`：前面の縁に、少し高い枠を付けます。`inline`：前面の内側に、輪郭に沿った線を入れます。
  - `studs`：線の真ん中に、丸い鋲を並べます。`outlineStuff: "glow"` にすると電球の看板になります。
  - `rim`・`inline`・`studs` の幅は、書体の線の太さに合わせて細くなります。線の細い所には、`inline` と `studs` は付きません。
- **字の間**は、書体が持つ組ごとの詰め（AV など）も使います。触れ合った字や続け字は、つなぎ目の無い1つの形になります。
- 書けるのは英数字、記号、アクセント付きの欧文です。全角の英数字は半角にします。かな・漢字のように無い字は、代わりに「〓」が出ます。
- 台の上で宙に浮く字（`i` の点、2行目）は細い棒で、レールから外れる点は短い横木で支えます。
- ふつうの値で約3,200三角形、GLB は 8.1 KB です。`edges: "sharp"` はその半分、`"puffy"` は3倍です。縁取りを付けると、`band` で 10.1 KB、ほかは 11〜16 KB です。
- 書体を足すのは `scripts/typefaces.ts` の表の1行です。走らせると `src/things/kit/typefaces.ts` を作り直します。

## 床と敷物

`floor` は、敷く物と地面を31種作ります。床は平らな面ではなく、下から順に、地面の起伏、1枚ずつの並び、毛、柄、濡れと水、雪と足跡を重ねた物です。

```ts
floor({ kind: "red-carpet", lies: "stairs" }); // 階段を上るレッドカーペット
floor({ kind: "persian", wide: 2, long: 3 });
floor({ kind: "yoga-mat", lies: "end", much: 0.3 }); // 端を巻いたヨガマット
floor({ kind: "cobbles", puddles: 0.7 }); // 水たまりのある石畳
floor({ kind: "snow", snow: 0.3, trodden: 0.5 }); // 人の通った深雪
```

- **種類**（`kind`）は、敷物が `red-carpet`・`persian`・`kilim`・`shag`・`sheepskin`・`carpet-tiles`・`turf`・`rush-mat`・`doormat`・`yoga-mat`・`foam-mat`、床材が `tatami`・`planks`・`herringbone`・`parquet`・`hexagons`・`tiles`・`marble`・`terrazzo`・`steel-plate`、舗装が `mixed-stone`・`flagstones`・`cobbles`・`pebbles`・`asphalt`・`concrete`・`tactile-paving`、地面が `snow`・`sand`・`mud`・`ice` です。種類だけ変えても、大きさ・並び・色・端がその種類らしくなります。
- **水は、くぼみにたまります。** 地面の高さから、あふれる直前の水位を計算し、`puddles` でそこまでの何割かを決めます。平らな床に水たまりはできません。毛のある物は、水をためずに吸って暗くなります。
- **足跡は、1歩の型を計算して押します。** 雪・砂・泥で、縁の崩れ方と盛り上がりが違います。重なった所は深いほうが残るので、歩いた順番では変わりません。
- **合わない値は効きません。** 毛の無い床に `pile`、板に `lies` を書いても、止まらずに無視します。
- 1枚1枚の継ぎ目、毛、柄、水面は、形ではなく層の値（`parts` の `laid`）で返り、`src/parts/floors/` のシェーダーが描きます。GLB では、柄を小さな絵にし、毛と継ぎ目の凹凸は省きます。描いた姿は `bun scripts/floor.ts` で見ます。
- 同じ層を、値から作る部屋の床（[値から作る部屋](rooms.md)）と、屋外の丸石・石板・タイル（[値から作る屋外](grounds.md)）も使います。
- 種類を足すのは `src/things/kit/floors.ts` の `floorKinds` の1項目です。

## 計算機と画面

`computer`・`homecomputer`・`laptop`・`keyboard`・`mouse`・`monitor`・`bigscreen`・`serverrack`・`quantum` は、画面・鍵盤・ファン・光の作り方（`src/things/kit/` の `pictures.ts`・`desks.ts`・`screens.ts`・`keys.ts`・`fans.ts`・`shine.ts`）を共有します。

```ts
computer({ kind: "tower" }); // 90年代のタワー
computer({ kind: "gaming", cooling: "water", card: "upright", lights: "rainbow" });
homecomputer(); // 初期のマッキントッシュのような縦型。キーボードとマウス付き
homecomputer({ kind: "keys" }); // 鍵盤が本体。上に monitor を載せる
laptop(); // MacBook のような薄型
laptop({ kind: "business" }); // ThinkPad のような黒い仕事用
laptop({ kind: "business", ratio: "4:3", thick: 2.2 }); // 2000年ごろの厚い仕事用
keyboard({ kind: "gaming", keys: "no-numbers" }); // 虹色に光る87鍵
mouse({ kind: "ball" }); // 90年代のボールマウス
mouse({ kind: "ball", lies: "back" }); // 裏返して、ボールを見せる
monitor({ kind: "tube", inches: 15, shows: "text" }); // 文字だけのブラウン管
monitor({ inches: 49, ratio: "32:9", curve: 1, shows: "game" }); // 湾曲
bigscreen({ inches: 55, across: 4, rows: 3, stands: "wall", shows: "notice" });
serverrack({ many: 6, door: "glass", lights: "teal" });
```

- **種類だけ変えても崩れません。** 種類（`kind`）が、寸法と材料のふつうを持ちます。決めなくてよい値は `natural` です。
- **映る物**（`shows`）は、なし・文字・窓の並ぶ机・プログラム・グラフ・風景・ゲーム・時刻表の8つです。小さな面で描くので、絵のファイルは要りません。何枚も並べたパネルには、1枚の絵が全体に渡ります。文字は読めない線です。
- **画面と光**は、自分で光る材料（`lit-…`）です。シアターでも GLB でも、まわりの明るさに関係なく同じ色に見えます。
- **`computer` と `homecomputer` の違い**は、画面や鍵盤が本体と一体かどうかです。`computer` は箱だけなので、`monitor` と並べて使います。
- `homecomputer` の縦型は白黒の画面です。どの絵も白・灰・黒で描き、窓の並ぶ机は、その頃の線の絵になります。会社の印や名前は付きません。
- `laptop` も印や名前は付きません。薄型は画面の上の切り欠き・黒い鍵盤・大きなパッド、仕事用は鍵盤の中の赤い点・赤い線の入ったボタン・2つの蝶番で見分けます。窓の並ぶ机は、薄型だけ下に小さな絵が並びます。
- `computer` と `monitor` には、`keyboard` と `mouse` を手前に並べます。`homecomputer` には、その頃の物が初めから付いています（`beside`）。コードの先は端子で終わり、原点はコードも入れたまん中です。
- 裏返した `mouse` は、重心の下で支えられる向きまで傾けて置きます。縦に握る形は、横倒しになります。
- 種類に合わない値は、近い形になります。ブラウン管は24インチと16:9までで、縦にも曲面にもなりません。`bigscreen` の曲がりは、全体で3分の1周までです。
- 動く所はありません。中を見せるときは `side: "open"` か `side: "glass"` にします。
- GLB は、`monitor`・`bigscreen`・`quantum` がふつうの値で 5〜9 KB、`homecomputer` は縦型が 9.2 KB、`laptop` は薄型が 10.0 KB、仕事用が 9.6 KB、`keyboard` と `mouse` は種類だけ変えた値で 5 KB 以下です。中の見える PC は 16〜18 KB、機器の詰まったラックは1台 12 KB で、目標の 10 KB を越えます。

## GLB

`bun scripts/thing.ts <名前>` と `bun scripts/things/keep.ts` が書く GLB は、ウェブ用に詰めた物です。1点 10 KB 以下（ロゴ・キーボード・マウスは 5,000 バイト以下）を目標にします（利用者の決定、2026-12-26）。

- **パラメトリックなのは TypeScript の関数です。** GLB は、選んだ値で固めた1つの結果で、後から値は変えられません。
- **読む側に meshopt が要ります。** three.js では `new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)` とします。Blender は開けません。Blender などで使うときは `--plain` を付けると、詰めない GLB が `verification-reports/models/things/<名前>-plain.glb` に出ます。大きさは数倍から十数倍です。
- **縮め方**（`scripts/things/web*.ts`）：左右や前後が同じ形は半分だけ、同じ形の繰り返しは1つだけを持つ。材料の近い部品は1つにまとめ、色は角ごとに持つ（表面の3%以下のごく小さい部品は、粗さが違ってもまとめる）。それでも目標を越える物だけ、面を減らす。ずれは長い辺の 0.15% までで、小さな部品は消さない（ロゴの `turns` だけは、曲線を折れ線にしたときの左右の差が残り、最大で 0.8% ずれる）。
- **角の位置は、長い辺の 1/1200 の刻みです。** それより薄く重ねた物（扉の溝、ガラスと画面の絵など）が同じ面に潰れるときは、刻みを8倍まで細かくします（`web-layers.ts`）。画面の絵とその下のガラスは、面を減らしません。ほかの面を減らした後も、上下が入れ替わっていないことを確かめます。
- 絵を持つのは、床の柄と、色が移り変わる部品（ロゴやファンの光）だけです。どちらも WebP です。床の柄は、10 KB を越えると半分の細かさまで粗くします。
- 目標を越えるのは、`computer`（15.8 KB）・`drivingseat`（12.9 KB）・`serverrack`（12.1 KB）・`floor`（11.2 KB。柄の絵が 7.7 KB）の4つです。`test/finished-models.test.ts` が、大きさと、今の形・色・絵と同じことを確かめます。新しい物が越えたら、まず形の側で三角形を減らします。

## 約束

- 単位はメートル、+y が上、+z が正面です。床に立つ面が y = 0、まん中が原点です。左手は +x の側です。
- **同じ値と種からは、同じ形ができる。** 時刻と `Math.random` は使いません。
- **範囲の中なら、どの組み合わせでも形になる。** 値どうしの無理は、物の側で吸収します。`high` は、出来た物の高さと同じです（差は0.5 mm 以内）。
- **知らない値の名前、範囲の外、選択肢に無い言葉は `RangeError` で止める。** `high goes from 0.06 to 0.14, not 3` のように、名前と範囲を言います。
- **色は持たない。** 材料の名前までです。
- **値は意味で名付ける。** `high`・`belly` はよく、`radius3` や分け数は出しません。
- 物が読むのは、[アルゴリズム](algorithms.md)、`src/things/kit/`、材料の名前の型だけです。`test/parts-boundary.test.ts` が確かめます。

## 1点足す

1. `src/things/<名前>.ts` に、ファイルと同じ名前の物を1つ書く。形は [`algorithms/solid`](algorithms.md#ろくろと板algorithmssolid) の動詞で作る。
2. `package.json` の `exports` に `"./things/<名前>"` を足す。
3. `bun scripts/thing.ts <名前>` で、値の両端と、いくつもの値を同時に端へ寄せた物を並べた絵を見る。形は正しくても見た目が悪い所は、試験では見つかりません。悪ければ、作り方を直すか範囲を狭めます。ふつうの値の GLB が `models/things/` に入るので、一緒にコミットします。形を直した後は `bun scripts/things/keep.ts` で作り直します。

試験は書き足しません。`test/things.test.ts` が、入口にある全部の物について、表から値を選んで確かめます。形の不良、高さ、持ち手が表面にあること、置ける所に面があること、同じ種で同じ形になること、何も無い所で動くこと、GLB の検査です。
