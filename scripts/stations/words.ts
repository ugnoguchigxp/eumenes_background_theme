/** What the values of a station (../../src/algorithms/station/values.ts) and all that they may be are called in Japanese. */
import type { station } from "../../src/algorithms/station";

type Station = typeof station;
export const stationWords: Record<keyof Station, string> = {
	land: "どこの駅か",
	built: "建った時代",
	seen: "見ている時代",
	size: "駅の大きさ",
	laid: "ホームの並び",
	tracks: "線路の数",
	long: "ホームの長さ（m）",
	wide: "ホームの幅（m）",
	high: "ホームの高さ（m）",
	roof: "上屋の形",
	bears: "上屋の柱",
	rows: "柱の並び",
	edge: "軒の飾り",
	cover: "屋根の材料",
	covered: "屋根のある割合",
	exit: "ホームからの出口",
	stairs: "階段の数",
	stairWay: "階段の向き",
	escalators: "エスカレーター",
	lifts: "エレベーターの数",
	ramp: "スロープ（0か1）",
	crossing: "線路の渡り方",
	house: "駅舎",
	lamp: "灯り",
	signs: "駅名標と案内",
	nameBoards: "駅名標の付け方",
	clock: "時計の数",
	benches: "ベンチの数",
	kiosk: "売店（0か1）",
	vending: "自動販売機の数",
	platformDoors: "ホーム柵",
	paint: "塗り色",
	wear: "古び具合",
	name: "駅名",
	reading: "読み（かな・ローマ字など）",
	before: "前の駅（左）",
	after: "次の駅（右）",
};
type Named = {
	[
		Value in keyof Station as Station[Value] extends { of: unknown }
			? Value
			: never
	]: Station[Value] extends { of: readonly (infer Word extends string)[] }
		? Record<Word, string>
		: never;
};
const eras = {
	"1900": "1900年ごろ",
	"1950": "1950年ごろ",
	"1980": "1980年ごろ",
	now: "現代",
};
const words: Named = {
	land: { japan: "日本", west: "西洋（主にイギリス）" },
	built: eras,
	seen: eras,
	size: {
		halt: "無人の停留場",
		small: "小さい駅",
		town: "町の駅",
		great: "大きな駅",
	},
	laid: {
		side: "片側に1つ",
		facing: "向かい合う2つ",
		island: "線路の間の島",
		terminus: "行き止まり",
	},
	roof: {
		none: "なし",
		gable: "切妻",
		lean: "片流れ",
		butterfly: "V字",
		flat: "平ら",
		upswept: "線路側へ跳ね上げ",
		barrel: "かまぼこ形",
		saw: "のこぎり形",
		hall: "線路ごと覆う大屋根",
	},
	bears: {
		iron: "鋳鉄の柱",
		timber: "方杖の付いた木の柱",
		rail: "曲げた古レール",
		concrete: "上が広いコンクリート",
		steel: "鉄骨",
		tube: "枝分かれした細い管",
	},
	rows: { one: "1列", two: "2列", wall: "後ろの壁から" },
	edge: {
		none: "なし",
		dagger: "剣先の板",
		scale: "うろこ形",
		glass: "ガラス",
		fascia: "平らな板",
	},
	cover: {
		tile: "瓦",
		slate: "スレート",
		corrugated: "波板",
		folded: "折板",
		glass: "ガラス",
		membrane: "膜",
	},
	exit: { level: "同じ高さ", up: "上", down: "下", both: "上と下" },
	stairWay: { left: "左へ", right: "右へ", "back-to-back": "背中合わせ" },
	escalators: { none: "なし", up: "上り", down: "下り", both: "上りと下り" },
	crossing: {
		none: "渡らない",
		boards: "構内踏切",
		bridge: "跨線橋",
		passage: "地下道",
		over: "橋上の駅",
	},
	house: {
		none: "なし",
		wood: "木造",
		brick: "れんが",
		concrete: "コンクリート",
		panel: "パネル",
		glass: "ガラス",
	},
	lamp: {
		none: "なし",
		gas: "石油ランプ・ガス灯",
		shade: "かさ付きの電球",
		tube: "蛍光灯",
		strip: "LEDの帯",
	},
	nameBoards: { standing: "足で立つ", hung: "屋根から吊る", both: "両方" },
	signs: {
		none: "なし",
		brush: "手書きの板",
		enamel: "ほうろう",
		box: "中が光る箱",
		band: "色の帯の付いた薄い板",
	},
	platformDoors: {
		none: "なし",
		gates: "腰の高さの柵",
		wall: "天井までのガラス",
	},
	paint: {
		bare: "塗らない",
		cream: "クリーム",
		white: "白",
		grey: "灰色",
		dark: "黒に近い灰色",
		green: "緑",
		brown: "茶",
		red: "赤",
		blue: "青",
	},
};
/** A word means something else with each value: `up` is a way out, and the way that an escalator runs. */
export const stationWordOf = (value: string, word: string) => {
	const own: Readonly<Record<string, string>> | undefined =
		value in words ? words[value as keyof Named] : undefined;
	return own && Object.hasOwn(own, word) ? own[word]! : undefined;
};
