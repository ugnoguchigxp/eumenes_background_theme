/** What the pages call things and say of them, in Japanese. */
import type {
	Act,
	angles,
	CameraHow,
	Event,
	Fault,
	Gesture,
	heights,
	Kind,
	LightHow,
	Mood,
	Pairing,
	Sign,
	sizes,
	State,
	Use,
	Weather,
	Work,
} from "../../src/play";
import { models } from "../../src/props/modelled/plans";
import { stationStages } from "../../src/stages/station/plan";
import { cockpitWords, words as ofCockpits } from "../rooms/cockpit-words";
import { horseWordOf, horseWords } from "../horses/words";
import { roomWords, wordFor, words as ofRooms } from "../rooms/words";
import { sounds, voices } from "../sound/shelf";
import { stationWordOf, stationWords } from "../stations/words";
import { made } from "./made";
import { spells, spellWords } from "./spells";

/** By the names in ./registered.ts. */
const names: Record<string, string> = {
	...Object.fromEntries(
		Object.entries({ ...made, ...models, ...sounds, ...voices }).map(
			([name, { label }]) => [name, label],
		),
	),
	"river-bank": "川辺",
	bank: "土手の上",
	"washing-place": "洗い場",
	shallows: "浅瀬",
	upstream: "川上",
	"river-flow": "川の流れ",
	wide: "全体",
	medium: "寄り",
	above: "上から",
	"giant-peach": "大きな桃",
	dughole: "掘った穴",
	"bank-close": "土手の上に寄る",
	"bank-beside": "土手の上の隣",
	"old-house": "昔の家",
	door: "戸口",
	table: "台の前",
	beside: "台の前の隣",
	stove: "かまどの前",
	step: "上がりかまち",
	baby: "赤ん坊",
	veil: "ベール",
	"garden-pond": "庭の池",
	path: "庭の小道",
	"path-end": "橋のたもと",
	"path-end-beside": "橋のたもとの隣",
	bridge: "橋の上",
	"bridge-beside": "橋の上の隣",
	"bridge-far": "橋の奥",
	"at-the-path-end": "橋のたもとに寄る",
	"on-the-bridge": "橋の上に寄る",
	"temple-veranda": "お寺の縁側",
	far: "縁側の左の方",
	middle: "障子の前",
	"middle-beside": "障子の前の隣",
	"step-stone": "沓脱石の所",
	near: "縁側の右の方",
	"near-beside": "縁側の右の方の隣",
	"at-the-doors": "障子の前に寄る",
	"at-the-post": "縁側の右の方に寄る",
	"to-the-garden": "縁側に沿って",
	"stone-square": "石畳の広場",
	glasshouse: "温室の前",
	meeting: "待ち合わせの角",
	"meeting-beside": "待ち合わせの角の隣",
	square: "広場の口",
	"square-beside": "広場の口の隣",
	tower: "塔の手前",
	"at-the-meeting": "待ち合わせの角に寄る",
	"on-the-square": "広場の口に寄る",
	"along-the-street": "通りに沿って",
	"station-platform": "駅のホーム",
	"station-hall": "駅の中",
	"station-front": "駅前",
	"ticket-window": "切符売り場の前",
	"before-gate": "改札の手前",
	"beyond-gate": "改札の向こう",
	"hall-middle": "待合室の真ん中",
	"hall-middle-beside": "待合室の真ん中の隣",
	"hall-side": "待合室の奥",
	"at-the-gates": "改札に寄る",
	"at-the-ticket-window": "切符売り場に寄る",
	forecourt: "駅前の真ん中",
	"forecourt-beside": "駅前の真ん中の隣",
	"forecourt-left": "駅前の左の方",
	"forecourt-right": "駅前の右の方",
	"steps-foot": "駅の階段の下",
	"door-beside": "戸口の隣",
	"at-the-steps": "駅の階段の下に寄る",
	"platform-left": "ホームの左の方",
	waiting: "電車を待つ所",
	"waiting-beside": "電車を待つ所の隣",
	"train-door": "ドアが開く所",
	"train-door-beside": "ドアが開く所の隣",
	"platform-right": "ホームの右の方",
	"at-waiting": "電車を待つ所に寄る",
	"at-the-train-door": "ドアが開く所に寄る",
	"along-the-platform": "ホームに沿って",
	"mountain-trail": "山の尾根道",
	"trail-start": "山道の手前",
	"trail-start-beside": "山道の手前の隣",
	"trail-quarter": "山道の途中",
	"trail-middle": "山道の真ん中",
	"trail-middle-beside": "山道の真ん中の隣",
	"trail-middle-across": "山道の真ん中の向かい",
	"trail-further": "山道の先の方",
	"trail-end-across": "山道の奥の向かい",
	"trail-end-beside": "山道の奥の隣",
	"trail-end": "山道の奥",
	"from-the-trail-end": "山道の奥から",
	"at-the-trail-start": "山道の手前に寄る",
	"at-the-trail-end": "山道の奥に寄る",
	"facing-the-trail-middle": "山道の真ん中の向かいに寄る",
	"facing-the-trail-end": "山道の奥の向かいに寄る",
	"bamboo-path": "竹林の道",
	"grove-start": "竹林の手前",
	"grove-start-beside": "竹林の手前の隣",
	"grove-quarter": "竹林の途中",
	"grove-middle": "竹林の真ん中",
	"grove-middle-beside": "竹林の真ん中の隣",
	"grove-middle-across": "竹林の真ん中の向かい",
	"grove-further": "竹林の先の方",
	"grove-end-across": "竹林の奥の向かい",
	"grove-end-beside": "竹林の奥の隣",
	"grove-end": "竹林の奥",
	"from-the-grove-end": "竹林の奥から",
	"at-the-grove-start": "竹林の手前に寄る",
	"at-the-grove-end": "竹林の奥に寄る",
	"facing-the-grove-middle": "竹林の真ん中の向かいに寄る",
	"facing-the-grove-end": "竹林の奥の向かいに寄る",
	"steam-street": "蒸気の街の商店街",
	"shops-start": "商店街の手前",
	"shops-start-beside": "商店街の手前の隣",
	"shops-quarter": "商店街の途中",
	"shops-middle": "商店街の真ん中",
	"shops-middle-beside": "商店街の真ん中の隣",
	"shops-middle-across": "商店街の真ん中の向かい",
	"shops-further": "商店街の先の方",
	"shops-end-across": "商店街の奥の向かい",
	"shops-end-beside": "商店街の奥の隣",
	"shops-end": "商店街の奥",
	"from-the-shops-end": "商店街の奥から",
	"at-the-shops-start": "商店街の手前に寄る",
	"at-the-shops-end": "商店街の奥に寄る",
	"facing-the-shops-middle": "商店街の真ん中の向かいに寄る",
	"facing-the-shops-end": "商店街の奥の向かいに寄る",
	"waterfall-basin": "山の滝つぼ",
	"fall-path": "滝の前の道",
	"fall-path-beside": "滝の前の道の隣",
	"fall-path-across": "滝の前の橋の向こう",
	"pool-shore": "滝つぼの手前の草地",
	"pool-side": "その草地の、沢から遠い方",
	"pool-edge": "滝つぼの水際",
	"pool-corner": "滝つぼの水際の端",
	"pool-shore-across": "沢の向こうの草地",
	"pool-side-across": "沢の向こうの草地の、沢から遠い方",
	"pool-edge-across": "沢の向こうの水際",
	"pool-corner-across": "沢の向こうの水際の端",
	"low-by-the-pool": "滝つぼの草地を低く",
	"close-to-the-pool": "滝つぼの草地に寄る",
	"low-on-the-fall-path": "滝の前の道を低く",
	"ground-of-the-fall-path": "滝の前の道の足もと",
	"on-the-fall-path": "滝の前の道に寄る",
	"across-the-brook": "沢の向こうに寄る",
	kitchen: "いまの台所",
	sink: "流しの前",
	cooker: "こんろの前",
	"by-the-fridge": "冷蔵庫の前",
	dining: "食卓の前",
	"dining-beside": "食卓の前の隣",
	"dining-end": "食卓の端",
	"counter-left": "流しの横の台",
	"counter-right": "こんろの横の台",
	"table-middle": "食卓の真ん中",
	"table-corner": "食卓の角",
	tap: "蛇口",
	fire: "こんろ",
	icebox: "冷蔵庫",
	light: "灯り",
	counter: "調理台に沿って",
	stovetop: "こんろの上に寄る",
	tabletop: "食卓の上に寄る",
	"into-the-fridge": "冷蔵庫の中をのぞく",
	room: "部屋",
	"behind-table": "机の向こう",
	"behind-table-beside": "机の向こうの隣",
	"floor-middle": "部屋の真ん中",
	"floor-middle-beside": "部屋の真ん中の隣",
	"by-the-window": "窓の前",
	"inside-door": "扉の内側",
	"table-seat": "机の席",
	"table-seat-beside": "机の隣の席",
	"at-the-table": "机に寄る",
	"at-the-window": "窓の前に寄る",
	"at-the-door": "扉の前に寄る",
	cockpit: "操縦室",
	captain: "機長席の前",
	"first-officer": "副操縦士席の前",
	"behind-the-seats": "操縦席の後ろ",
	observer: "補助席の前",
	"by-the-locker": "棚の前",
	console: "中央の台",
	"captains-seat": "機長席",
	"first-officers-seat": "副操縦士席",
	"observers-seat": "補助席",
	"from-the-door": "扉から操縦席へ",
	"over-the-console": "中央の台に寄る",
	"to-the-door": "操縦席から扉へ",
	"table-stool": "食卓の腰掛け",
	"table-stool-beside": "食卓の隣の腰掛け",
	"table-stool-end": "食卓の端の腰掛け",
	"step-beside": "上がりかまちの隣",
	"step-edge": "上がりかまちの縁",
	"step-edge-beside": "上がりかまちの縁の隣",
	edge: "縁側の縁",
	"edge-beside": "縁側の縁の隣",
	"boards-middle": "障子の前の板の間",
	"boards-middle-beside": "障子の前の隣の板の間",
	"veranda-edge": "縁側の縁の席",
	"veranda-edge-beside": "縁側の縁の隣の席",
	bench: "ベンチの前",
	"bench-beside": "ベンチの前の隣",
	"bench-middle": "ベンチの上",
	"bench-seat": "ベンチの席",
	"bench-seat-beside": "ベンチの隣の席",
	"at-the-bench": "ベンチに寄る",
	"stone-town": "石の町の広場",
	"mud-village": "土壁の村の広場",
	"log-yard": "丸太の家の庭",
	"city-park": "町の公園",
	farmland: "畑の中の道",
	"stone-quay": "石の岸壁",
	"front-steps": "住宅の前の階段",
	"shopping-street": "いまの商店街",
	"seaside-town": "海辺の町の広場",
	"apartment-court": "集合住宅の中庭",
	"canvas-tent": "中庭のテントの中",
	ring: "馬の立つ所",
	"by-the-horse": "馬の右肩のわき",
	"by-the-horse-beside": "馬の右肩のわきの隣",
	"facing-the-horse": "馬の左前",
	"before-the-horse": "馬の足もとの前",
	easel: "馬の正面の札の所",
	"behind-the-easel": "札の裏",
	"behind-the-easel-beside": "札の裏の隣",
	"left-beside": "左の方の隣",
	"right-beside": "右の方の隣",
	"stable-door": "馬小屋の前",
	stable: "馬小屋の戸口",
	"into-the-stable": "馬小屋の中",
	gate: "奥の出口",
	"far-side": "テントの口",
	"the-hat": "馬の前足と、わきの人の帽子",
	"the-brim": "わきの人の、帽子のつばだけ",
	"the-card": "馬の足もとごしの札",
	"from-the-left": "左から",
	"from-the-right": "右から",
	"from-the-back": "馬の後ろから",
	"from-the-gate": "奥の出口から",
	"at-the-stable": "馬小屋に寄る",
	"festival-square": "夏祭りの広場",
	centre: "広場の真ん中",
	"centre-beside": "広場の真ん中の隣",
	left: "左の方",
	right: "右の方",
	back: "奥の方",
	"back-beside": "奥の方の隣",
	"mid-street": "通りの真ん中",
	"mid-street-beside": "通りの真ん中の隣",
	"left-side": "通りの左側",
	"right-side": "通りの右側",
	further: "少し先",
	"further-beside": "少し先の隣",
	"down-the-street": "通りのずっと先",
	foot: "段の下",
	"foot-beside": "段の下の隣",
	"foot-left": "段の下の左の方",
	"foot-right": "段の下の右の方",
	landing: "踊り場",
	"landing-beside": "踊り場の隣",
	top: "段の上",
	"top-beside": "段の上の隣",
	promenade: "岸の真ん中",
	"promenade-beside": "岸の真ん中の隣",
	"by-the-water": "水ぎわ",
	"by-the-water-beside": "水ぎわの隣",
	"on-the-path": "小道の真ん中",
	"on-the-path-beside": "小道の真ん中の隣",
	"on-the-path-left": "小道の左の方",
	"on-the-path-right": "小道の右の方",
	"at-the-left": "左の方に寄る",
	"at-the-right": "右の方に寄る",
	"at-the-back": "奥の方に寄る",
	"further-along": "少し先に寄る",
	"further-back": "少し先に寄る",
	"on-the-landing": "踊り場に寄る",
	"at-the-top": "段の上に寄る",
	"at-the-water": "水ぎわに寄る",
	"stone-bridge": "石橋の架かる川",
	"edo-canal": "江戸の堀と赤い橋",
	"water-town": "中国の水郷",
	"bascule-bridge": "いまの町の跳ね橋",
	"dutch-canal": "オランダの運河と跳ね橋",
	"lily-pond": "睡蓮の池",
	"forest-pond": "森の池",
	"mid-bridge": "橋の真ん中",
	"mid-bridge-beside": "橋の真ん中の隣",
	"left-bank": "左の岸",
	"left-bank-beside": "橋の左のたもと",
	"right-bank": "橋の右のたもと",
	"right-bank-beside": "右の岸",
	"up-the-river": "左の岸の奥",
	"up-the-river-beside": "左の岸の奥の隣",
	upriver: "川上の水の上（こちら向き）",
	downriver: "手前の水の上",
	"downriver-outbound": "手前の水の上（奥向き）",
	"upriver-outbound": "川上の水の上",
	"towards-us": "手前へ下る流れ",
	"away-from-us": "奥へ上る流れ",
	"low-over-the-water": "水面すれすれから",
	drawbridge: "跳ね橋",
	"bank-left": "池のほとりの左の方",
	"bank-right": "池のほとりの右の方",
	jetty: "桟橋の上",
	"jetty-beside": "桟橋の上の隣",
	"on-the-jetty": "桟橋に寄る",
};
export const times = {
	morning: "朝",
	day: "昼",
	evening: "夕方",
	night: "夜",
};
export const weathers = {
	clear: "晴れ",
	cloudy: "くもり",
	rain: "雨",
	snow: "雪",
	fog: "霧",
} satisfies Record<Weather, string>;
export const pauses = { short: "短い", usual: "ふつう", long: "長い" };
/** How many times as fast as usual a work can be watched. */
export const speeds = [0.5, 1, 1.5, 2].map((speed) => ({
	value: String(speed),
	label: `${speed}倍`,
}));
export const paces = {
	slow: "ゆっくり",
	usual: "ふつう",
	fast: "はやく",
	run: "走って",
	crouch: "中腰で",
};
export const deeds = {
	narrate: "語り",
	say: "せりふ",
	walk: "歩く",
	look: "見る",
	pickUp: "拾う",
	putDown: "置く",
	give: "渡す",
	open: "開ける",
	comeOpen: "ひとりでに開く",
	use: "使う",
	feel: "表情",
	startle: "驚く動き",
	sit: "座る",
	stand: "立ち上がる",
	gesture: "身ぶり",
	together: "2人で",
	drift: "流れる",
	act: "動物の動き",
	cast: "魔法",
	shot: "見る場所",
	light: "照明",
	wait: "間",
} satisfies Record<Event["do"], string>;

