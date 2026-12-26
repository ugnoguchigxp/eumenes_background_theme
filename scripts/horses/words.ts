/** What people read of what may be asked of a horse (../../src/algorithms/horse/values.ts). */
import type { horseValues } from "../../src/algorithms/horse";

type Named = {
	[
		Name in keyof typeof horseValues as (typeof horseValues)[Name] extends {
			of: readonly string[];
		}
			? Name
			: never
	]: (typeof horseValues)[Name] extends { of: readonly (infer Word)[] }
		? Record<Word & string, string>
		: never;
};

export const horseWords: Record<keyof typeof horseValues, string> = {
	breed: "品種",
	age: "年齢",
	size: "大きさ（倍）",
	heavy: "骨太さ",
	fat: "肉付き",
	leggy: "脚の長さ",
	long: "胴の長さ",
	neck: "首の長さ",
	head: "頭の大きさ",
	dish: "横顔のくぼみ",
	crest: "首の厚さ",
	croup: "尻の丸さ",
	coat: "毛色",
	tone: "毛色の明るさ",
	star: "顔の白",
	socks: "脚の白",
	mane: "たてがみ",
	hair: "毛の量",
	feather: "足首の毛",
	tack: "馬具",
	leather: "革の色",
};
const words: Named = {
	breed: {
		warmblood: "ウォームブラッド（乗用馬）",
		thoroughbred: "サラブレッド",
		arab: "アラブ",
		trotter: "オルロフ・トロッター",
		andalusian: "アンダルシアン",
		quarter: "クォーターホース",
		draft: "荷を引く重い馬",
		friesian: "フリージアン",
		icelandic: "アイスランドホース",
		kiso: "木曽馬",
		przewalski: "モウコノウマ",
		shetland: "シェトランドポニー",
	},
	coat: {
		bay: "鹿毛",
		"dark-bay": "黒鹿毛",
		black: "青毛（黒）",
		chestnut: "栗毛",
		liver: "栃栗毛",
		palomino: "月毛（金色）",
		buckskin: "河原毛",
		dun: "薄墨毛",
		grey: "芦毛（灰色）",
		dapple: "連銭芦毛",
		white: "白毛",
		roan: "粕毛",
		pinto: "駁毛（ぶち）",
		leopard: "豹紋",
	},
	star: {
		none: "なし",
		star: "額の星",
		stripe: "細い線",
		blaze: "太い線",
		snip: "鼻先だけ",
		bald: "顔全体",
	},
	mane: {
		long: "長い",
		short: "短い",
		standing: "立てる",
		plaited: "編む",
		none: "なし",
	},
	tack: {
		none: "なし",
		halter: "頭絡",
		bridle: "手綱付きの頭絡",
		girdle: "頭絡と腹帯",
		blinders: "目隠し付き",
		saddle: "鞍と手綱",
	},
	leather: { brown: "茶", black: "黒", tan: "黄褐色", red: "赤茶" },
};
/** A word means something else with each value: `star` is a mark on its brow, and all such marks. */
export const horseWordOf = (value: string, word: string) => {
	const own: Readonly<Record<string, string>> | undefined = Object.hasOwn(
		words,
		value,
	)
		? words[value as keyof Named]
		: undefined;
	return own && Object.hasOwn(own, word) ? own[word]! : word;
};
