# 配役と台詞の声

シアターの登場人物に LARM の声を割り当て、台詞ごとの音声を作るときの決まりと手順です。声のモデルは `theater-ja`、使える声は20声です（利用者の決定、2026-12-25）。すべて架空の合成音声で、実在の人には似せません。

作るときの役目は次の3つです。

1. 台本を読む。
2. 登場人物ごとに、声を1つ割り当てる。
3. 台詞ごとに MP3 を作り、台詞の番号にひも付けて、シアターで再生できるようにする。

## 配役の決まり

- 同じ登場人物には、作品を通して同じ声 ID を使う。変装した人も、何十年か後の同じ人も、同じ声にする（花嫁に化けたトール、三十年後のフアン）。
- 同じ場面で話す人物どうしは、声の響きや話し方で聞き分けやすくする。下の表の作品では、1つの作品の中で2人に同じ声を使っていない。
- 配役には、表示名ではなく `id` を保存する。
- 語りは、どの作品も `young-woman-calm`。同じ人が語る続き物に聞こえるようにするためで、ほかの役には使わない。

## 使える声

「高さ」は、同じ1文を読ませて測った声の高さ（真ん中の値、10 Hz 刻み）です。高さが近い2つを同じ場面に置くと聞き分けにくいので、なるべく20 Hz 以上離します。離せないときは、若い早口と老人の息混じりの声のように、話し方がはっきり違う組にします。

### 成人男性（8声）

| `id` | 年ごろ | 声と、向く役 | 高さ |
| --- | --- | --- | --- |
| `young-man-bright` | 20代 | 明るく軽やかで、反応の速い青年 | 140 Hz |
| `young-man-serious` | 20〜30代 | 落ち着いた中音で、まじめに言い切る | 140 Hz |
| `man-calm` | 40〜50代 | 低めで穏やか。間を取りながら話す | 110 Hz |
| `man-commanding` | 40〜50代 | 太く張りがあり、王や支配人に向く | 200 Hz |
| `older-man-kind` | 70代 | 息を含んだ丸い声で、ゆっくりやさしく話す | 160 Hz |
| `older-man-sharp` | 70代 | 乾いた響きと鋭い語尾。頑固な役に向く | 160 Hz |
| `man-rough` | 30〜40代 | 少しかすれた豪快な声。気さくな親方向け | 210 Hz |
| `man-soft` | 30代 | やわらかく控えめで、静かに語りかける | 110 Hz |

### 成人女性（8声）

| `id` | 年ごろ | 声と、向く役 | 高さ |
| --- | --- | --- | --- |
| `young-woman-bright` | 20代 | 弾むように明るく、笑顔が聞こえる声 | 230 Hz |
| `young-woman-calm` | 20〜30代 | 落ち着いた中音で、滑らかに話す | 220 Hz |
| `woman-firm` | 40代 | 芯があり、要点をはっきり伝える | 240 Hz |
| `older-woman-warm` | 70代 | 息を含んだ穏やかな声で、間合いに余裕がある | 220 Hz |
| `woman-low` | 40〜50代 | 厚みのある低音。女王や院長など堂々とした役向け | 180 Hz |
| `young-woman-dry` | 20〜30代 | 抑揚が控えめで歯切れがよく、淡々と冗談を言う役に向く | 280 Hz |
| `woman-lively` | 30〜40代 | 張りのある声で、気さくに話す | 290 Hz |
| `older-woman-sharp` | 70代 | 細めで高い響き。きびきびと言い切る | 290 Hz |

### 子ども（4声）

| `id` | 年ごろ | 声と、向く役 | 高さ |
| --- | --- | --- | --- |
| `boy-adventurous` | 7〜10歳くらいの男の子 | 元気で前のめりな、わんぱくな役向け | 190 Hz |
| `boy-thoughtful` | 9〜11歳くらいの男の子 | 少し低めで、考えてから話す | 140 Hz |
| `girl-bright` | 7〜10歳くらいの女の子 | よく通る明るい声で、はきはき話す | 410 Hz |
| `girl-gentle` | 8〜10歳くらいの女の子 | 角のないやさしい声で、ゆったり話す | 410 Hz |

