# シアターの制作画面

[作品](../docs/play.md)を作り、試写し、書き出すための画面です。Hono の API と React の画面を、1つの Bun のサーバーが同じ番地で配ります。ログインは無く、作品は手元の SQLite に入ります。土台は [hono-standard](https://github.com/ugnoguchigxp/hono-standard) のログイン無しの版です。Eumenes には入れません。Eumenes などのアプリは MCP で使います。

## 始め方

```bash
cd studio
bun run bootstrap # 根と studio の部品、.env、データベースを用意する
bun run dev
```

直した物は、別の端末で `bun run apply` を打ち、画面を読み込み直すと入ります。保存しただけでは変わりません。起動に失敗したときは、前のビルドに戻ります。

初めての `bootstrap` が、`.env` に MCP の合言葉（`MCP_TOKEN`）を作ります。

## できること

| 場所 | すること |
| --- | --- |
| 作品一覧（`/`） | 空・見本2つ・JSON から作る、開く、消す |
| 制作（`/works/<id>`） | 左で場面・人・小道具、右で脚本のカード、中央で試写。直すとすぐ舞台に出て、自動で保存する。箱・たらい・刀などの11点は、大きさや材料も選べる。カードの複製、取り消し、やり直し、履歴。試写は、前と次の場面への移動、0.5〜2倍の速さ、見る場所の切替ができる |
| 観ながら言う（試写の下） | 「もう一度」「上から見せて」「止めて」のような操作は、すぐに効く。それ以外の言葉は AI に渡る。舞台は今の組の終わりで待ち、直しが通ると、その先から続く。**もう観た所は変わらない。** 「この人はだれ？」のような問いには、言葉で答える |
| AI に頼む | 選んだカードや場面を指して、言葉で直しを頼む。手元の `claude` 命令が書き、1つの版になる。取り消せる。同時に1つだけ |
| 見る（`/works/<id>/play`） | 書き出す HTML と同じ物を、そのまま開く |
| HTML に書き出す | サーバー無しで開ける1つのファイル。約 6 MB で、そのうち作品だけの分は数 KB |

- 間違いのある作品も保存できます。間違いは、カードの所に、直し方と一緒に出ます。上の「間違いがNつあります」を押すと一覧が開き、選んだ所へ移ります。書き出しは、間違いが無くなってからです。
- 試写の速さと、選んだ見る場所は、作品には入りません。見る場所は、次の場面に入ると作品どおりに戻ります。
- 画面の文は、いまは日本語だけです。
- 作品は、使った舞台・小道具・人の版を覚えます。部品の版が変わると、その場面は「今の版に替える」を押すまで演じず、書き出せません。押した後も取り消せます（[版の決まり](../docs/play.md#版)）。
- 作品の版は消えません。取り消しは元の版へ移るだけです。
- 中身が壊れて開けない作品は、その画面で前の版を選んで続けられます。
- 絵を描く装置が無いブラウザーでも、試写の無いまま脚本を直せます。
- ほかの窓や MCP が同じ作品を直すと、3秒ほどで画面へ入ります。打ちかけの直しは、新しい版に当て直します。

## MCP

`/mcp`（Streamable HTTP）に、`Authorization: Bearer <MCP_TOKEN>` を付けてつなぎます。`MCP_TOKEN` が無ければ開きません。32文字より短い合言葉では、サーバーが起動しません。

| 道具 | すること |
| --- | --- |
| `list_parts` | 使える舞台・立ち位置・小道具・人の特徴と、書き方の決まり。初めに読む |
| `list_works`、`read_work` | 一覧、1つの作品 |
| `create_work`、`edit_work`、`undo_work` | 作る、編集の並びで直す、元の版へ戻す |
| `export_work` | HTML を、データベースの隣の `exports/<id>.html` に書き出し、その場所を答える。作品を消しても、このファイルは残る |

直す道具には、見たときの `revision` を渡します。先に誰かが直していれば、何もせずに今の作品を返します。

作品を自分で上演しながら書き足すアプリは、`edit_work` に `played`（いま演じている場面と組の番号）も渡します。もう観た所が変わる直しは、全部断ります。

## 守り

- このMacからの要求だけに答えます。`HOST` をほかの機械から届く番地に変えても、よその機械からの要求は断ります。
- `Host` が `localhost`・`127.0.0.1`・`[::1]` と自分のポートの組でない要求は断ります。別の名前からは開けません。
- `Origin` が付いた要求は、API も `/mcp` も、自分の番地からだけ受けます。同じMacの別のポートのページも断ります。
- AI に書かせる `claude` には、`MCP_TOKEN` と `DATABASE_URL` を渡しません。サーバーを止めると、書いている途中の `claude` も止めます。
- 「見る」画面だけは、CSP が別です。中に書いてあるプログラムのハッシュだけを許します。

## 命令

| 命令 | すること |
| --- | --- |
| `bun run dev`、`bun run apply` | 開発サーバーを立てる、直した物を入れる |
| `bun run build`、`bun run start` | 画面を `dist-web/` に作る、それを配るサーバーを立てる |
| `bun run verify` | 型、lint、整形、試験とカバレッジ、ビルド。**サーバーを立てる試験を含む** |
| `bun run verify:local` | `verify` から、ポートを開く試験だけを除いた物。除く物は [scripts/verify.ts](scripts/verify.ts) の `OPENS_A_PORT` |
| `bun run verify:e2e` | 画面なしの Chromium で開く。サーバーは立てず、ポートも開かない。初めは `bun run --bun playwright install chromium` |
| `bun run format` | 整形する |
| `bun run audit` | 部品の弱点を調べる |
| `bun run db:generate`、`bun run db:migrate` | `api/db/schema.ts` から SQL を作る、当てる |
| `bun run db:backup <新しいファイル>` | 動いているデータベースの控えを取る |
| `bun run db:verify-backup <控え>`、`bun run db:restore <控え> <新しいファイル>` | 控えを調べる、新しいファイルに戻す。今あるファイルには上書きしない |

## 決まり

- 根の [AGENTS.md](../AGENTS.md) に従います。React、Hono、API、設定は `studio/` の中だけに置きます。
- `studio/` の外を読む所は、`shared/` の [play.ts](shared/play.ts)（両側）、[stage.ts](shared/stage.ts)（画面だけ）、[making.ts](shared/making.ts)（サーバーだけ）の3つにまとめます。根の場所は [shared/root.ts](shared/root.ts) の `repositoryRoot()` に聞きます。
- three.js はここの `package.json` に書きません。2つあると舞台と画面で別の物になるので、根の `node_modules` の物を使います。試験の `sharp` も根の物です。
- Zod は根と同じ版に固定します。上げるときは両方を一緒に上げます。
- HTTP の受け答えは `api/routes/`、業務の判断は `api/modules/<名前>/`、API と画面が共有する形は `shared/schemas/` に置きます。道は `api/app/hono.ts` に登録します。
- 作品を変える判断は [api/modules/works/works.ts](api/modules/works/works.ts) だけにあります。画面、AI、MCP は、同じ関数を呼びます。
- 答えに10秒より長くかかる道には、[api/middleware/patient.ts](api/middleware/patient.ts) を付けます。付けないと、Bun が通信を切ります。
- 画面は、行き先を `web/src/routes/`、1枚の画面を `web/src/views/`、それぞれの部品を `web/src/domains/<名前>/` に置きます。
- **3Dを描くファイルは `web/src/domains/stage/drawn/` に置きます。** ここだけはカバレッジの線（ファイルごとに行と関数の95%）から外れ、`tests/e2e/` で絵を見て確かめます。
- ファイルや Worker の番地は `new URL("./file", import.meta.url)` と書きます。[scripts/neighbours.ts](scripts/neighbours.ts) がビルドのときに `/assets/` の番地へ替え、替えられない書き方があるとビルドを止めます。
- `tests/e2e/` は [tests/e2e/studio.ts](tests/e2e/studio.ts) の `test` を使います。画面の通信に、本物の API が答えます。画面に誤りが出ると試験は落ちます。
- 表を変えたら、`drizzle/` の SQL と `drizzle/meta/` を一緒に残します。