/** How a picture is taken that is not one of the stage's shots as it stands. */
export const filmings: Record<CameraHow, string> = {
	follow: "歩く人に付いていく",
	"over-shoulder": "相手の肩越しに見る",
	face: "顔に寄る",
	"push-in": "ゆっくり寄っていく",
	low: "地面の近くから見る",
	round: "ゆっくり回りこむ",
	"pull-out": "ゆっくり離れていく",
};

/** What something alive does that is no person. */
export const creatureActs: Record<Act, string> = {
	walk: "歩く",
	trot: "小走りで行く",
	canter: "駆ける",
	tap: "前足で地面をたたく",
	paw: "前足で地面をかく",
	nod: "うなずく",
	shake: "首を横に振る",
	look: "見る",
	eat: "食べる",
	nuzzle: "鼻をすり寄せる",
	graze: "草を食べる",
	shy: "驚いて身を引く",
	nip: "かみつこうとする",
	strain: "首をねじって見ようとする",
	droop: "首を垂れる",
	neigh: "いななく",
	snort: "鼻を鳴らす",
	rear: "後ろ足で立ち上がる",
};
/** How much is seen of what whoever asks does unawares. */
export const signsSeen: Record<Sign, string> = {
	slight: "ほんの少し",
	plain: "見て分かるほど",
	stoop: "深くかがんだまま",
};

