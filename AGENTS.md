# eumenes_background_theme 作業規則

## 3D 映像を作るとき

- 新作の原本は `works/<作品名>/main.ts` とその依存ファイル。エージェントが自分で TypeScript と three.js を書き、撮影、比較、修正、動画の検査まで行う。人の画面操作、Studio、作品登録、MCP、別の AI は要らない。
- `bun run film guide` で手引きを選び、必要なものだけ `bun run film guide film-start` のように開く。手引きの実体は `.agents/skills/film-*/SKILL.md`。素材は `bun run film catalog 検索語`、動きの実装は `film-animation`。[制作と出力](docs/film.md) と [動く見本](examples/film/) も参照できる。
- 手持ちの表現で足りなければ作品の隣にコードを足す。共通に使うブラウザーの関数は `film/`、Bun の処理は `scripts/film/` に置く。作品は配布物に含めず、`src/` から制作側を読まない。
- 同じ時刻を直接描けるようにする。前後の絵と試写を見て、採用した原本と検査済みの MP4 を返す。画像・動画・途中の生成物は `verification-reports/film/` に置く。音は事前に用意したものをオフラインで合成し、制作中に端末で鳴らさない。

## Eumenes から移ってきたエージェントへ

2026-12-24に、会話背景の作業場所は Eumenes の `packages/backdrops/` からこのリポジトリへ移った。続きの作業はここで行う。

- Eumenes の `packages/backdrops/` はもう無い。作り直さない。Eumenes の `vendor/backdrops/` と `node_modules/` の中身も直接直さない（次の取り込みで消える）。
- 人物、人物のシェーダー、光のリボン、メニュー、設定と、それらの設計書は Eumenes に残った。
- Eumenes の作業メモリーは、ここでは読まれない。背景について利用者が決めたことは、この文書の下の節に移してある。
- Eumenes の側で作業するときは、あちらの `AGENTS.md` に従う。サーバーを自分で起動・停止・再起動しない。
- 移す前の経緯は、Eumenes で `git log -- packages/backdrops` を見る。コードの最後の形は `e519b301`。

前からの設計書は、移す前の名前で書いてある。次のように読み替える。散歩と車窓の景色を作るコードは、2026-12-25にテーマから `src/places/` へ移した（`themes/walk/nature`・`tiny`・`city-scene.ts`・`street.ts` は `places/nature`・`house`・`town` へ、`themes/train` の景色は `places/railway` へ）。

| 前の場所（Eumenes） | 今の場所（ここ） |
| --- | --- |
| `packages/backdrops/…` | このリポジトリの根から同じパス |
| `web/src/domains/avatar/<部品やテーマ>/` | `src/parts/`、`src/themes/` |
| `web/src/domains/avatar/test/` の背景の試験 | `test/` |
| `tests/browser/avatar-{parts,birds,corrosion,sky}.*` | `browser/` の、`avatar-` を取った名前 |
| `tests/browser/avatar-space-evidence.spec.ts` | `browser/space.spec.ts` |
| `tests/browser/avatar-submarine.spec.ts` のうち、景色だけの試験 | `browser/submarine.spec.ts` |
| `docs/avatar.md` の景色の説明 | `docs/themes.md` |
| `verification-reports/images/<記録名>/` | 同じ名前。無ければ Eumenes の同じ場所を見る。新しい絵はここに出し、Eumenes には出さない |

| 前の命令 | 今の命令 |
| --- | --- |
| `bun run verify -- --domain backdrops`（古い設計書では `avatar`） | `bun run check` |
| `bun run --cwd packages/backdrops test` | `bun run test` |
| `bun x playwright test tests/browser/avatar-<名前>.spec.ts` | `bun run test:browser browser/<名前>.spec.ts` |
| `bun run dev:apply` | Eumenes で `bun run vendor:backdrops`、続けて `bun run dev:apply -- --web` |

ほかの `tests/browser/avatar-*`（`ribbons`・`flight`・`vision`・`space-timing` など）は、人物やメニューと合わせた試験なので Eumenes にある。コミットしていない変更も取り込んで見られるが、Eumenes にコミットできるのは、ここでコミットした物を取り込んだときだけ。

## 進め方

- main で作業する。作業ブランチは、頼まれたときだけ作る。コミットと push も、頼まれたときだけ行う。
- 大きな設計や、既存の設計を変える改修は、先に `spec/` に日付付きの名前で書いて `spec/README.md` の先頭に1行足し、合意を得てから作る。`docs/` には今の動作だけを書く。実装済み、検証済み、計画を区別する。
- 直したら `bun run check` を通す。検査の出力は失敗だけにする。
- `check`・`lint`・`fmt`・`test` のどれも、`bun` を残さない。起動元が消えると下の `bun` も終わり（`bunfig.toml` の `noOrphans`）、10分を超えた試験は `test/watched.ts` が止める。この2つを外さない。
- ブラウザー試験は、変えた部品やテーマのファイルを指して1つずつ走らせる。画面なしのブラウザーは消音にする。
- 整形、lint、試験、型検査、ビルドは bun の機能を使う。同じことをする道具を足さない。
- 使われなくなったコードは残さず消す。

## 境界

