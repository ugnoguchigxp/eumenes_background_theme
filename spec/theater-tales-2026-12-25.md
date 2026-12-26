# シアターの題材22：約3分で、笑いながら分かる台本

2026-12-26追記：利用者の指定により「引退に失敗した人」「チップの代わりに」「宇宙の配管工」「お礼は、パスタ三かご」は削除した。以下は制作当時の記録。

2026-12-25。**台本は実装・検証済み（絵と話は利用者の確認待ち）。** 最初の20本を見た利用者の指定で、同じ日に題材を2度入れ替え、そのあと全部を約3分に書き直した。

- 1度目の指定：シェイクスピアは「ロミオとジュリエット」と「ヴェニスの商人」だけ、神話はオデュッセウス・花嫁トール・八つの酒樽、イーロン・マスクは1本だけ、Google・ハサビス・ジョブズ・ザッカーバーグ・ブリン・ケラー・アインシュタイン・テスラから1本ずつ、タルムードから3本ほど。
- 2度目の指定：「宇宙の配管工」は残し、ほかの最近のできごとは、著名人の話2本に替える。ハサビスは「ゲーム少年がAIで科学の難問に挑む」に替える。ジェンスン・フアン「ファミレスから始まったNVIDIA」と、アラン・チューリング「機械は人間のふりができるのか」を足す。
- 3度目の指定：3分ほどを使って、解説する話にする。事実は曲げない。脚色と、大げさな演技はよい。できるだけ面白くする。

台本は `scripts/play/tales/<名前>.json` にある。`bun scripts/play.ts scripts/play/tales/<名前>.json <出力>.html` で、サーバー無しで開ける画面になる。

合意済みの次の題材「現代の台所」（[シアターを中心に据える](theater-center-2026-12-25.md)の6章）は変えない。この22本は、今ある6つの舞台で何が演じられて、何が足りないかを見るための物でもある。

## 題材