export const lightings: Record<LightHow, string> = {
	spotlight: "スポットライト",
	shock: "強い光（驚き）",
	gloom: "暗くする（落ち込み）",
	radiant: "神々しく",
	off: "演出なし（自然光）",
	auto: "自動に戻す",
};

/** What is done with a thing that somebody has. */
export const doings = {
	drink: "飲む",
	call: "電話で話す",
	show: "見せる",
	cut: "切る",
	swing: "振る",
	pour: "注ぐ",
	"turn-on": "つける",
	"turn-off": "止める",
	open: "開ける",
	close: "閉める",
	"put-on": "着ける",
	"take-off": "外す",
	lower: "下ろす",
	lift: "めくる",
	eat: "食べる",
	wipe: "拭く",
	stir: "混ぜる",
	wash: "洗う",
	aim: "狙って構える",
	guard: "構えて身を守る",
	write: "書く",
	mend: "直す",
	dig: "掘る",
	ready: "剣を構える",
	slash: "斬りかかる",
	parry: "剣で受ける",
	drive: "運転する",
	"take-out": "懐から出す",
	"put-away": "懐へしまう",
	bend: "曲げようと力む",
	string: "弦を張る",
	shoot: "矢を射る",
	toast: "乾杯する",
} satisfies Record<Use, string>;

/** How a thing may be that has two states. */
export const states = {
	empty: "空",
	full: "入っている",
	off: "止まっている",
	on: "ついている",
	closed: "閉まっている",
	open: "開いている",
	lowered: "下りている",
	raised: "めくってある",
	strung: "弦が張ってある",
	unstrung: "弦が外れている",
	kept: "懐の中",
} satisfies Record<State, string>;

export const startles = {
	back: "のけぞる",
	flinch: "小さくびくっとする",
	reel: "打たれて顔がそれる",
	down: "腰を抜かす",
	flat: "仰向けに倒れる",
	slip: "すっころぶ",
	prone: "前にばったり倒れる",
	asleep: "横になって眠る",
	totter: "ぐらついてこらえる",
	stagger: "2歩よろけて踏ん張る",
} satisfies Record<Extract<Event, { do: "startle" }>["how"], string>;

export const gestures = {
	bow: "お辞儀をする",
	wave: "手を振る",
	point: "指さす",
	beckon: "手招きする",
	clap: "手をたたく",
	cheer: "両手を上げて喜ぶ",
	pray: "手を合わせる",
	think: "あごに手を当てて考える",
	"shake-head": "首を横に振る",
	refuse: "いやいやと手を振る",
	"thumbs-up": "親指を立てる",
	"thumbs-down": "親指を下に向ける",
	"fist-pump": "ガッツポーズをする",
	clench: "拳を震わせる",
	stamp: "じだんだを踏む",
	despair: "頭を抱える",
	shy: "恥ずかしがる",
	pose: "かっこつける",
	cheek: "頬に手を添える",
	whisper: "口に手を添えて、ひそひそ話す",
	"call-out": "口に手を添えて、大声で呼ぶ",
	brood: "考える人のポーズをする",
	laugh: "腹を抱えて笑う",
	weep: "目をぬぐって泣く",
	relief: "胸をなで下ろす",
	myself: "自分の胸に手を当てる",
	"face-palm": "額に手を当てて呆れる",
	listen: "耳に手を当てて聞く",
	shrug: "肩をすくめる",
	count: "指を折って数える",
	rap: "机をこつこつたたく",
	"so-big": "両手を広げて大きさを示す",
	peer: "手をかざして見る",
	hush: "口に指を当てて、しいっと言う",
	kneel: "片ひざをついて頼む",
	search: "ポケットを探る",
	stretch: "伸びをする",
	doze: "こっくりして、はっと起きる",
	"one-foot": "片足で立つ",
	"square-up": "拳を構える",
	punch: "殴りかかる",
	kick: "蹴る",
	block: "両腕で受ける",
	dodge: "身をかわす",
} satisfies Record<Gesture, string>;

export const pairings = {
	"hold-hands": "手を取り合う",
	"shake-hands": "握手をする",
	"hand-spelling": "手のひらに指で文字をつづる",
	hug: "抱き合う",
	dance: "手を取って踊る",
	grapple: "組み合って押し合う",
} satisfies Record<Pairing, string>;

export const faces = {
	calm: "いつもの顔",
	glad: "うれしい",
	laughing: "笑う",
	surprised: "驚く",
	angry: "怒る",
	troubled: "困る",
	sad: "悲しい",
	relieved: "ほっとする",
	smirk: "ニヒルに笑う",
	blazing: "怒って目が燃える",
	smitten: "見とれる",
} satisfies Record<Mood, string>;