## いまの配役

配役は、作品の JSON の、人の `voice.name` と、作品の `sound.told.name`（語り）にあります。台詞の無い人には付けていません。

| 作品 | 役と声 |
| --- | --- |
| 桃太郎のはじまり | おばあさん `older-woman-warm`、おじいさん `older-man-kind` |
| 七十年の寝坊（タルムード） | ホニ `man-commanding`、木を植える人 `older-man-kind`、実を集める人 `young-man-bright`、弟子 `young-man-serious` |
| まだ無い会社への小切手（Google、1998年） | 学生仲間 `young-woman-dry`、銀行の人 `woman-firm` |
| おかわり自由の席から（ジェンスン・フアンとNVIDIA） | ジェンスン・フアン `man-rough`、仲間の技術者 `young-man-serious`、もう一人の仲間 `man-soft`、店の人 `woman-lively`、三十年後のフアン `man-rough`、今の店の人 `young-woman-bright` |
| 八つの酒樽（ヤマタノオロチ） | スサノオ `man-rough`、アシナヅチ `older-man-kind`、テナヅチ `older-woman-warm`、クシナダヒメ `young-woman-dry` |
| 四度目の正直（イーロン・マスクとファルコン1） | アン（作り物） `young-woman-dry`、ベン（作り物） `man-rough`、イーロン・マスク `man-calm`、若い技術者ダン `young-man-bright`、技術者シーハン `man-soft`、飛行機の乗員 `man-commanding`、打ち上げの責任者 `young-man-serious` |
| ゲーム少年と、五十年の難問（デミス・ハサビス） | 学生のハサビス `man-soft`、生物学の友人 `young-man-bright`、デミス・ハサビス `man-soft`、開発の仲間 `man-rough`、友人、三十年後 `young-man-bright` |
| 舞台の上の一問一答（ヘレン・ケラー、1920年） | ヘレン・ケラー `young-woman-dry`、お客 `young-man-bright` |
| 窓口まで来てください（教皇レオ十四世と銀行） | レオ十四世 `older-man-kind`、電話の係 `woman-firm`、仲間の神父 `older-man-sharp`、銀行の頭取 `man-commanding` |
| チップの代わりに（アインシュタイン、1922年） | アインシュタイン `man-calm`、配達の人 `young-man-bright`、競売の人 `woman-lively`、買い手 `man-commanding` |
| 引退に失敗した人（セルゲイ・ブリン） | セルゲイ・ブリン `man-calm`、カフェの人 `young-woman-dry`、若い社員 `young-man-bright` |
| 天には、もう無い（タルムード） | エリエゼル `older-man-sharp`、ヨシュア `man-commanding`、ほかの賢者 `man-soft` |
| 怒らない先生と、片足の男（タルムード） | せっかちな男 `young-man-bright`、シャンマイ `older-man-sharp`、ヒレル `older-man-kind`、賭けをした男 `man-rough` |
| 五日間の恋（ロミオとジュリエット） | ジュリエット `young-woman-bright`、ロミオ `young-man-bright`、友人ベンヴォーリオ `man-rough`、ロレンス神父 `older-man-kind` |
| 宇宙の配管工（アルテミス2、2026年4月） | クリスティーナ・コック `woman-low`、乗組員 `man-rough`、管制室 `young-woman-dry` |
| 一生、砂糖水を売るのか（スティーブ・ジョブズ、1983年） | スティーブ・ジョブズ `young-man-serious`、ジョン・スカリー `man-calm`、ペプシの部下 `young-woman-dry`、老いたスカリー `man-calm` |
| 十分で終わる会議（マーク・ザッカーバーグ、2006年） | マーク・ザッカーバーグ `young-man-serious`、ピーター・ティール `man-calm`、ジム・ブライヤー `man-commanding`、書記 `young-woman-bright` |
| 夕日と、回る磁石（ニコラ・テスラ） | ニコラ・テスラ `young-man-serious`、友人シゲティ `man-rough`、ペシュル先生 `man-commanding`、工場の支配人 `man-calm` |
| 二十年の遅刻と、動かない寝台（オデュッセイア） | ペネロペ `woman-low`、オデュッセウス `man-commanding`、乳母 `older-woman-warm`、ぼろを着た老人（オデュッセウス） `man-commanding`、求婚者 `young-man-serious` |
| 花嫁トール（スリュムの歌） | トール `man-rough`、花嫁 `man-rough`、ロキ `man-soft`、羽の衣のロキ `man-soft`、侍女（ロキ） `man-soft`、フレイヤ `young-woman-bright`、巨人の王スリュム `man-commanding`、ヘイムダル `young-man-serious` |
| お礼は、パスタ三かご（ディカプリオ、2026年） | ニッキー・グレイザー `woman-lively`、配達の人 `young-woman-bright` |
| 一人では、間に合わない（ハッチンスの、軍艦の調査） | 若い社員 `young-man-bright`、先輩 `woman-low`、班長 `man-rough`、記録係 `young-man-serious`、機関室の人 `man-calm`、エドウィン・ハッチンス `older-man-kind` |
| 数字を覚えない、パイロット（ハッチンスの、操縦室の調査） | 若い社員 `young-man-bright`、先輩 `woman-low`、機長 `man-calm`、副操縦士 `woman-firm`、エドウィン・ハッチンス `older-man-kind` |
| いちばん困っている人に、聞きに行く（フォン・ヒッペルと3M、1996年） | 若い社員 `young-man-bright`、先輩 `woman-low`、リタ・ショア `woman-firm`、エリック・フォン・ヒッペル `older-man-kind`、外科医 `older-woman-warm`、獣医 `man-rough`、メークの専門家 `woman-lively`、お客さん `older-woman-sharp`、二人目のお客さん `older-man-sharp`、三人目のお客さん `man-soft` |
| うまくいく方法だけでは、危ない（ジェームズ・マーチ） | 若い社員 `young-man-bright`、先輩 `woman-low`、ジェームズ・マーチ `older-man-sharp`、学生 `young-woman-dry`、もう一人の学生 `young-man-serious` |
| 良くする前に、必要かを聞く（テスラの、電池の工場） | 若い社員 `young-man-bright`、先輩 `woman-low`、イーロン・マスク `man-calm`、作業の人 `young-man-serious`、電池の安全の係 `woman-firm`、音とゆれの係 `man-rough` |

