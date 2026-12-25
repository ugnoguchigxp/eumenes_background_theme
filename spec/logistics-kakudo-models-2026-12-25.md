# Kakudo への指示書：フォークリフトの死角のデモに、本物のモデルを入れる

2026年12月25日　**渡した指示書。Kakudo 側で実装中**　[設計書](logistics-sim-2026-12-25.md)の段5

Kakudo で `examples/forklift-visibility/` を作っているエージェントへの指示書です。Kakudo の `9102d28`（死角の試作）を読んで書きました。「確認」はこのリポジトリで動かすか測ったこと、「仮」は根拠がまだ無い値です。

## 目的

箱で描いているフォークリフト・荷・棚を、できあがった GLB のモデルに差し替えます。そのとき、**画面の絵と死角の判定が食い違わないように、先に計算の側の箱をモデルに合わせます。** モデルだけ替えると、画面では柱に隠れている人が「見える」と判定されます。

利用者は「軽ければ軽いほどよい、見た目が変わらない限り」と決めています。モデルの作り直しや、ほかのモデルの追加は、この仕事に入りません。

## 受け取る物

公開リポジトリ [`eumenes_background_theme`](https://github.com/ugnoguchigxp/eumenes_background_theme) の `models/logistics/`。ライセンスは MIT です。使うコミットは、`git log -1 --format=%H -- models/logistics` で出る、これらを最後に変えたコミットです。

| ファイル | 大きさ | 三角形 | SHA-256 |
| --- | ---: | ---: | --- |
| `forklift.glb` | 234,464 バイト | 6,149 | `82dcd6361f18b0512c9a02efa15f4e3b5f233aa2e71d4d4081e77fd1fdfd5a64` |
| `pallet.glb` | 45,236 バイト | 766 | `1ea190d5eb0413d77c982a91accb2a0fae5642713eac6aa61d922eb0fa396c2c` |
| `rack.glb` | 30,400 バイト | 112 | `0dadd0e87ba81e749433595d3ff53bfd1fe15907762aea5bb65465a34dfc77cf` |

はじめに渡した `581f4dd` の版から、車の後ろの陰の継ぎ目と、棚の足とマストの上端のちらつきを直し、少し軽くしました。名前、親、原点、下の計算の箱は変わりません。`581f4dd` で作り始めていたら、最後に作業2の命令を新しいコミットで走らせ直すだけです。

単位はメートル、上が +y、正面が +z、+x は車の左です。Kakudo の設計書の約束と同じです。`GLTFLoader` だけで読めます。

| 名前 | 親 | 原点（モデルの原点から） | 使い方 |
| --- | --- | --- | --- |
| `body` | – | (0, 0, 0) | 前輪・座席・ヘッドガードを含む |
| `mast` | `body` | (0, 0.15, 0.79) | 傾けない間は、そのまま |
| `inner` | `mast` | 同上 | 内側のマスト。**Kakudo の約束に無い部品。** フォークの半分だけ上げる |
| `forks` | `mast` | (0, 0, 0.9375) | 上げ下げ |
| `load` | `forks` | (0, −0.065, 1.4875) | 空の節。ここに `pallet.glb` を差す |
| `steer` | `body` | (0, 0, −0.7225) | y まわりに `pose.steer` だけ回す。向きは今の箱と同じ |
| `pallet` | – | 底の中央 | 1.1×1.1×0.144 |
| `goods` | `pallet` | (0, 0.144, 0) | 縦の倍率が、荷だけの高さ（m）になる。幅と奥行は 1.05 |
| `frame` | – | (−0.665, 0, 0) | 棚の柱の枠1つ。間口が n なら n+1 個 |
| `beam` | – | (0, 1.9, 0) | 1段分の前後の梁。原点は載せる面。床の段には要らない |

- 棚のモデルの原点は、間口の中央・通路側の面・床です。柱と梁の奥行は 0 から −1.1 です。
- 形は、節そのものではなく、下の `<名前>-shape` に付いています。`-shape` は自分の位置と倍率を持つので、`InstancedMesh` にするときは掛け合わせます。
- `getObjectByName("pallet")` から下をたどって最初に見つかる形は、`goods` の物のことがあります。必ず `pallet-shape` を名前で取ります（初めに間違えて、棚のパレットが描かれませんでした）。

## 作業1：計算の箱をモデルに合わせる

3D の描画は箱のまま、先にここだけを終わらせます。

### 車（`vehicle.ts`）

今の箱とモデルに光線を当てて、車のまわり（前後左右 6〜8 m まで、0.25 m おき）の床・900 mm・1,500 mm の点が隠れるかを比べました（確認。荷なし、目の高さ 1.6375 m）。運転席の絵は中央の目から描くので、「中央の目」の差がそのまま絵と計算の食い違いになります。

| 箱 | 中央の目で食い違う点 | 5点の判定が食い違う点 |
| --- | ---: | ---: |
| 今の箱 | 13.1% | 0.6% |
| 下の表の箱 | 2.9% | 0.4% |

いちばん大きな原因は、ヘッドガードの柱の位置です。モデルの前の柱は 0.2 m ほど後ろへ傾いています。

| 部品 | 左右 x | 高さ y | 前後 z |
| --- | --- | --- | --- |
| `mast` 柱（左右2本） | ±0.168〜0.352 | 0.08〜1.97 | 0.71〜0.85 |
| `mast` 上の横木 | −0.352〜0.352 | 1.87〜1.96 | 0.694〜0.774 |
| `body` ヘッドガードの前の柱（左右2本） | ±0.393〜0.455 | 0.78〜1.93 | 下端 0.576〜0.643、上端 0.366〜0.435。高さを4等分し、それぞれの真ん中の高さの値を使う |
| `body` ヘッドガードの後ろの柱（左右2本） | ±0.393〜0.455 | 0.92〜1.93 | 下端 −0.640〜−0.571、上端 −0.577〜−0.508。高さを2等分する |
| `body` 屋根 | −0.5〜0.5 | 1.93〜1.98 | −0.62〜0.47 |
| `forks` 背もたれの左右の柱 | ±0.404〜0.436 | u+0.18〜u+0.92 | 0.860〜0.893 |
| `forks` 背もたれの上の枠 | −0.436〜0.436 | u+0.89〜u+0.92 | 0.860〜0.893 |
| `forks` 下の取り付け部 | −0.436〜0.436 | u+0.18〜u+0.45 | 0.860〜0.9375 |
| `forks` フォーク（左右2本） | ±0.190〜0.290 | u〜u+0.035 | 0.9375〜1.8575 |
| `load` パレット | ±0.55 | L〜L+0.144 | 0.9375〜2.0375 |
| `load` 荷 | ±0.525 | L+0.144〜L+積荷の高さ | 0.9625〜2.0125 |

- L は今の `liftHeight`（パレットの底、0.15）です。**u = L + 0.065** は、フォークをいちばん下げた所からの上がり幅です。フォークはパレットの底より 100 mm 上の穴に入るので、上面は L + 0.1 になります。今の箱では、フォークがパレットの下にあります。
- 後部の箱は、上端を 1.0 から **0.91** に下げます。モデルの重りの上端が 0.906 だからです。車から 5 m 以内で、5点の判定が食い違う点が 1.26% から 0.76% に減ります（確認。目の間隔 0.075 m）。車の真後ろの答えが少し変わります。
- 車体の残り3つの箱（下部、座席、前の覆い）は、今のままで足ります。
- フォークの上の横板（±0.427、高さ u+0.105〜u+0.179、前後 0.858〜0.902）と、内側のマストの上端（柱の箱より 8 cm 上に出る）は、箱に入れなくても判定は変わりません（確認）。絵に箱を重ねると、その分だけずれて見えます。屋根の箱も、モデル（左右 ±0.46、前端 0.506）と少し違いますが、同じく判定は変わりません。
- `inner` は `mast` の箱に含めたので、箱の部品の名前は増やさなくて済みます。

目の間隔の初期値は、0.10 m から **0.075 m** に替えます。[ISO 13564-1:2012 の見本](https://cdn.standards.iteh.ai/samples/51092/bef932dd188e4da0bc94259dccc5581e/ISO-13564-1-2012.pdf)で、前進走行の試験の灯りが1つおきに 75 mm 離れているためです。変えられる範囲（0.05〜0.20）はそのままでよいですが、つまみの刻みは 0.075 を選べる 0.005 にします。目の高さは仮のままです。

### 棚（`site.ts`）

棚の柱を計算に足します。今は、最初の荷が棚の端から始まっていて、柱の入る場所がありません。

- 棚の長さを 8 から **8.06**（1.33×6＋0.08）にする。
- 荷の始まりを、棚の端から **0.155** ずらす。間口 i の荷の中央は、端から 0.705＋1.33×i。
- 柱を足す。幅（棚に沿う向き）0.08、奥行 0.07、高さ 4.0。中心は、端から 0.04＋1.33×i（i は 0〜6）。棚の手前と奥の面に1本ずつで、棚1つに14本。太さと高さは仮。
- `bounds` の上端は、荷の上端と柱の 4.0 の高いほうにする。`sight.ts` は先に `bounds` で外すので、直さないと「低い」「なし」で柱の上が抜ける。
- 荷は、車の積荷と同じくパレットと荷の2つの箱に分ける。荷は四方が 25 mm ずつ小さい。
- 梁の寸法は今のままで、モデルと 2 mm 以内で合う。斜めの筋かい（太さ 20〜36 mm）は計算に入れず、仮定の欄に書く。

**柱を足すと、答えが変わります。** Kakudo の今の `sight.js` に上の箱を渡して測った参考値です（確認。通路 3.5 m、道の 7.5 m の位置、座席 0.95 m、積荷 1.10 m）。

| 棚の荷 | 人が「見えない」：今 | 車の箱を直す | 棚の長さと荷も直す | 柱も足す | 目の間隔も 0.075 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 高い | 72.4% | 72.5% | 71.8% | 73.5% | 73.6% |
| 低い | 0.0% | 0.1% | 0.1% | **8.4%** | **10.4%** |
| なし | 0.0% | 0.1% | 0.1% | **8.4%** | **10.4%** |

通路を斜めに見通すと柱が何本も重なるため、荷が無くても隠れる場所が出ます。間違いではなく、今まで落ちていた結果です。次も一緒に直します。

- 「低い」「なし」で `share` が 0 になると決めている試験。**通すために数字を合わせるのではなく、下の手計算の配置を先に足し、** 柱のせいで増えたと確かめてから、新しい線を決める。
- README、画面の仮定、設計書の「棚の柱は計算に入れていない」と、荷の高さごとの割合。「低い」にすると見えるという説明にも、柱の陰は残ると足す。
- 1つの高さの計算は、「低い」で 9 ms から 16 ms、「なし」で 4 ms から 9 ms になった（この Mac の Bun）。ブラウザーで、1秒に5回の計算が間に合うかを見る。

手計算の配置：目は今の試験と同じ5点（高さ 1.6、左右 −0.2〜0.2）、柱は左右 ±0.04、高さ 0〜4、前後 5.00〜5.07。床の (0, 0, z) は、いちばん外の目からの線が柱の奥の面で 0.2×(1−5.07/z) を通るので、これが 0.04 になる z = 6.3375 が境目です。**z = 6.3 は「見えない」、6.4 は「見える」** です。

## 作業2：GLB を `.js` に直す

`index.html` を直接開くとブラウザーは隣の GLB を読ませないので、base64 にした `.js` をリポジトリに入れます。

- 元のリポジトリの場所とコミットを受け取り、`git show <コミット>:models/logistics/<名前>.glb` で読む命令を1つ作る。作業中のファイルは読まない。
- 出した `.js` の先頭に、元のリポジトリ、コミット、SHA-256、作り直す命令、MIT の著作権表示を書く。手元のパスは書かない。
- 元のリポジトリが手元に無くても、デモと試験が動くこと。中身が SHA-256 と合うことは、試験で確かめる。
- 3つ合わせて約 426 KB になる。`.gitattributes` に、ほかの生成物と同じ印を付ける。

`three-dependencies.mjs` に `GLTFLoader`（`three/addons/loaders/GLTFLoader.js`）、`InstancedMesh`、`Matrix4` を足して束を作り直します。束は約 570 KB から約 648 KB になります（確認）。同じ束を使うほかの3つのデモも、表示を確かめます。

## 作業3：描画を差し替える（`forklift-scene.js`）

次の形で動くことを、Kakudo の three.js 0.187.0、同じ照明とカメラ、`file://` で確かめました。計算の箱を線で重ねると、棚も車もモデルと重なります。書き方は Kakudo に合わせて変えて構いません。

```js
// Reads the models once; what it gives back is put together anew for every site.
async function readModels(THREE, files) {
  const read = async base64 => {
    const bytes = Uint8Array.from(atob(base64), letter => letter.charCodeAt(0));
    const { scene } = await new THREE.GLTFLoader().parseAsync(bytes.buffer, "");
    scene.updateMatrixWorld(true);
    return scene;
  };
  const [forklift, pallet, rack] = await Promise.all([read(files.forklift), read(files.pallet), read(files.rack)]);
  return { forklift, pallet, rack };
}
// One part of a model at many places. Its mesh is the node "<name>-shape" below it, with a place and a scale of its own.
function repeated(THREE, scene, name, places) {
  const [node, mesh] = [name, name + "-shape"].map(called => scene.getObjectByName(called));
  const own = node.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const all = new THREE.InstancedMesh(mesh.geometry, mesh.material, places.length);
  places.forEach((place, index) => all.setMatrixAt(index, place.clone().multiply(own)));
  return all;
}
const [BAY, FIRST, DECK] = [1.33, .705, .144];
// racks: [{ min: { x, z }, max: { x } }]. goods: height above the pallet, 0 for none.
function buildRacks(THREE, { rack, pallet }, racks, { bays, levels, levelPitch }, goods) {
  const turned = (x, y, z, tall = 1) => new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, y, z).scale(new THREE.Vector3(1, tall, 1));
  const [frames, beams, pallets, cartons] = [[], [], [], []];
  for (const { min, max } of racks) {
    for (let bay = 0; bay <= bays; bay += 1) frames.push(turned(max.x, 0, min.z + .04 + bay * BAY));
    for (let bay = 0; bay < bays; bay += 1) {
      const z = min.z + FIRST + bay * BAY;
      for (let level = 0; level < levels; level += 1) {
        if (level) beams.push(turned(max.x, level * levelPitch, z));
        if (!goods) continue;
        pallets.push(turned((min.x + max.x) / 2, level * levelPitch, z));
        cartons.push(turned((min.x + max.x) / 2, level * levelPitch + DECK, z, goods));
      }
    }
  }
  const group = new THREE.Group();
  group.add(repeated(THREE, rack, "frame", frames), repeated(THREE, rack, "beam", beams));
  if (goods) group.add(repeated(THREE, pallet, "pallet", pallets), repeated(THREE, pallet, "goods", cartons));
  return group;
}
// lift: height of the pallet's underside. loadHeight: from there to the top of the goods, or null.
function buildForklift(THREE, { forklift, pallet }, lift, loadHeight) {
  const model = forklift.clone();
  const up = lift + .065;
  model.getObjectByName("forks").position.y += up;
  model.getObjectByName("inner").position.y += up / 2;
  if (loadHeight !== null) {
    const load = pallet.clone();
    const goods = load.getObjectByName("goods");
    goods.scale.y = Math.max(loadHeight - DECK, .001);
    goods.visible = loadHeight - DECK > .01;
    model.getObjectByName("load").add(load);
  }
  return model;
}
```

`buildRacks` には `site.racks` の `bounds` を渡します。`goods` は荷だけの高さなので、「高い」は 1.7−0.144、「低い」は 1.35−0.144 です。例では寸法を直に書きましたが、Kakudo では計算の側の値を読みます。

- **読み込みは待たせない。** モデルが読めるまでは今の箱を描き、読めたら差し替える。読めなかったときは箱のまま動かす。待つ間に `dispose` された場合と、WebGL の文脈が失われた場合も壊れないようにする。
- モデルを読むのは1回だけ。設定を変えるたびに呼ばれる `load` では、置き直すだけにする。形・材質・絵は使い回し、`dispose` のときに一度だけ捨てる。`InstancedMesh` は作り直すたびに `dispose` する。
- 床を押したときの当たり判定（`solids`）は、計算の箱で続ける。描かない箱でも `Raycaster` は当たる。
- `colorAt` は床以外の子を隠して色を読む。モデルも同じ `stage` の子にすれば、そのまま動く。
- 座席の高さを変えても、モデルの座席は動かない（座面のいちばん高い所は 0.99 m）。画面の仮定に書く。
- 計算の側は、モデルの有無を知らないままにする。
- 例の `buildForklift` は車だけを返す。毎回の `draw` で後輪を回すので、`steer` の節も一緒に渡す。

## 合格の線

| 確かめること | 線 |
| --- | --- |
| 手計算の配置 | 今ある11の配置と、柱の配置が合う |
| 差し替えの前後 | 同じ条件で、床の色と歩行者の判定が1つも変わらない（作業1の後と、作業3の後を比べる） |
| 絵と計算 | 運転席の絵に計算の箱を線で重ねて、マスト、ヘッドガード、棚の柱、荷が重なる。左右も前後も取り違えていない |
| パレット | 棚でも車でも、荷の下に木のパレットが見える |
| 直接開く | `file://` で開け、外への通信が無い |
| 読めないとき | モデルの `.js` を外すと、箱で動く。WebGL 2 が無いときは、今までどおり平面図で動く |
| 今までの試験 | `node --test examples/forklift-visibility/*.test.cjs` と、`KAKUDO_DEMOS=forklift-visibility npm test --prefix tests/browser` と、束を共有するデモの試験が通る |

## 守ること

- このリポジトリ（`eumenes_background_theme`）には書き込まない。モデルに直す所が見つかったら、測った値を付けて知らせる。
- 柱の太さ、フォークリフトの細部の位置は仮の値で、実機で測っていない。画面と README に「仮定」と書く。「安全」「危険が減る」とは書かない。
- コミット、push、サーバーの扱いは、利用者と Kakudo の決まりに従う。

## 確かめていないこと

- Safari と Firefox での読み込み。確かめたのは画面なしの Chromium だけ。
- 古い機械での速さ。M4 の Mac では、読み込みが約17ミリ秒だった。棚8つと車を1回描くときの三角形は約12万。
- 上の割合は1つの場所での値。ほかの場所や通路の幅では測っていない。