/** What may be asked of a thing (./made.ts), and the words to choose from: some of them stand for something else on a stage. */
const values: Record<string, string> = {
	// (What else has one of its names goes by it: whoever knows that it is a room asks `inRoom`.)
	...horseWords,
	...stationWords,
	...roomWords,
	...spellWords,
	wide: "幅",
	deep: "奥行き",
	high: "高さ",
	lid: "蓋",
	bands: "帯",
	stuff: "材料",
	seat: "座面",
	back: "背もたれ",
	rise: "背もたれの高さ",
	lean: "背もたれの傾き",
	arms: "ひじ掛け",
	top: "上の面",
	stands: "脚の形",
	cover: "張り地",
	legs: "脚の数",
	splay: "脚の開き",
	wood: "木の種類・塗り",
	spout: "注ぎ口の長さ",
	grip: "持ち手",
	side: "側の高さ",
	holds: "中身",
	hoops: "たが",
	belly: "膨らみ",
	rim: "縁の幅",
	uneven: "ゆがみ",
	ear: "耳",
	long: "長さ",
	ground: "地面",
	colour: "色",
	blade: "刃の形",
	edge: "刃の傷み",
	sheath: "鞘",
	metal: "金具",
	wheel: "ハンドル",
	jaw: "口の形",
	head: "頭の長さ",
	shape: "頭の形",
	thick: "太さ",
	like: "形",
	says: "書いてある物",
	handle: "弦",
	shows: "描かれた人",
	does: "していること",
	nut: "ナット",
	livery: "機体の塗り分け",
	paintline: "塗りの境目",
	climb: "尾へ向かう上がり",
	hue: "色合い",
	darkness: "色の濃さ",
	piping: "差し色",
	fin: "尾翼",
	engines: "エンジン",
	marks: "縁の目印",
	drink: "飲み物",
	reach: "先の長さ",
	fall: "水の落ちる高さ",
	hinge: "扉の軸",
	clear: "床からの隙間",
	plump: "柔らかさ",
	pillows: "小さい枕",
	headboard: "頭の側の板",
	headrise: "頭の側の板の高さ",
	fabric: "布",
	footboard: "足の側の板",
	posts: "四隅の柱",
	bedding: "寝具",
	headside: "頭の側",
	thickness: "厚み（1がふつう）",
	mark: "どのロゴか",
	board: "後ろの板",
	foot: "台",
	trim: "天板の縁",
	base: "脚の材料",
	leg: "脚の太さ",
	below: "天板の下",
	cloth: "掛ける布",
	town: "家並み",
	houses: "家を建てる側",
	floors: "家の階数（最大）",
	gaps: "家と家のあき",
	shops: "店の多さ",
	beyond: "遠くの景色",
	sunset: "夕日の沈む側",
	floor: "地面",
	border: "縁に立てる物",
	steps: "段の高さ",
	centre: "真ん中の物",
	trees: "木の並べ方",
	tree: "木の種類",
	tall: "木の高さ",
	lamps: "街灯の並べ方",
	lamp: "街灯の種類",
	benches: "ベンチの数",
	bins: "ゴミ箱の数",
	planters: "植木鉢の数",
	bollards: "車止めの数",
	tables: "テーブルの数",
	water: "水の幅（メートル）",
	bank: "水ぎわの造り",
	lilies: "睡蓮の多さ",
	bridge: "橋の種類",
	arch: "橋の反り",
	rail: "橋の欄干",
	paint: "色",
	bridgeLamps: "橋の街灯の数",
	boats: "舟の数",
	boat: "舟の種類",
	puddles: "雨の日の水たまりの多さ",
	snow: "雪の日の雪の深さ（メートル）",
	winding: "川の曲がり具合",
	kind: "種類",
	words: "書いてある文",
	letters: "字の高さ",
	hand: "書き方",
	slant: "行の傾き（度）",
	ink: "字の色",
	runs: "縦書き・横書き",
	from: "書き始め",
	wiped: "消し跡",
	face: "板面の高さ",
	up: "板面の下端の高さ",
	behind: "裏の面",
	frame: "枠の材料",
	tray: "粉受け・ペン置き",
	lens: "レンズ",
	profile: "輪の断面",
	stoneSize: "石の大きさ",
	gem: "石の材料",
	count: "重ねる数",
	charm: "飾り",
	accent: "玉と飾りの材料",
	drop: "垂れる長さ",
	pendant: "下げる飾り",
	pendantSize: "下げる飾りの大きさ",
	font: "書体",
	weight: "線の太さ（0がふつう）",
	depth: "奥行き（字の高さを1とする）",
	edges: "縁の形",
	bevel: "縁を落とす量（1がふつう）",
	sides: "側面と背面の材料",
	stretch: "字の横幅（1がふつう）",
	spacing: "字の間",
	rows: "行の間（1がふつう）",
	align: "行のそろえ方",
	curve: "弧に並べる角度（度）",
	lies: "敷き方",
	form: "全体の形",
	ends: "端の始末",
	second: "2つ目の色",
	much: "巻いた量・ひだの数",
	pile: "毛の長さ（1がふつう）",
	loops: "毛の先",
	shine: "つや（0がふつう）",
	pattern: "模様",
	third: "3つ目の色",
	wet: "濡れ具合",
	wear: "すり減り",
	outline: "縁取り",
	outlineStuff: "縁取りの材料",
	outlineWide: "縁取りの太さ（1がふつう）",
	on: "支え",
	support: "支えの材料",
};
const words: Record<string, string> = {
	...ofRooms,
	...spellWords,
	flat: "平ら",
	round: "丸い",
	square: "四角い",
	none: "なし",
	iron: "鉄",
	brass: "真鍮",
	tin: "ブリキ",
	enamel: "ほうろう",
	oak: "オーク",
	walnut: "くるみ",
	beech: "ぶな",
	lacquer: "漆塗り",
	wood: "木",
	bare: "金属のまま",
	three: "3本",
	four: "4本",
	"lacquer-red": "朱塗り",
	gold: "金",
	silver: "銀",
	lead: "鉛",
	nothing: "なし",
	washing: "洗濯物",
	sheet: "シーツ",
	cotton: "綿布",
	"cotton-blue": "青い綿布",
	linen: "麻布",
	bamboo: "竹",
	curved: "反った刃",
	straight: "まっすぐな刃",
	whole: "傷みなし",
	chipped: "大きく欠けた刃",
	sword: "剣",
	pole: "丸い棒",
	crook: "曲がった握りの杖",
	branch: "木の枝",
	recurved: "両端が反り返った形",
	rule: "平たい物差し",
	lines: "細かい字",
	words: "大きな字",
	map: "地図",
	paper: "白い紙",
	pages: "古い紙",
	kraft: "茶色い紙",
	glaze: "青い釉薬",
	stoneware: "素焼き風",
	porcelain: "白い磁器",
	over: "上に掛かる弦",
	bread: "パン",
	fruit: "果物",
	pasta: "乾いたパスタの束",
	wicker: "籐",
	"wicker-dark": "濃い籐",
	straw: "わら",
	lady: "貴婦人",
	fool: "あほう",
	ring: "丸",
	wedge: "三角",
	all: "手つかず",
	bones: "骨だけ",
	set: "合わせてある",
	away: "よけてある",
	misses: "自分の腕に掛けている",
	falls: "エンジンが止まって落ちる",
	swings: "大きく揺れて回る",
	"goes-dark": "映像が切れる",
	strikes: "追突する",
	parts: "五秒待って切り離す",
	circles: "地球を回る",
	pressed: "空気に押されてへこむ",
	pops: "元の形に戻る",
	cracked: "ひびの入ったナット",
	sound: "新しいナット",
	swells: "揺れが大きくなる",
	steady: "静かなまま",
	places: "正しく貼っている",
	rests: "休んでいる",
	meets: "一点で合う",
	apart: "ばらばら",
	flies: "降りてくる",
	lands: "着陸した",
	unpainted: "無地",
	stripe: "窓の下の帯",
	"upper-half": "上半分",
	"lower-half": "下半分",
	"tail-end": "後ろ",
	"all-over": "全体",
	slanted: "斜めの帯",
	disc: "丸",
	painted: "塗る",
	sits: "座っている",
	leaps: "とびあがっている",
	shuns: "近寄らない",
	drinks: "飲んでいる",
	sleeps: "寝ている",
	slain: "斬られた後",
	broad: "幅の広い刃",
	narrow: "細い刃",
	claude: "クロード",
	gemini: "ジェミニ",
	grok: "グロック",
	openai: "オープンAI",
	deepseek: "ディープシーク",
	qwen: "クウェン",
	muse: "ミューズ",
	google: "グーグル",
	microsoft: "マイクロソフト",
	amazon: "アマゾン",
	instagram: "インスタグラム",
	x: "エックス",
	sans: "飾りの無い書体",
	serif: "細い飾りの書体",
	"heavy-serif": "太い飾りの書体",
	poster: "縦に長い書体",
	script: "続け字",
	code: "プログラムの書体",
	future: "未来風の書体",
	pixel: "四角い点の書体",
	comic: "漫画の書体",
	gothic: "古い洋書の書体",
	stencil: "型紙の書体",
	sharp: "角のまま",
	cut: "平らに落とした角",
	soft: "少し丸い角",
	puffy: "風船のようなふくらみ",
	band: "外側の縁取り",
	bands: "二重の縁取り",
	rim: "前面の枠",
	inline: "内側の線",
	studs: "鋲か電球の列",
	pill: "両端の丸い板",
	copper: "銅",
	concrete: "コンクリート",
	plush: "ぬいぐるみの毛",
	"sign-red": "赤い樹脂",
	"sign-yellow": "黄色い樹脂",
	"sign-green": "緑の樹脂",
	"sign-blue": "青い樹脂",
	"lit-white": "白く光る面",
	"lit-blue": "青く光る面",
	glow: "電球色に光る面",
	block: "木の台",
	screen: "画面だけの電話",
	handset: "家の電話の受話器",
	"dark-plastic": "黒",
	"white-plastic": "白",
	"blue-plastic": "青",
	tea: "紅茶",
	"green-tea": "緑茶",
	coffee: "コーヒー",
	milk: "牛乳",
	water: "水",
	nickel: "つや消しの銀色",
	polished: "磨いた銀色",
	steel: "ステンレス",
	"black-steel": "黒い鋼",
	upright: "縦桟",
	across: "横桟",
	board: "一枚板",
	hoop: "曲げ木の枠",
	padded: "クッション付き",
	slats: "すのこ",
	woven: "編みひも",
	rungs: "横木付きの脚",
	splayed: "外に開いた脚",
	panels: "板脚",
	runners: "枠の形の脚",
	turned: "先が細い丸い脚",
	posts: "四角い脚",
	crossed: "X形の脚",
	pedestal: "1本脚",
	rounded: "角の丸い四角",
	capsule: "両端が半円の長い形",
	half: "半円（壁に付ける）",
	slab: "木の縁を残した一枚板",
	eased: "角を軽く落とした縁",
	thin: "薄く見せる縁",
	bullnose: "半円の縁",
	moulded: "段のある縁",
	banded: "金属の帯を巻いた縁",
	planks: "板をはいだ面",
	marble: "白い大理石",
	"black-marble": "黒い大理石",
	glass: "ガラス",
	same: "同じ材料",
	shelf: "棚板",
	runner: "細長い布",
	short: "短く垂れる布",
	full: "床まで垂れる布",
	upholstery: "椅子張り布",
	felt: "フェルト",
	"nap-blue": "青い起毛布",
	"cushion-red": "赤い張り布",
	"brown-leather": "茶色の革",
	revolver: "回転式",
	pointed: "先が尖った形",
	tan: "黄褐色",
	right: "右",
	left: "左",
	food: "食べ物",
	"white-body": "白",
	"grey-body": "灰色",
	"paint-green": "くすんだ緑",
	"paint-blue": "くすんだ青",
	chin: "あごまで",
	lips: "口元まで",
	chest: "胸まで",
	white: "白",
	cream: "生成り",
	grey: "灰色",
	red: "くすんだ赤",
	cushions: "背のクッション",
	firm: "固い張り",
	folds: "縦の畝",
	one: "1つ",
	two: "2つ",
	arched: "丸い山形",
	bars: "縦の格子",
	car: "乗用車",
	bus: "バス",
	open: "開いた口",
	pen: "ペン",
	pencil: "鉛筆",
	brush: "筆",
	quill: "羽根ペン",
	stick: "棒きれ",
	low: "低い板",
	tall: "高い柱",
	canopy: "天蓋",
	legs: "脚",
	box: "箱",
	drawers: "引き出し",
	quilt: "掛け布団",
	tucked: "折り込んだ毛布",
	folded: "たたんだ布団",
	stone: "石",
	timber: "木組みと漆喰",
	log: "丸太",
	adobe: "土壁",
	machiya: "瓦の町家",
	brick: "煉瓦",
	siding: "板張り",
	shops: "いまの商店",
	offices: "事務所の塔",
	back: "奥",
	"back-and-sides": "奥と両側",
	"all-round": "四方すべて",
	behind: "見る側の後ろ",
	ahead: "正面の空",
	sides: "両側",
	hills: "丘",
	mountains: "山",
	sea: "海",
	lake: "湖",
	forest: "森",
	fields: "畑",
	city: "街",
	cobbles: "石畳",
	slabs: "敷石",
	tiles: "タイル",
	asphalt: "アスファルト",
	earth: "土",
	snow: "雪",
	gravel: "砂利",
	grass: "芝",
	sand: "砂",
	wall: "低い塀",
	fence: "柵",
	hedge: "生け垣",
	balustrade: "石の手すり",
	fountain: "泉",
	well: "井戸",
	clock: "時計の柱",
	monument: "記念の柱",
	tree: "大きな木",
	stall: "屋台",
	avenue: "並木",
	row: "一列",
	corners: "四隅",
	grove: "木立",
	scattered: "まばら",
	single: "1本",
	keyaki: "欅",
	cherry: "桜",
	maple: "楓",
	ginkgo: "銀杏",
	birch: "白樺",
	pine: "松",
	cedar: "杉",
	gas: "ガス灯",
	globe: "丸い灯り",
	modern: "いまの街灯",
	torch: "たいまつ",
	stones: "石",
	reeds: "葦",
	piles: "木の杭",
	own: "おまかせ",
	chinese: "中国の太鼓橋",
	japanese: "和風の木の橋",
	plank: "板の橋",
	bascule: "鋼の跳ね橋",
	dutch: "オランダの跳ね橋",
	kerb: "低い縁石",
	"iron-bars": "鉄の柵",
	lattice: "鉄の格子",
	rails: "木の手すり",
	balusters: "石の手すり",
	"stone-panels": "石の板",
	green: "くすんだ緑",
	blue: "くすんだ青",
	black: "黒",
	dark: "黒っぽい色",
	rowing: "手こぎの舟",
	wasen: "和船",
	sampan: "とま舟",
	yakata: "屋形船",
	narrowboat: "運河の細長い船",
	sail: "帆のある小舟",
	motor: "モーターボート",
	neat: "ていねい",
	quick: "さらさら",
	scrawl: "なぐり書き",
	natural: "ふつう",
	yellow: "くすんだ黄",
	rows: "横書き",
	columns: "縦書き",
	corner: "上の隅から",
	middle: "真ん中に",
	wheels: "キャスター付きの枠",
	easel: "三脚のイーゼル",
	clean: "何も書いていない面",
	copy: "表と同じ文",
	filled: "道具を置く",
	empty: "何も置かない",
	boston: "ボストン形",
	wayfarer: "ウェリントン形",
	catEye: "つり目形",
	aviator: "涙形",
	rimless: "縁なし",
	clear: "透明",
	amber: "琥珀",
	tortoise: "べっこう",
	domed: "丸み",
	twisted: "ねじり",
	oval: "楕円",
	signet: "印章",
	"rose-gold": "ピンクゴールド",
	gem: "宝石",
	ruby: "ルビー",
	sapphire: "サファイア",
	emerald: "エメラルド",
	pearl: "真珠",
	bangle: "切れ目のない輪",
	cuff: "切れ目のある輪",
	chain: "鎖",
	beads: "玉をつないだ輪",
	drop: "しずく形",
	bead: "玉",
	pearls: "真珠をつないだ輪",
	choker: "首に沿う輪",
	collar: "幅の広い首輪",
	diamond: "ひし形",
	cross: "十字",
	"carpet-tiles": "タイルカーペット",
	turf: "人工芝",
	"yoga-mat": "ヨガマット",
	doormat: "玄関マット",
	"foam-mat": "継ぎ合わせるマット",
	tatami: "畳",
	seam: "縁のかがり",
	fringe: "房",
	cloth: "布の縁",
	end: "端から巻いてある",
	rolled: "全部巻いてある",
	ruffled: "ひだが寄っている",
	raw: "切りっぱなし",
	sheared: "刈りそろえた",
	looped: "輪のまま",
	line: "縁に沿う線",
	stripes: "縞",
	checks: "市松",
	medallion: "真ん中の大きな花",
	allover: "一面の花",
	"carpet-red": "赤い毛織",
	"wool-wine": "えんじの毛織",
	"wool-ink": "濃紺の毛織",
	"wool-blue": "青の毛織",
	"wool-green": "緑の毛織",
	"wool-gold": "からし色の毛織",
	"wool-rose": "薄紅の毛織",
	"wool-cream": "生成りの毛織",
	"wool-grey": "灰色の毛織",
	limestone: "石灰岩",
	terracotta: "素焼き",
	moss: "苔",
};
const from =
	(all: Record<string, string>): NameOf =>
	(name) =>
		Object.hasOwn(all, name) ? all[name]! : name;