次の2本だけは、配役が JSON ではなく、音の台帳（`scripts/sound/<作品>.ts` の `voices`）にあります。

| 作品 | 役と声 |
| --- | --- |
| 人間のふりをする機械 | アラン・チューリング `man-calm`、質問する人 `woman-lively`、答える人その一 `young-man-serious`、答える人その二 `young-woman-dry`、語り `young-woman-calm` |
| 三つの箱と、肉一ポンド | ポーシャ `young-woman-dry`、裁判官に変装したポーシャ `young-woman-dry`、バサーニオ `young-man-bright`、アントーニオ `man-calm`、モロッコの王子 `man-rough`、アラゴンの王子 `man-commanding`、語り `young-woman-calm` |

## 作品の声を作る

いちばん簡単なのは、[制作画面](../studio/README.md#声)で作品を開き、「声を作る」を押す方法です。人ごとの声の選び直しも、直した台詞だけの作り直しも、そこでできます。

命令で作るときは、台本のファイルを1つ渡します。配役、声の生成、切りそろえ、画面、聞き取りの確認までを、この1つで済ませます。

```sh
bun scripts/sound.ts <台本.json>
```

- 台本はどこにあってもよく、書き換えない。`verification-reports/sound/<ファイル名>/` に、声の付いた画面（`play.html`）と、台詞を1つずつ聴く画面（`listen.html`）が出る。`scripts/play/` の中の台本なら、録音は台本の隣の同じ名前のフォルダに入る。
- `voice` の無い人には、性別と年齢が合い、同じ場面の人と聞き分けやすい声を選ぶ（[`casting.ts`](../scripts/sound/casting.ts)）。同じ `seed` で同じ場面に出ない人は、変装か何年か後の同じ人とみなして、同じ声にする（若くなる人は、子や孫とみなして別の声にする）。語りは `young-woman-calm`。性格は台本から分からないので、威厳のある王のように決めたい役だけ、台本に `voice` を書く。子どもの声は自動では選ばない（舞台の人は18歳から）。
- 台本に間違いがあれば、声を作る前に止まり、どこが違うかを出す。
- 2回目からは、無い声だけを作る。台詞を1つ直せば、その1つだけが新しくなる。
- 付くのは声と、台本が名前で呼ぶ見本の音（`river-1` など）。場面に合わせた効果音・環境音・BGM は、題材ごとの台帳に書く。台詞の無い間は、無音で進む。
- 最後に、いま作った声を LARM に聞き取らせ、書いた字と違う物を `≠` で出す。漢字と仮名の違いだけの物が多い。

`<作品>` には、台本の代わりに、[`scripts/sound/scores.ts`](../scripts/sound/scores.ts) にある名前か、題材（`scripts/play/tales/`）の名前も書けます。鍵は環境変数 `LARM_API_TOKEN` で渡します。番地は `LARM_BASE_URL` か、無ければ隣の `eumenes` の設定から読みます（[`neighbour.ts`](../scripts/sound/neighbour.ts)）。どちらも、ファイルにも画面にも書きません。

```sh
bun scripts/sound.ts <作品>              # まだ無い声と音だけを作り、音の付いた画面にする
bun scripts/sound/check.ts <作品> hear   # 声を全部、もう一度聞き取らせ、台本と比べる
bun scripts/sound/check.ts <作品> reads  # 声が台本のとおりに読んだかを、音で判定する（LARM は要らない）
bun scripts/sound/catalog.ts             # 声の目録を取り直す
```

- 配役を JSON に書いた題材の台帳は、[`taleScore`](../scripts/sound/tale.ts) で書くと、配役と読みを二度書かずに済む（手本は [`scripts/sound/coffee-refills.ts`](../scripts/sound/coffee-refills.ts)）。
- 1文を作るのに、声の長さの2〜3倍かかる（5秒の声で10〜15秒）。1つずつ頼む。LARM が混んでいて断ったときと、つながらないときは、10分まで頼み直す。
- 音はすべて MP3 で残し、MP3 で再生する（利用者の決定、2026-12-25）。作った声は台本の隣の `scripts/play/tales/<作品>/voices/` に、効果音と BGM はその1つ上に入り、再生用に切りそろえた物が画面に入る。どの台詞の声かは、作品の出来事の番号（`e7` など）で結び付く。録音はエピソードの一部なので、台本と一緒に git に入れる（利用者の決定、2026-12-26）。画面（`play.html`・`listen.html`）と切りそろえた音は、録音から LARM 無しで作り直せるので、git に入れない。台本から消えた台詞の録音は、`bun scripts/sound.ts` が `verification-reports/sound/<作品>/unused/` へ移す。
- 画面に出す台詞（`text`）と、合成に渡す文（その台詞の `voice.read`）は別に持つ。読み違える漢字は、`text` を変えず、`voice.read` だけをかなにする（「金の箱」は「きんの箱」）。制作画面では、下の帯で声を選んだときの「読み」の欄で直す。書かなければ `text` を読む。
- 一字ずつ並べた漢数字（一八八二年、三〇分）は、そのまま渡すと一字ずつ読まれる。渡すときに算用数字（1882年、30分）へ自動で直すので、台本は漢数字のままでよく、`voice.read` も要らない（[`reading.ts`](../src/player/reading.ts)）。七十年や千八百八十二年は直さない。
- 同じ文を同じ声で頼み直しても、同じように聞こえる声が返る。読み違いは、頼み直しではなく、`voice.read` の書き方で直す（かな、カタカナ、読点の位置）。かなにすると悪くなる文もあるので、直した後にもう一度聞き取らせる。
- **漢字の読み違いは、`hear` では分からない。** 聞き取りは、意味の通る漢字に直して書く。「かねの箱」と読んだ声も「金の箱」と書かれ、`=` になる。`reads` で判定する（[`reads.ts`](../scripts/sound/reads.ts)、[使い方](../.claude/skills/theater-tale/reading.md)）。
  - 音をそのままかなで書き取るモデルに聞かせ、辞書が言う台本の読みと比べる。違う所は、どちらの読みが音に合うかを点数にし、6点以上を `✗` で出す。声を作った直後にも、新しい声だけを自動で判定する。
  - OpenJTalk と Sudachi の2つの辞書の読みが割れる漢字は、`?` で出す。OpenJTalk は「録って」を「ろくって」と読むので、1つの辞書だけでは見逃す。どちらが正しいかは、人かエージェントが文の意味で決め、`voice.read` に書く。数や、「はなし・ばなし」のような濁りの違いは、OpenJTalk のほうが間違えることも多いので、声が Sudachi の読みだったときだけ `?` で出す。
  - 確かめた値（2026-12-26）：わざと1語を読み違えた声は19本中19本、途中で切れた声と言葉が抜けた声は8本中8本ずつを見つけた。同じ言葉を2度言う声は、8本中3本だけ。正しいと思っていた219行では、2行を疑った。27作品の1,283行では48行を疑い、そのうち10行ほどは、声が正しく、辞書が間違っていた（札を「さつ」、七人を「しちにん」）。`✗` は、声と辞書のどちらが正しいかを、文の意味で見てから直す。
  - アクセント、間、気持ちの込め方は分からない。
  - 初めの1回だけ、モデル（383 MB）と辞書（350 MB）を `downloads/reads/` に取る。python3 の numpy・torch・transformers が要る。
- 聞き取りも間違える。同じ音の別の語（「教皇」と「強硬」）、名前、短い一言は、違って出ても声が正しいことがある。
- 速さと高さは、このモデルには頼めない。変えたいときは人の `voice` の `pace` と `high` で、作った後の音を直す。20声は初めから話し方が違うので、ふだんは書かない。

## LARM の API

既存の LARM の接続先と認証を使います。モデルは `theater-ja`、Agent Profile を指定する場合は `tts-theater` です。

### 声の目録

`GET /v1/audio/voices?model=theater-ja`

`voices` の各項目に、`id`、`display_name`、`description`、`group`、`age` が入っています。選択肢は、必ずこの応答から作ります。このリポジトリでは `bun scripts/sound/catalog.ts` が応答を [`scripts/sound/theater-voices.json`](../scripts/sound/theater-voices.json) に写し、音の棚（[`scripts/sound/shelf.ts`](../scripts/sound/shelf.ts)）と制作画面の選択肢がそれを読みます。

### 台詞の音声

`POST /v1/audio/speech`（`Content-Type: application/json`）

```json
{
  "model": "theater-ja",
  "voice": "boy-adventurous",
  "input": "ほら、森の向こうに明かりがついたよ！",
  "response_format": "wav"
}
```

- 応答は WAV のバイナリで、24 kHz・16 bit・モノラル。`mp3` は頼めない（400 が返る）ので、受け取ってすぐ MP3 に変える（[`keepVoice`](../scripts/sound/cut.ts)）。効果音と BGM は、MP3 で返すように頼む。
- 1回に送れるのは150字まで。通常は一文ずつ送る。
- 読みを指定したい漢字は、`input` だけをかなにする。

## 前の声

`maid`・`lady`・`dandy`・`fellow`・`butler` は、20声が入る前の声です。これを使っている作品が鳴らなくならないように棚に残してあり（`former`）、制作画面では、いま使っている人にだけ選択肢として出ます。新しい配役には使いません。VOICEVOX も使いません（利用者の決定、2026-12-25）。