| | 題（名前） | 元の話 | 見どころ | 舞台 |
| --- | --- | --- | --- | --- |
| 1 | 三つの箱と、肉一ポンド（`three-caskets`） | ヴェニスの商人 | 借りたお金で、友達の肉を賭ける恋。見かけにだまされない男を、見かけでだます妻が救う | 石の広場 |
| 2 | 五日間の恋（`only-the-name`） | ロミオとジュリエット | 昼まで別の人に恋していた男と、しっかり者のジュリエット。走るなと言われて走る | 石の広場、寺の縁側 |
| 3 | 二十年の遅刻と、動かない寝台（`the-bed-that-cannot-move`） | オデュッセイア | 百八人が三年気づかない布。怪物をだました英雄が、最後に妻にだまされる | 昔の家 |
| 4 | 花嫁トール（`thor-the-bride`。[映画のカットで書き直した](theater-thor-the-bride-rewrite-2026-12-26.md)） | スリュムの歌 | 言い訳は同じで、巨人の王は何度でも信じる。笑われたくない神が、笑われてもいいと決める | 雪の村、雪の山道、巨人の館 |
| 5 | 八つの酒樽（`eight-barrels`。[約9分に書き直した](theater-eight-barrels-rewrite-2026-12-26.md)） | ヤマタノオロチ | 追い出されたことを隠す求婚と、くしにされた姫の言い分 | 川辺、山の川、農家、山の滝つぼ |
| 6 | 四度目の正直（`fourth-launch`。[約13分に書き直した](theater-fourth-launch-rewrite-2026-12-26.md)） | イーロン・マスク。ファルコン1の1〜4回目の打ち上げ（2006〜2008年） | 失敗の理由を1つずつ直す。飛行機の中でへこむロケットと、早とちりで引きずり出される技術者 | 管制室、作業場、飛行機の中、島 |
| 7 | まだ無い会社への小切手（`check-for-no-company`） | Google（1996〜1999年） | 背中をさするような名前、つづり間違い、銀行の窓口、2度断られた身売り | 寺の縁側、石の広場、昔の家 |
| 8 | ゲーム少年と、五十年の難問（`game-boy-and-proteins`） | デミス・ハサビス（1990年代〜2024年） | 乾杯より先にタンパク質の話をする友人の宿題を、三十年近くたって解く | 昔の家、石の広場、寺の縁側 |
| 9 | 一生、砂糖水を売るのか（`sugar-water`） | スティーブ・ジョブズ（1982〜1985年） | 求婚のような口説きと、傷つくペプシの部下。最後に残ったのは誘われたほう | 昔の家、庭の池、寺の縁側 |
| 10 | 十分で終わる会議（`ten-minute-meeting`） | マーク・ザッカーバーグ（2006年） | 十億ドルを断る社長と、立っていられない書記 | 昔の家 |
| 11 | 引退に失敗した人（`no-more-cafes`） | セルゲイ・ブリン（2019〜2025年） | 引退の計画に要るのは物理とカフェ。その片方が、地球から消える | 石の広場、駅のホーム、寺の縁側 |
| 12 | おかわり自由の席から（`coffee-refills`） | ジェンスン・フアンと NVIDIA（1993年〜） | 「あと三十日でつぶれる」と言い続けた会社と、三十年後の「やらない」 | 昔の家 |
| 13 | 舞台の上の一問一答（`helen-answers`） | ヘレン・ケラー（1920年） | しんみりするつもりのお客が、答えのたびにのけぞり、最後は腰を抜かす | 寺の縁側 |
| 14 | チップの代わりに（`instead-of-a-tip`） | アインシュタイン（1922年） | 小銭が無い先生の紙2枚。質素のすすめが、いちばん高くつく | 寺の縁側、石の広場 |
| 15 | 夕日と、回る磁石（`tesla-at-sunset`） | ニコラ・テスラ（1880年代） | 「決してできない」と言われた学生が、夕日の公園で、見えないモーターを回す | 石の広場、庭の池、昔の家。[書き直した版](theater-tesla-at-sunset-rewrite-2026-12-26.md)は、教室、石橋、公園、仕事場、学会 |
| 16 | 人間のふりをする機械（`pretending-to-be-human`） | アラン・チューリング（1950年） | カップを鎖でつなぐ変わり者が、人間らしさを決める。本物の人間が負ける | 駅のホーム、石の広場 |
| 17 | 怒らない先生と、片足の男（`on-one-foot`） | タルムード、シャバット31a | 先生を怒らせる賭けで怒ったのは自分。教えの全部が一行になり、また何十冊に戻る | 石の広場 |
| 18 | 天には、もう無い（`not-in-heaven`） | タルムード、バヴァ・メツィア59b | 木も川も壁も天の声も「証拠にならない」。いちばん気を使ったのは、壁 | 川辺 |
| 19 | 七十年の寝坊（`carob-for-grandchildren`） | タルムード、タアニート23a | 雨を3度も注文した人が、七十年待つ話を教わる | 石の広場、川辺 |
| 20 | 宇宙の配管工（`space-plumber`） | アルテミス2のトイレの修理（2026年4月） | まず切って、入れ直す。おしっこは「寄付」と言う | 昔の家 |
| 21 | 窓口まで来てください（`hung-up-on-the-pope`） | 教皇レオ十四世（2025年のできごと。2026年に報道） | 本人確認は全問正解なのに、電話が切れる。頭取も、ぶれない | 寺の縁側、石の広場 |
| 22 | お礼は、パスタ三かご（`three-baskets-of-pasta`） | レオナルド・ディカプリオ（2026年1〜4月） | 三十五年前の「パスタ、パスタ、もっとパスタ」が、三かごになって届く | 石の広場、昔の家、寺の縁側 |

## 決めたこと

- **語りが解説し、つっこむ。** 語りは、いきさつを短く説明したあと、一言で笑わせる（「婚活に、くじ引きを持ちこんだ父親でした」）。どの話も、いきさつ、仕掛け、ひねり、その後、の順に進み、最後の一言で初めの話に戻る。
- **驚くときは、大きく驚く。** のけぞる・腰を抜かす動き（`startle`）を、1本に3〜12回使う。見る場所の切り替えと、聞き手の目は、`seen: "by-rule"` に任せる。
- **盛るのは、作り物の人だけ。** 実在の人の大事な言葉は、確かめた言葉か、その訳のままにする。笑いは、語りと、書記・店の人・部下・銀行の人のような作り物の相手役が受け持つ。身ぶりは、実在の人も大げさにする。
- **無い物は、語りが「見立て」と言う。** 「この縁側を、にぎやかな寄席の舞台と思ってください」のように言い、舞台に無い物を、見えているようには語らない。
- **同じ人の別の姿と、血のつながる人は、同じ `seed` で作る。** トールと花嫁、ロキと侍女、若いスカリーと老いたスカリー、三十歳と六十歳のフアンは別の登場人物で、木を植えた人とその孫は、よく似た別の人になる。
- **服、ひげ、飾りは、全員に書く。** 書かないと種が決めるので、神話の人にネクタイやサングラスが付いた。
- **実在の人は、セル調の似顔絵（カリカチュア）として本人の特徴を似せる。** 2026-12-25に「髪・ひげ・服のほかは一般のモブのまま」から方針を改定した（[実在の人物を似せて作る](people-likeness-2026-12-25.md)）。骨格・目鼻・髪型・生え際・眼鏡・ひげ・しわを `scripts/people/portraits/` で管理し、`scripts/people/apply-portraits.ts` で台本へ展開する。フォトリアルな複製は行わない。本人のせりふは、記録や報道で確かめた言葉か、その訳にする。短い相づちや呼びかけのように、場面をつなぐ言葉だけは作った。ほかの人物と会話は作り物で、最後の語りがそう言う（14本とも。試験が確かめる）。18歳になっていない姿は出さず、少年のころのことは語りで言う。
- **古い話は、元の筋を変えない。** シェイクスピア、神話、タルムードの言葉と順番は、元のまま。足したのは、「私の、意見は」（クシナダヒメ）や「……え」のような、短い合いの手だけ。ロミオとジュリエットは大人の姿にして、年は言わない。二人の最期、求婚者との戦い、大蛇の退治は、見せずに語りで済ませる。