export const valueOf = from(values);
export const wordOf = from(words);
/** The same for the values of a room, some of which are called as those of things are and mean something else. */
const inRoom = {
	valueOf: from(roomWords),
	wordOf: (value: string, word: string) =>
		Object.hasOwn(ofRooms, word) ? wordFor(value, word) : word,
};
/** The same for the values of a cockpit. */
const inCockpit = {
	valueOf: from(cockpitWords),
	wordOf: (_: string, word: string) => from(ofCockpits)(word),
};
/** The same for the values of a station. */
const inStation = {
	valueOf: (name: string) =>
		Object.hasOwn(stationWords, name)
			? stationWords[name as keyof typeof stationWords]
			: valueOf(name),
	wordOf: (value: string, word: string) =>
		stationWordOf(value, word) ?? wordOf(word),
};
/** The same for the values of a horse. */
const ofHorse = {
	valueOf: from(horseWords),
	wordOf: horseWordOf,
};
const plain = { valueOf, wordOf: (_: string, word: string) => wordOf(word) };
/** What the values are called of a stage that is like one of the registered ones, or of a thing. */
export const calledIn = (like: string): typeof plain =>
	like === "room"
		? inRoom
		: like === "cockpit"
			? inCockpit
			: like === "horse"
				? ofHorse
				: (stationStages as readonly string[]).includes(like)
					? inStation
					: plain;