- 部品はテーマを知らない。テーマは他のテーマを知らない。外から読むのは three.js だけ。`src/play/` は Zod も読んでよい。
- `src/places/` は、散歩と車窓が通る場所を作って描く層。目の位置・向き・時刻・光を受け取り、道の進み方もテーマも知らない。`places/<名前>` 同士は読まない。テーマは場所と進み方を合わせ、`src/stages/` は場所から舞台を切り出す（[説明](docs/places.md)）。
- 台本を演じる層（`src/play/`・`src/player/`・`src/stages/`・`src/props/`）は、テーマを読まない。テーマも、この層を読まない。どの層が何を読んでよいかは[説明書の「層」](docs/play.md#層)の表のとおりで、`test/parts-boundary.test.ts` が確かめる。
- `src/algorithms/` は形を作る計算だけの層。部品もテーマも three.js も知らない。入口は `作る(値, 種)` の形にそろえる（[約束](docs/algorithms.md)）。
- `src/things/` は名前のある物を作る層。読むのは `src/algorithms/` と、日用品の材料の名前の型だけ。1点は、ファイル1つと `exports` の1行で足す（[足し方](docs/things.md)）。
- `src/rooms/` は値から部屋を作る層。読むのは `src/algorithms/`・`src/things/`・材料の名前の型だけ。窓や扉の種類は `src/things/` に、様式は `values.ts` に足す（[足し方](docs/rooms.md#足し方)）。シアターのふだんの室内は、この部屋の舞台 `room` を使う（利用者の決定、2026-12-26）。
- `src/spells/` は魔法の見た目を出す層。読むのは `src/algorithms/`・`src/parts/`・three.js だけ。場所と秒だけで絵が決まり、前のコマを覚えない。1種は、`plans.ts` の1項目、ファイル1つ、`exports` と `scripts/play/spells.ts` の1行ずつで足す（[足し方](docs/spells.md)）。
- 会話、感情、声、設定、API、React、会話の人物の GLB を持ち込まない。それらは Eumenes にある。`scripts/people/` で作るモブの人物はよい。
- 作品の制作画面（`studio/`）だけは別で、React、Hono、API、設定、データベースを使ってよい。それらは `studio/` の外へ出さず、`studio/` を外から読まない。既存の制作画面は Eumenes に入れず、新作の制作経路からも独立させる。決まりと検査の命令は [studio/README.md](studio/README.md) にある。
- 音を出さない。シアターだけは別で、見る人が「再生」を押してから、声・効果音・BGM を鳴らす（利用者の依頼、2026-12-25。[設計](spec/theater-sound-2026-12-25.md)）。音は LARM の API で前もって作り、番地と鍵は書かない。git に置く音は、見本の桃太郎の分（`scripts/sound/samples/momotaro/`）だけ（利用者の決定、2026-12-25）。
- 選択肢や `exports` を変えるときは、Eumenes の設定（`api/domains/settings/contracts/avatar-themes.ts`）とメニューも一緒に変える仕事になる。
- テーマ「モンサンミッシェル」（`src/themes/mont`）は Eumenes に入れない（利用者の決定、2026-12-25）。`package.json` の `files` で除いてあり、Eumenes の `api/application/vendor.test.ts` も確かめる。Eumenes のメニューや設定にも足さない。
- 版は、区切りで Eumenes に入れるときに最後の桁だけ上げる。

## 絵の決まり

- 速さは、Full HD・毎秒24コマを、シェーダー「標準」で満たせばよい。それ以上は軽くしない。
- モデルは、見た目に影響が無ければ頂点を減らす。目で見て分からない差は許す。絵は全部 WebP にする。
- 車、通行人、人混みなど、作り始めるときりがない物は、テーマに入れない。川の船はよい。モブの人物を作る道具（`scripts/people/`）はよい。テーマに置くかは、そのつど決める。
- 看板や標識の文字は、読める日本語や英字にせず、抽象的な記号にする。
- 造り物は物理に反しない形にする。道が渡る物は、人が本当に歩ける物にする（曲がった吊り橋や、尖った飛び石にしない）。
- 原色に近い色を使わない。灰色を4割ほど混ぜた落ち着いた色にする。

## 道具とファイル

- モデル作りに Blender などの道具を使ってよい。git に残すのは、最終の `.blend`、画面で使う GLB と WebP、作るスクリプト、人の作り手が使う縮小した人体データ（`scripts/people/people.bin`）とそのライセンスの写し、見本の音だけ。
  - 最終の `.blend` は `scripts/<作り元>/` の直下に、1つのモデルにつき1つ置く。
  - ほかのリポジトリへ渡す GLB は `models/<作り元>/` に置く（いまは Kakudo の物流の画面に渡す `models/logistics/` だけ）。Eumenes には配らず、テーマも部品も読まない。
  - 途中の物（作業中や版違いの `.blend`、`.blend1`、圧縮前の GLB、焼き込みの絵、確認の写真）は載せず、`verification-reports/` に出す。
- **Blender は、このMacで同時に2つまで動かす。** 誰が動かしたかを問わず、サブエージェントの分も数える。`scripts/workshop.ts` か `scripts/blender.ts` を通し、直接は起動しない。
- README の紹介用の絵だけは `docs/images/` に置く（512×512、WebP の品質60、1枚 100 KB 以下）。
- それ以外の確認用の絵と設計用の絵は git に入れない。`verification-reports/` に出す。`spec/` の文書には、確認した場面を文章で書く。
- 鍵、手元のパス、LAN のアドレスを書かない。このリポジトリは公開されている。
