/** What the pages call things and say of them, in Japanese. */
import type {
	Event,
	Fault,
	Kind,
	Mood,
	State,
	Use,
	Weather,
	Work,
} from "../../src/play";
import { models } from "../../src/props/modelled/plans";
import { made } from "./made";

/** By the names in ./registered.ts. */
const names: Record<string, string> = {
	...Object.fromEntries(
		Object.entries({ ...made, ...models }).map(([name, { label }]) => [
			name,
			label,
		]),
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
	"bank-close": "土手の上に寄る",
	"bank-beside": "土手の上の隣",
	"old-house": "昔の家",
	door: "戸口",
	table: "台の前",
	beside: "台の前の隣",
	stove: "かまどの前",
	step: "上がりかまち",
	baby: "赤ん坊",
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
	"platform-left": "ホームの左の方",
	waiting: "電車を待つ所",
	"waiting-beside": "電車を待つ所の隣",
	"train-door": "ドアが開く所",
	"train-door-beside": "ドアが開く所の隣",
	"platform-right": "ホームの右の方",
	"at-waiting": "電車を待つ所に寄る",
	"at-the-train-door": "ドアが開く所に寄る",
	"along-the-platform": "ホームに沿って",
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
export const paces = { slow: "ゆっくり", usual: "ふつう", fast: "はやく" };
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
	drift: "流れる",
	shot: "見る場所",
	wait: "間",
} satisfies Record<Event["do"], string>;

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
} satisfies Record<Use, string>;

/** How a thing may be that has two states. */
export const states = {
	empty: "空",
	full: "入っている",
	off: "止まっている",
	on: "ついている",
	closed: "閉まっている",
	open: "開いている",
} satisfies Record<State, string>;

export const startles = {
	back: "のけぞる",
	down: "腰を抜かす",
} satisfies Record<Extract<Event, { do: "startle" }>["how"], string>;

export const faces = {
	calm: "いつもの顔",
	glad: "うれしい",
	laughing: "笑う",
	surprised: "驚く",
	angry: "怒る",
	troubled: "困る",
} satisfies Record<Mood, string>;

/** What may be asked of a thing (./made.ts), and the words to choose from: some of them stand for something else on a stage. */
const values: Record<string, string> = {
	wide: "幅",
	deep: "奥行き",
	high: "高さ",
	lid: "蓋",
	bands: "帯",
	stuff: "材料",
	seat: "座面",
	legs: "脚の数",
	splay: "脚の開き",
	wood: "木の種類",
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
	blade: "刃の形",
	sheath: "鞘",
	metal: "金具",
	head: "頭の長さ",
	shape: "頭の形",
	thick: "太さ",
	like: "形",
	says: "書いてある物",
	handle: "弦",
	shows: "描かれた人",
	drink: "飲み物",
	reach: "先の長さ",
	fall: "水の落ちる高さ",
	hinge: "扉の軸",
};
const words: Record<string, string> = {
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
	bamboo: "竹",
	curved: "反った刃",
	straight: "まっすぐな刃",
	pole: "丸い棒",
	crook: "曲がった握りの杖",
	branch: "木の枝",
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
	broad: "幅の広い刃",
	narrow: "細い刃",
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
	right: "右",
	left: "左",
	food: "食べ物",
	"white-body": "白",
	"grey-body": "灰色",
	"paint-green": "くすんだ緑",
	"paint-blue": "くすんだ青",
};
const from =
	(all: Record<string, string>): NameOf =>
	(name) =>
		Object.hasOwn(all, name) ? all[name]! : name;
export const valueOf = from(values);
export const wordOf = from(words);

export type NameOf = (name: string) => string;
/** What a stage, a mark, a shot and all else that is registered is called; what has no such name goes by its own. */
export const nameOf: NameOf = (name) =>
	Object.hasOwn(names, name) ? names[name]! : name;