/** (Some of their names stand for something else elsewhere: these are for spells alone.) */
export const spellOf: NameOf = (name) =>
	Object.hasOwn(spells, name)
		? spells[name as keyof typeof spells].label
		: name;

export type NameOf = (name: string) => string;
/** What a stage, a mark, a shot and all else that is registered is called; what has no such name goes by its own. */
export const nameOf: NameOf = (name) =>
	Object.hasOwn(names, name) ? names[name]! : name;
/** The same with whoever and whatever is in a work. */
export function namesIn({
	cast,
	props,
	stages = {},
}: Pick<Work, "cast" | "props" | "stages">): NameOf {
	const own = new Map([
		...Object.entries(stages).map(([id, { name }]) => [id, name] as const),
		...[...cast, ...props].map(({ id, name }) => [id, name] as const),
	]);
	return (name) => own.get(name) || nameOf(name);
}

/** One event, as a list of them tells it. */
export function told(event: Event, nameOf: NameOf): string {
	const how =
		"pace" in event && event.pace && event.pace !== "usual"
			? `${paces[event.pace]}`
			: "";
	switch (event.do) {
		case "narrate":
			return `語り「${event.text}」`;
		case "say":
			return `${nameOf(event.who)}「${event.text}」`;
		case "walk":
			return `${nameOf(event.who)}が${event.beside === undefined ? "" : `${nameOf(event.beside)}と並んで`}${nameOf(event.to)}へ${how}歩く`;
		case "look":
			return `${nameOf(event.who)}が${nameOf(event.at)}を見る`;
		case "pickUp":
			return `${nameOf(event.who)}が${nameOf(event.what)}を拾う`;
		case "putDown":
			return `${nameOf(event.who)}が${nameOf(event.what)}を${event.at === undefined ? "" : `${nameOf(event.at)}に`}置く`;
		case "give":
			return `${nameOf(event.who)}が${nameOf(event.what)}を${nameOf(event.to)}に渡す`;
		case "open":
			return `${nameOf(event.who)}が${nameOf(event.what)}を開ける`;
		case "use":
			return usedSo(event, nameOf);
		case "comeOpen":
			return `${event.who === undefined ? "" : `${nameOf(event.who)}が手を伸ばすと、`}${nameOf(event.what)}がひとりでに開く`;
		case "feel":
			return `${nameOf(event.who)}の表情を「${faces[event.mood]}」にする`;
		case "startle":
			return `${nameOf(event.who)}が${startles[event.how]}`;
		case "sit":
			return `${nameOf(event.who)}が${nameOf(event.on)}に座る`;
		case "stand":
			return `${nameOf(event.who)}が立ち上がる`;
		case "gesture":
			return `${nameOf(event.who)}が${event.to === undefined ? "" : `${nameOf(event.to)}${event.how === "point" ? "を" : "に向かって"}`}${gestures[event.how]}${event.times === undefined ? "" : `（${event.times}回）`}`;
		case "together":
			return `${nameOf(event.who)}と${nameOf(event.with)}が${pairings[event.how]}`;
		case "drift":
			return `${nameOf(event.what)}が${nameOf(event.along)}に乗って${how}流れる`;
		case "act": {
			const { what, how: does, at, to, times, asks } = event;
			const where = to === undefined ? "" : `${nameOf(to)}へ`;
			const whom =
				at === undefined
					? ""
					: `${nameOf(at)}${does === "look" || does === "strain" ? "を" : does === "eat" ? "の手から" : "に"}`;
			const often = times === undefined ? "" : `${times}回`;
			return `${asks === undefined ? "" : `${nameOf(asks)}に聞かれて、`}${nameOf(what)}が${where}${whom}${often}${how}${creatureActs[does]}`;
		}
		case "cast": {
			const spell = `「${spellOf(event.how)}」の魔法`;
			const on = event.on === undefined ? "" : `${nameOf(event.on)}に`;
			const own = event.who === undefined ? "" : `${nameOf(event.who)}が`;
			if (event.into !== undefined)
				return `${own}${spell}で${nameOf(event.on!)}を${nameOf(event.into)}に変える`;
			if (event.who === undefined) return `${on}${spell}が降りかかる`;
			return `${own}${on}${spell}を${on ? "放つ" : "手の上に出す"}`;
		}
		case "shot":
			return filmed(event, nameOf);
		case "light": {
			const how = lightings[event.how];
			if (event.how === "off" || event.how === "auto")
				return `照明を${how}にする`;
			return event.on === undefined
				? `照明を「${how}」にする`
				: `${nameOf(event.on)}に照明「${how}」を当てる`;
		}
		case "wait":
			return `${event.long === "usual" ? "" : pauses[event.long]}間を置く`;
	}
}

/** How a picture is taken in a scene that is told as a film is: how much there is in it, from which side and how high. */
export const shotSizes: Record<(typeof sizes)[number], string> = {
	close: "顔だけ（アップ）",
	chest: "胸から上",
	knees: "ひざから上",
	whole: "全身",
	far: "遠くから（引き）",
};
export const shotAngles: Record<(typeof angles)[number], string> = {
	front: "前から",
	side: "横から",
	back: "後ろから",
};
export const shotHeights: Record<(typeof heights)[number], string> = {
	low: "見上げて",
	eye: "目の高さで",
	high: "見下ろして",
};

type Shot = Extract<Event, { do: "shot" }>;
function filmed(event: Shot, nameOf: NameOf) {
	const { shot, how, on, with: other } = event;
	const { size, from, height, shakes } = event;
	const more = [
		size && shotSizes[size],
		from && shotAngles[from],
		height && shotHeights[height],
		shakes && "揺らして",
	].filter((it) => typeof it === "string");
	const so = more.length ? `（${more.join("、")}）` : "";
	const side = shot === undefined ? "" : `「${nameOf(shot)}」`;
	const one = on === undefined ? "" : nameOf(on);
	const whom = other === undefined ? one : `${one}と${nameOf(other)}`;
	if (how === undefined)
		return on === undefined ? `見る場所を${side}にする` : `${whom}を写す${so}`;
	const taken: Record<CameraHow, string> = {
		follow: `${whom}が歩くのに付いていく`,
		"over-shoulder": `話し相手の肩越しに${whom}を見る`,
		face: `${whom}の顔に寄る`,
		"push-in": `${whom && `${whom}に`}ゆっくり寄っていく`,
		low: `地面の近くから${whom}を見る`,
		round: `${whom}のまわりをゆっくり回る`,
		"pull-out": `${whom}からゆっくり離れていく`,
	};
	return `${side && `${side}の側から、`}${taken[how]}${so}`;
}