## 事実の出典

6〜22番のうち、事実や原文として言うことの出典。どれも2026-12-25に確かめた。このうち Inc. は、ページの本文を開けず、検索結果に出た抜粋で確かめた。

- **四度目の正直**：[Spaceflight Now（打ち上げの記録）](https://spaceflightnow.com/falcon/004/)、[Physics Today](https://physicstoday.aip.org/news/spacex-rocket-reaches-orbit-after-fourth-attempt)、[Space.com（3回目の失敗の原因）](https://www.space.com/5707-spacex-traces-rocket-failure-timing-error.html)、[Spaceflight Now（NASA との契約）](https://spaceflightnow.com/news/n0812/23crsawards/)、[Insider（輸送機の中でへこんだ機体。ダンとシーハン）](https://news.yahoo.com/early-spacex-engineer-crawled-inside-193625328.html)、[Wikipedia（六週間のところを一週間で直した）](https://en.wikipedia.org/wiki/Falcon_1_Flight_4)、[Wikipedia（最後のお金だった）](https://en.wikipedia.org/wiki/Falcon_1)。（この行は書き直す前の版の出典。今の版は[記録](theater-fourth-launch-rewrite-2026-12-26.md)にある。）用意したお金が三回分だったことは、[番組の紹介文](https://talk1200boston.iheart.com/featured/the-john-batchelor-show/content/2025-08-31-867-the-john-batchelor-show-1-liftoff-elon-musk-and-the-desperate-early-day/)による。
- **まだ無い会社への小切手**：[Interesting Engineering](https://interestingengineering.com/culture/almost-everything-you-need-to-know-about-googles-history)、[Inc.（アイザックソン）](https://www.inc.com/walter-isaacson/how-google-got-its-start.html)、[Google の社史](https://about.google/our-story/)、[Wikipedia（バックラブ、つづり、車庫、エキサイトに断られた値段）](https://en.wikipedia.org/wiki/History_of_Google)。だれがつづりを間違えたのかは話が割れているので、言わない。車へ小切手を取りに行った、二人目がすぐ続いた、という細部は話が割れているので、言わない。
- **ゲーム少年と、五十年の難問**：[MIT Technology Review（酒場の友人、「今が、その時だ」、誤差）](https://www.technologyreview.com/2022/02/23/1045016/ai-deepmind-demis-hassabis-alphafold/)、[ノーベル財団の聞き取り（チェス、ゲームから始まった）](https://www.nobelprize.org/prizes/chemistry/2024/hassabis/1924974-transcript-from-an-interview-with-demis-hassabis/)、[Wikipedia（チェスの賞金、17歳で作ったゲーム、断ったお金、二億種類）](https://en.wikipedia.org/wiki/Demis_Hassabis)、[Wikipedia（囲碁の第二局と第四局）](https://en.wikipedia.org/wiki/AlphaGo_versus_Lee_Sedol)、[Fortune（奥さんが何度も切った電話）](https://fortune.com/2024/10/09/google-deepmind-leaders-hassabis-and-jumper-win-nobel-prize-for-chemistry/)
- **一生、砂糖水を売るのか**：[CNBC（スカリーの回想）](https://www.cnbc.com/2018/05/29/what-ex-apple-pepsi-ceo-john-sculley-learned-from-steve-jobs.html)、[MIT Sloan Management Review（雇われたのは間違いだった）](https://sloanreview.mit.edu/article/steve-jobs-the-way-john-sculley-tells-it)、[Low End Mac（跳ねるペプシのふた、飲み比べの広告、ニューヨークの散歩）](https://lowendmac.com/2006/growing-apple-with-the-macintosh-the-sculley-years/)。着任の日は4月8日と11日に割れるので、「四月」とだけ言う。話した場所（ニューヨークの部屋のバルコニーとも言う）は、本文で確かめられなかったので、言わない。
- **十分で終わる会議**：[Yahoo News](https://sg.news.yahoo.com/inside-mark-zuckerberg-controversial-decision-160000331.html)、[Atlanta Black Star](https://atlantablackstar.com/2013/03/13/legendary-entrepreneur-venture-capitalist-peter-thiel-talks-facebook-at-sxsw/)、[Axios（一兆ドル、2021年6月）](https://www.axios.com/2021/06/28/facebook-market-value-surpasses-trillion-first-time)。春に断ったと報じられた七億五千万ドルは [Wikipedia](https://en.wikipedia.org/wiki/History_of_Facebook)、ヤフーの事業が買われたことは [Fortune](https://fortune.com/2017/06/13/verizon-closes-yahoo-acquisition/)。「四分の一は君の物だ」は、ティールとブライヤーの二人の言葉として伝わる。
- **引退に失敗した人**：[Fortune](https://fortune.com/2025/12/15/sergey-brin-spiraling-before-returning-to-google-gemini-retirement/)、[Yahoo Finance](https://finance.yahoo.com/news/google-cofounder-sergey-brin-said-164402843.html)、[The Bridge Chronicle（次のスティーブ・ジョブズだと思った）](https://www.thebridgechronicle.com/tech/sergey-brin-reflects-on-steve-jobs-ambition-stanford-mp99)。「じゃじゃーん」（Ta-da）まで入った引用は、検索結果の抜粋で確かめた。
- **おかわり自由の席から**：[NVIDIA（飲み放題、皿洗い、席の札）](https://blogs.nvidia.com/blog/nvidia-dennys-trillion/)、[CNBC（作り方を知らなかった）](https://www.nbcnewyork.com/news/business/money-report/jensen-huang-started-his-2-trillion-company-nvidia-at-a-dennys-breakfast-booth/5382747/)、[Fortune（やらない、百万倍）](https://fortune.com/2023/10/23/nvidia-ceo-jensen-huang-tech-startup-entrepreneur/)。社名のいきさつ、セガの五百万ドル、「あと三十日」、給料の一か月分、百万個は [Wikipedia](https://en.wikipedia.org/wiki/Nvidia)。どれも、のちに語った言葉を、そのときの場面に置いた。店の名前は言わない。働いていた店と、会社を作る相談をした店を、同じとする報道と、別とする報道がある。
- **舞台の上の一問一答**：[Travalanche（1920年2月、パレス劇場）](https://travsd.wordpress.com/2013/06/27/stars-of-vaudeville-182-helen-keller/)、[M. Leona Godin（問いと答え）](https://drmlgodin.com/2016/10/helen-keller-plays-vaudeville/)、[C-SPAN（同じ答え）](https://www.c-span.org/clip/booknotes/user-clip-clip-helen-keller-a-life/3168234)、[Perkins（質問の紙）](https://www.perkins.org/helen-kellers-vaudeville-q-and-a/)、[Neatorama（寄席は楽しい）](https://neatorama.com/2012/11/12/Helen-Keller-Vaudeville-Star)。答えは、先に考えて練習してあった物とされる。
- **チップの代わりに**：[Live Science](https://www.livescience.com/60771-einstein-happiness-letter-auctioned.html)、[NPR](https://www.npr.org/sections/thetwo-way/2017/10/25/560004689/einsteins-note-on-happiness-given-to-bellboy-in-1922-fetches-1-6-million)、[My Modern Met](https://mymodernmet.com/albert-einstein-happiness-theory-imperial-hotel-note/)。小銭が無かったのか、相手が断ったのかは、分かっていないので、台本でも両方を言う。
- **夕日と、回る磁石**：[テスラの自伝](https://rastko.rs/istorija/tesla/ntesla-autobiography.html)。唱えた詩は、ゲーテの『ファウスト』。先生が無理だと言った授業、百冊近い本、五万ドルの冗談も、自伝にある。
- **人間のふりをする機械**：[チューリングの1950年の論文](https://web.mit.edu/practicum/www/turingab.htm)、[IEEE Spectrum（百だけ違う答え）](https://spectrum.ieee.org/untold-history-of-ai-why-alan-turing-wanted-ai-to-make-mistakes)、[Jones と Bergen の論文（73%、2025年）](https://arxiv.org/abs/2503.23674)。73%は、人間のふりをするよう指示したときの値なので、「人間のふりをするAIは」と言う。論文の例の間違いが、わざとだったのかは、分かっていない。ガスマスク、自転車の鎖、カップの鎖、走って行く会議は [Wikipedia（同僚の回想）](https://en.wikipedia.org/wiki/Alan_Turing)。
- **タルムードの3本**（英訳の本文を読んだ）：[シャバット31a](https://www.sefaria.org/Shabbat.31a)、[バヴァ・メツィア59b](https://www.sefaria.org/Bava_Metzia.59b)、[タアニート23a](https://www.sefaria.org/Taanit.23a)
- **宇宙の配管工**：[Business Today](https://www.businesstoday.in/latest/trends/story/im-the-space-plumber-astronaut-christina-koch-turns-artemis-ii-toilet-glitch-into-viral-moment-523993-2026-04-03)、[Astronomy](https://www.astronomy.com/space-exploration/artemis-2-crew-fixes-toilet-can-now-pee-in-it/)、[CBC](https://www.cbc.ca/news/science/artemis-2-space-toilet-pee-poo-9.7158322)、[Wikipedia（三百二十八日）](https://en.wikipedia.org/wiki/Christina_Koch)。アポロ十号の交信と「寄付」の言い方は、Astronomy にある。
- **窓口まで来てください**：[Chicago Sun-Times](https://chicago.suntimes.com/pope-leo-xiv/2026/05/06/pope-leo-bank-phone-call-address-change)、[USA TODAY](https://www.yahoo.com/news/articles/pope-leo-called-banks-customer-171823518.html)。友人の神父が集まりで話したことで、銀行と教皇庁の発表ではない。
- **お礼は、パスタ三かご**：[EntertainmentNow](https://entertainmentnow.com/news/nikki-glaser-leo-pasta-golden-globes/)、[Star](https://www.yahoo.com/entertainment/celebrity/articles/nikki-glaser-wondered-leonardo-dicaprio-172417057.html)。交際相手の年をからかう冗談は、使わない。ディカプリオには、せりふを付けない。

## 確かめたこと

- 22本とも、`check` の間違いは0件（`test/tales.test.ts`。長さは140〜220秒に収まることも確かめる）。
- 長さは152〜211秒。5秒を超える無言は0本、一番長い無言は4.7秒。声の長さは文字数からの見積もりなので、本物の声を付けると変わる。
- 1つの絵が続く時間は、一番長くて18秒。話す人の顔の高さの中央は、作品ごとに12.9〜20.4%（`scripts/judge/rules.ts` の数え方。約1分だった版は7.8〜11.5%）。
- 22本の画面を画面なしのブラウザーで開き、全編を毎秒4コマ、合わせて14,493コマ描いて、間違いは0件。
- 組ごとの絵を、22本とも全部、目で見た。見て直したこと：昔の家の上がりかまちに立つ人が、背中しか写らない（9場面。戸口か台のそばに移した）。前の場面の剣や棒を、持ったまま次の場面に出る（2本。先に置かせた）。長くて間が空く歩き（2か所）。

話が面白いか、せりふが自然かは、まだだれも採点していない。

## 出せなかった物

22本を書いた時に、語りの見立てで逃げた物（その後、時代の服は[衣装](../scripts/people/README.md)で、飲む動きと電話は[持っている物を使う](../docs/play.md#持っている物を使う)で、大蛇は[首と尾の小物](theater-eight-barrels-2026-12-25.md)で、花嫁のベールと首飾りは[身に着ける物](../docs/play.md#身に着ける物)で、出せるようになった）。次に登録する候補になる。紙、かご、槌、剣、棒、樽、カップ、たらい、金・銀・鉛の箱は、3分の版を書くときには登録してあったので、そのまま使った。

| 足りない物 | 困った題材 |
| --- | --- |
| 時代の服（着物は「八つの酒樽」で使った。古代の長衣、鎧、ベール、花嫁衣装、大正の服） | 1〜4、13〜15、17〜19 |
| 室内の舞台（会議室、店、劇場、管制室、ホテル、船の中） | 6〜10、12〜14、20、22 |
| 座る、片足で立つ、眠る、抱き合う、手に字を書く動き | 6、8、10〜13、17、19 |
| 飲む、食べる動き | 3〜5、11、12 |
| 電話 | 21 |
| 舞台が変わること（木が抜ける、川が逆に流れる、木が育つ） | 18、19 |
| 弓（2026-12-26 に[出せるようになった](theater-signs-2026-12-26.md)） | 3 |

一番効くのは、室内の舞台、時代の服、座る動きの3つ。このうち室内の舞台は、次の題材「現代の台所」で1つ目ができる。