/** The same with whoever and whatever is in a work. */
export function namesIn({ cast, props }: Pick<Work, "cast" | "props">): NameOf {
	const own = new Map([...cast, ...props].map(({ id, name }) => [id, name]));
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
			return `${nameOf(event.who)}が${nameOf(event.to)}へ${how}歩く`;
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
		case "drift":
			return `${nameOf(event.what)}が${nameOf(event.along)}に乗って${how}流れる`;
		case "shot":
			return `見る場所を「${nameOf(event.shot)}」にする`;
		case "wait":
			return `${event.long === "usual" ? "" : pauses[event.long]}間を置く`;
	}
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
			return `${own}が${tool}を${doings[how]}`;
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
	stream: "流れ",
	shot: "見る場所",
	value: "小道具の値",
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
	version: (of, what, name, had, here) =>
		`この作品は${what === "people" ? "人の作り手" : `${parts[what]}「${of(name)}」`}の版${had}で作られていて、ここにあるのは版${here}です。絵や秒数が変わることがあります`,
	missing: (of, what, name) =>
		`${parts[what] ?? what}「${(what === "value" ? valueOf : of)(name)}」は、ここにはありません`,
	away: (of, name) => `${of(name)}は、この場面に出ていません`,
	nothingBefore: () => "最初の場面なので、始まりの立ち位置を決めてください",
	elsewhere: () => "前の場面と舞台が違うので、始まりの立ち位置を決めてください",
	unwritten: () => "文がまだ書かれていません",
	busy: (of, part, name) =>
		part === "picture"
			? "同じグループで、見る場所を2回変えています"
			: part === "face"
				? `同じグループで、${of(name)}の表情を2回変えています`
				: `同じグループで、${of(name)}${part === "eyes" ? "が2つの物を見ています" : "が2つのことをしています"}`,
	cannot: (of, what, deed) =>
		Object.hasOwn(doings, deed!) && !Object.hasOwn(deeds, deed!)
			? `${of(what)}は「${doings[deed as Use]}」のには使えません`
			: `${of(what)}は「${deeds[deed as Event["do"]]}」ことができません`,
	held: (of, who, what) => `${of(who)}が${of(what)}を持っています`,
	notHeld: (of, who, what) => `${of(who)}は${of(what)}を持っていません`,
	oneself: (_, deed) =>
		deed === "look"
			? "自分を見ることはできません"
			: deed === "show"
				? "自分には見せられません。客席に見せるなら、相手は書きません"
				: "自分には渡せません",
	onWhat: (_, how, what) =>
		what
			? `「${doings[how as Use]}」の相手は、${parts[what]}にしてください`
			: `「${doings[how as Use]}」に、相手は書きません`,
	shutIn: (of, what, box) =>
		`${of(what)}は、まだ閉じている${of(box)}の中にあります`,
	openAlready: (of, what) => `${of(what)}はもう開いているので、動かせません`,
	builtIn: (of, prop) =>
		`「${of(prop)}」は舞台に備え付けの物なので、作品の小道具にはできません`,
	state: (of, what, state) =>
		`${of(what)}を「${states[state as State]}」にすることはできません`,
	already: (of, what, state) =>
		`${of(what)}は、もう${states[state as State]}ので、変わりません`,
	handsFull: (of, who, what) =>
		`${of(who)}は${of(what)}を両手で持っていて、手が空いていません`,
	farFrom: (of, who, at, place) =>
		`${of(at)}にいる${of(who)}は、${of(place)}に手が届きません`,
	floating: (of, what, at) =>
		`${of(what)}は${of(at)}に浮いているので、開けたり、切ったり打ったり、注いだりはできません`,
	cannotHold: (of, what, inner) =>
		`${of(inner)}を${of(what)}の中に入れておくことはできません`,
	tooLarge: (of, inner, what, size, room) =>
		`${of(inner)}は${of(what)}に入りません（大きさは${size}、中の広さは${room}。幅×高さ×奥行き、メートル）`,
	outOfReach: (of, who, at, to, there) =>
		`${of(at)}にいる${of(who)}は、${of(there)}にいる${of(to)}に手が届きません`,
	played: () => "もう演じた所は変えられません。直せるのは、この先だけです",
	noWay: (of, from, to) => `${of(from)}から${of(to)}へ行く道がありません`,
	notThere: (of, what, at, not) =>
		`${of(what)}は${of(at)}にあり、${of(not)}にはありません`,
	apart: (of, who, at, what, there) =>
		`${of(who)}は${of(at)}に、${of(what)}は${of(there)}にあります`,
	noPlace: (of, who, at) => `${of(who)}は${of(at)}に立てません`,
	inTheWay: (of, who, at, walker) =>
		`${of(at)}に立つ${of(who)}が、${of(walker)}の通り道をふさいでいます`,
	towards: (of, one, other) =>
		`${of(one)}と${of(other)}が、同じ道を向かい合って歩いています`,
	crowded: (of, one, other, at) =>
		`${of(one)}と${of(other)}が、どちらも${of(at)}にいます`,
};
/** What is wrong, to be read beside what it is about. */
export function wrong({ kind, names, may }: Fault, nameOf: NameOf) {
	const value = kind === "missing" && names[0] === "value";
	const of = kind === "word" ? wordOf : value ? valueOf : nameOf;
	return `${sentences[kind](nameOf, ...names)}。${
		may?.length && kind !== "cannot"
			? `使えるのは、${may.map(of).join("、")}です。`
			: ""
	}`;
}