function usedSo(
	{ who, what, how, on }: Extract<Event, { do: "use" }>,
	nameOf: NameOf,
) {
	const [own, tool] = [nameOf(who), nameOf(what)];
	switch (how) {
		case "drink":
			return `${own}が${tool}から飲む`;
		case "call":
			return `${own}が${tool}で話す`;
		case "show":
			return `${own}が${tool}を${on === undefined ? "客席" : nameOf(on)}に見せる`;
		case "aim":
		case "guard":
			return `${own}が${on === undefined ? "" : `${nameOf(on)}に向かって`}${tool}を構える`;
		case "cut":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}切る`;
		case "swing":
			return on === undefined
				? `${own}が${tool}を振る`
				: `${own}が${tool}で${nameOf(on)}を打つ`;
		case "pour":
			return `${own}が${tool}から${on === undefined ? "" : `${nameOf(on)}に`}注ぐ`;
		case "turn-on":
		case "turn-off":
		case "open":
		case "close":
		case "take-off":
			return `${own}が${tool}を${doings[how]}`;
		case "put-on":
			return on === undefined || on === who
				? `${own}が${tool}を着ける`
				: `${own}が${nameOf(on)}に${tool}を着ける`;
		case "lower":
		case "lift":
			return `${own}が${tool}を${doings[how]}`;
		case "eat":
			return `${own}が${tool}を食べる`;
		case "wipe":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}拭く`;
		case "stir":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}混ぜる`;
		case "write":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}に`}書く`;
		case "mend":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}直す`;
		case "dig":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}掘る`;
		case "ready":
			return `${own}が${on === undefined ? "" : `${nameOf(on)}に向かって`}${tool}を構える`;
		case "slash":
			return on === undefined
				? `${own}が${tool}で斬り下ろす`
				: `${own}が${tool}で${nameOf(on)}に斬りかかる`;
		case "parry":
			return `${own}が${tool}で${on === undefined ? "" : `${nameOf(on)}を`}受け止める`;
		case "drive":
			return `${own}が${tool}で運転する`;
		case "take-out":
			return `${own}が懐から${tool}を出す`;
		case "put-away":
			return `${own}が${tool}を懐へしまう`;
		case "bend":
			return `${own}が${tool}を曲げようと力む（曲がらない）`;
		case "string":
			return `${own}が${tool}に弦を張る`;
		case "shoot":
			return `${own}が${tool}で矢を射る`;
		case "toast":
			return `${own}が${on === undefined ? "" : `${nameOf(on)}に`}${tool}を掲げて乾杯する`;
		case "wash":
			return on === undefined
				? `${own}が洗う（${tool}）`
				: `${own}が${nameOf(on)}で${tool}を洗う`;
	}
}

const parts: Record<string, string> = {
	stage: "舞台",
	mark: "立ち位置",
	place: "置き場",
	prop: "小道具の種類",
	person: "人",
	thing: "物",
	"person or thing": "人や物",
	"mark or thing": "行き先",
	"mark, thing or person": "見る相手",
	seat: "座る所",
	stream: "流れ",
	shot: "見る場所",
	value: "小道具や魔法の値",
	spell: "魔法",
	sound: "音",
	voice: "声",
	"part of the work": "部分",
};
type Telling = (nameOf: NameOf, ...names: string[]) => string;
const sentences: Record<Kind, Telling> = {
	form: (_, where, what) => `形が合いません（${where}：${what}）`,
	fixed: (_, what) => `「${what}」は、この方法では変えられません`,
	into: (of, what, where) =>
		`「${of(what)}」は、「${of(where)}」の中へは移せません`,
	twice: (_, name) => `「${name}」という番号が2つあります`,
	likeAMark: (_, name) =>
		`番号「${name}」が、舞台の立ち位置や備え付けの名前と同じです`,
	person: (of, who, what) =>
		`${of(who)}の特徴に、使えない物があります（${what}）`,
	word: (of, what, name, given) =>
		`${of(what)}の${valueOf(name)}は「${wordOf(given)}」にできません`,
	range: (of, what, name, given, least, most) =>
		`${of(what)}の${valueOf(name)}は${least}〜${most}です。${given}にはできません`,
	tooLong: (of, what, name, longest) =>
		`${of(what)}の${valueOf(name)}は${longest}字までの文です`,
	whole: (of, what, name, given) =>
		`${of(what)}の${valueOf(name)}は整数です。${given}にはできません`,
	version: (of, what, name, had, here) =>
		`この作品は${what === "people" ? "人の作り手" : `${parts[what]}「${(what === "spell" ? spellOf : of)(name)}」`}の版${had}で作られていて、ここにあるのは版${here}です。絵や秒数が変わることがあります`,
	missing: (of, what, name) =>
		`${parts[what] ?? what}「${(what === "value" ? valueOf : what === "spell" ? spellOf : of)(name)}」は、ここにはありません`,
	away: (of, name) => `${of(name)}は、この場面に出ていません`,
	nothingBefore: () => "最初の場面なので、始まりの立ち位置を決めてください",
	elsewhere: () => "前の場面と舞台が違うので、始まりの立ち位置を決めてください",
	unwritten: () => "文がまだ書かれていません",
	busy: (of, part, name) =>
		part === "picture"
			? "同じグループで、見る場所を2回変えています"
			: part === "lighting"
				? "同じグループで、照明を2回変えています"
				: part === "face"
					? `同じグループで、${of(name)}の表情を2回変えています`
					: `同じグループで、${of(name)}${part === "eyes" ? "が2つの物を見ています" : "が2つのことをしています"}`,
	cannot: (of, what, deed) =>
		Object.hasOwn(doings, deed!) && !Object.hasOwn(deeds, deed!)
			? `${of(what)}は「${doings[deed as Use]}」のには使えません`
			: `${of(what)}は「${deeds[deed as Event["do"]]}」ことができません`,
	notAlive: (of, what) => `${of(what)}は生き物ではないので、自分では動きません`,
	alive: (of, what) =>
		`${of(what)}は生き物です。手で持つことはできず、動きは「動物の動き」で決めます`,
	actSays: (_, how, what) =>
		what
			? `「${creatureActs[how as Act]}」には、${what === "to" ? "行き先の立ち位置" : "だれに、何に"}が要ります。ほかの動きには付けられません`
			: "「だれが聞いたか」と「どれだけ見えるか」は、「前足で地面をたたく」だけに付けられます",
	noFood: (of, who) =>
		`${of(who)}は、食べられる物（にんじん、りんご、パン）を持っていません`,
	inItsWay: (of, who, what, to) =>
		`${of(what)}が${of(to)}へ行く道に、${of(who)}が立っています。前のグループか同じグループで、${of(who)}を先に動かしてください`,
	byItself: (of, what) =>
		`${of(what)}は手では開きません。「だれが」を無しにすると、ひとりでに開きます`,
	held: (of, who, what) => `${of(who)}が${of(what)}を持っています`,
	notHeld: (of, who, what) => `${of(who)}は${of(what)}を持っていません`,
	worn: (of, who, what) => `${of(who)}が${of(what)}を着けています`,
	notWorn: (of, who, what) => `${of(who)}は${of(what)}を着けていません`,
	nobodyWears: (of, what) => `${of(what)}は、だれも着けていません`,
	kept: (of, who, what) =>
		`${of(what)}は${of(who)}の懐の中です。先に「懐から出す」を入れてください`,
	notKept: (of, who, what) =>
		`${of(who)}の懐に${of(what)}はありません。場面の始まりで懐に入れておくか、先に「懐へしまう」を入れてください`,
	noPocket: (of, what) => `${of(what)}は大きくて懐に入りません`,
	cannotWear: (of, what) =>
		`${of(what)}は身に着ける物ではないので、立ち位置に置いて始めます`,
	lies: (of, who) =>
		`${of(who)}は倒れています。先に「立ち上がる」を入れてください`,
	sits: (of, who, on) =>
		`${of(who)}は${of(on)}に座っています。先に「立ち上がる」を入れてください`,
	notWalking: (of, who, other) =>
		`${of(who)}が並んで歩けるのは、同じグループで${of(other)}も歩くときだけです`,
	farBeside: (of, who, other, own, there) =>
		`${of(who)}が${of(other)}と並んで歩けるのは、隣の立ち位置から、隣の立ち位置へ行くときだけです（${of(own)}と${of(there)}は隣ではありません）`,
	walksOff: (of, who, to) =>
		`${of(to)}が同じグループで歩いて行くので、${of(who)}の一撃は届きません。別のグループに分けてください`,
	noRoomBeside: (of, who) =>
		`この舞台の道は狭いので、${of(who)}は並んで歩けません`,
	stands: (of, who) => `${of(who)}はもう立っています`,
	toppled: (of, what) => `${of(what)}は倒れています`,
	noLap: (_, how) =>
		`「${gestures[how as Gesture]}」のは、椅子や縁に腰掛けている人だけです。先に「座る」を入れてください`,
	notAtWheel: (of, who, what) =>
		`運転できるのは、ハンドルのある席に座っている人だけです。先に${of(who)}を${of(what)}に座らせてください`,
	noSeat: (of, what) => `いまの${of(what)}には座れません`,
	noRoom: (of, who, at) =>
		`${of(at)}にいる${of(who)}の後ろには、倒れたりよろけたりする場所がありません`,
	noRoomAhead: (of, who, at) =>
		`${of(at)}にいる${of(who)}の前には、倒れる場所がありません`,
	isGiant: (of, who) =>
		`${of(who)}は体が何倍も大きいので、物を拾う・置く・開ける・渡す、座る、ほかの人と組む動きはできません。持つ物は、場面の初めから持たせてください`,
	fallsOn: (of, who, other) =>
		`${of(who)}が、そばの${of(other)}の上に倒れてしまいます`,
	staggersInto: (of, who, other) =>
		`${of(who)}が、すぐ後ろの${of(other)}にぶつかってしまいます`,
	staggersAcross: (of, who, other) =>
		`同じ組で${of(other)}が歩く途中へ、${of(who)}がよろけて下がってしまいます`,
	liesAt: (of, who, at) =>
		`${of(at)}には${of(who)}が倒れていて、立つ場所がありません`,
	liesAcross: (of, who, other) =>
		`${of(other)}が歩く途中に、${of(who)}が倒れています`,
	atWhat: (_, how) => `「${gestures[how as Gesture]}」相手を決めてください`,
	oneself: (_, deed) =>
		deed === "look"
			? "自分を見ることはできません"
			: deed === "show"
				? "自分には見せられません。客席に見せるなら、相手は書きません"
				: deed === "cast"
					? "自分や、自分が持っている物には放てません"
					: deed === "gesture"
						? "自分には向けられません。相手がいないなら、書かなくてかまいません"
						: deed === "together"
							? "自分とはできません。相手を決めてください"
							: "自分には渡せません",
	castThrough: (of, who, at, caster) =>
		`${of(at)}に立つ${of(who)}が、${of(caster)}と相手の間にいて、魔法が突き抜けてしまいます`,
	castAtNothing: () =>
		"だれも放たない魔法は、ひとりでに降ってきます。どこに降るかを決めてください",
	changesNobody: (_, spell) =>
		`「${spellOf(spell)}」の魔法では、人を物に変えられません`,
	changesWhom: (_, spell) =>
		`「${spellOf(spell)}」の魔法で物に変えられるのは、この場面にいる人だけです`,
	hereAlready: (of, what) =>
		`${of(what)}は、もうこの場面に出ているので、だれかを変えた物にはできません`,
	onWhat: (_, how, what) =>
		what
			? `「${doings[how as Use]}」の相手は、${parts[what]}にしてください`
			: `「${doings[how as Use]}」に、相手は書きません`,
	shotSays: () =>
		"見る場所か、撮り方を選んでください。だれを撮るかは、撮り方を選んだときだけ書けます",
	filmSays: () =>
		"映画の撮り方の場面では、だれか何かを撮るか、舞台の見る場所を選ぶか、どちらか1つを書きます",
	onlyInFilm: () =>
		"向き、一緒に入れる人、大きさ、撮る側、高さ、離れていく動きは、映画の撮り方の場面だけで使えます",
	cameraOn: (_, how) =>
		`「${filmings[how as CameraHow]}」には、だれを撮るかが要ります`,
	lightOn: (_, how) =>
		`照明を「${lightings[how as LightHow]}」にするときは、相手を書きません`,
	shutIn: (of, what, box) =>
		`${of(what)}は、まだ閉じている${of(box)}の中にあります`,
	openAlready: (of, what) => `${of(what)}はもう開いているので、動かせません`,
	builtIn: (of, prop) =>
		`「${of(prop)}」は舞台に備え付けの物なので、作品の小道具にはできません`,
	state: (of, what, state) =>
		`${of(what)}を「${states[state as State]}」にすることはできません`,
	already: (of, what, state) =>
		`${of(what)}は、もう${states[state as State]}ので、変わりません`,
	isNot: (of, what, state) =>
		`先に、${of(what)}を「${states[state as State]}」の状態にしてください`,
	noWater: (of, what) =>
		`${of(what)}を洗う水がありません。出ている蛇口か、水の入ったたらいを選んでください（川の水ぎわでは、書かなくてかまいません）`,
	onWater: (of, who, at) =>
		`${of(at)}にいる${of(who)}の前は水なので、拭く所がありません`,
	handsFull: (of, who, what) =>
		`${of(who)}は${of(what)}を両手で持っていて、手が空いていません`,
	farFrom: (of, who, at, place) =>
		`${of(at)}にいる${of(who)}は、${of(place)}に手が届きません`,
	floating: (of, what, at) =>
		`${of(what)}は${of(at)}に浮いているので、開けたり、切ったり打ったり、注いだり拭いたりはできません`,
	cannotHold: (of, what, inner) =>
		`${of(inner)}を${of(what)}の中に入れておくことはできません`,
	tooLarge: (of, inner, what, size, room) =>
		`${of(inner)}は${of(what)}に入りません（大きさは${size}、中の広さは${room}。幅×高さ×奥行き、メートル）`,
	overhangs: (of, inner, what, size, room) =>
		`${of(inner)}は大きすぎて${of(what)}に載りません（大きさは${size}、載る広さは${room}。幅×奥行き、メートル）`,
	outOfReach: (of, who, at, to, there) =>
		`${of(at)}にいる${of(who)}は、${of(there)}にいる${of(to)}に手が届きません`,
	played: () => "もう演じた所は変えられません。直せるのは、この先だけです",
	noWay: (of, from, to) => `${of(from)}から${of(to)}へ行く道がありません`,
	onGap: (of, who, what) =>
		`${of(who)}が${of(what)}の上にいるので、開けられません。先に、橋の上を空けてください`,
	overGap: (of, who, what) =>
		`${of(what)}が開いているので、${of(who)}は渡れません。前の組で閉めておいてください`,
	tooHigh: (of, what, high, room) =>
		`${of(what)}は水の上に${high}メートル出ていて、橋の下をくぐれません（通れる高さは${room}メートルまで）`,
	afoul: (of, one, other) =>
		`${of(one)}と${of(other)}が、水の上でぶつかります。流す組を分けるか、片方を別の場面にしてください`,
	notThere: (of, what, at, not) =>
		`${of(what)}は${of(at)}にあり、${of(not)}にはありません`,
	apart: (of, who, at, what, there) =>
		`${of(who)}は${of(at)}に、${of(what)}は${of(there)}にあります`,
	noPlace: (of, who, at) => `${of(who)}は${of(at)}に立てません`,
	standsOn: (of, what, at) =>
		`${of(what)}は床や地面に置く物なので、${of(at)}には置けません`,
	inTheWay: (of, who, at, walker) =>
		`${of(at)}に立つ${of(who)}が、${of(walker)}の通り道をふさいでいます`,
	leads: (of, who, what, other) =>
		`${of(who)}は${of(what)}に乗って先に行きます。並んで行くのは${of(other)}のほうです`,
	rides: (of, who, what) =>
		`${of(who)}が${of(what)}で行けるのは、立ったまま、グループが1つだけの場面で、並んで行く人のほかにだれも歩かないときだけです`,
	towards: (of, one, other) =>
		`${of(one)}と${of(other)}が、同じ道を向かい合って歩いています`,
	round: (of, ...who) =>
		`${who.map(of).join("、")}が、同時に輪になって場所を入れ替わろうとしていて、よける幅がありません。先に1人を、空いている所へ歩かせてください`,
	crowded: (of, one, other, at) =>
		`${of(one)}と${of(other)}が、どちらも${of(at)}にいます`,
};
/** What is wrong, to be read beside what it is about. */
export function wrong({ kind, names, may }: Fault, nameOf: NameOf) {
	const what = kind === "missing" ? names[0] : undefined;
	const missing =
		what === "value" ? valueOf : what === "spell" ? spellOf : nameOf;
	const of =
		kind === "word" ? wordOf : kind === "changesNobody" ? spellOf : missing;
	return `${sentences[kind](nameOf, ...names)}。${
		may?.length && kind !== "cannot"
			? `使えるのは、${may.map(of).join("、")}です。`
			: ""
	}`;
}
