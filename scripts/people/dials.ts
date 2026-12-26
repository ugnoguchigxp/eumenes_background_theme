/** Every dial there is, by what it is of, with its name on the screen and how far it goes. */
export interface Dial {
	name: string;
	label: string;
	low: number;
	high: number;
}
/** Some go less far one way: beyond that the skin would fold over itself. */
const ends: Record<string, [low: number, high: number]> = {
	browHeight: [-2.4, 5],
	eyeOpening: [-4, 4],
	eyeSpacing: [-2.6, 4],
	eyeHeight: [-3, 3],
	eyeSlant: [-4, 4],
	upperLip: [-4, 3],
	lowerLip: [-3, 5],
	earOut: [-0.5, 1.2],
	earPoint: [0, 1.5],
	earLobe: [-0.6, 1.5],
	sag: [-0.6, 1.5],
	chinCleft: [0, 1.5],
	muscle: [-0.8, 2.2],
	weight: [-3.5, 3.2],
	mouthSize: [-1.5, 1.2],
	eyeUp: [-1.2, 1.5],
};
const measures = (list: [name: string, label: string][], reach = 5): Dial[] =>
	list.map(([name, label]) => {
		const [low, high] = ends[name] ?? [-reach, reach];
		return { name, label, low, high };
	});
/** Shapings by hand go in steps, of which one is plain to see. */
const steps = (list: [name: string, label: string][], reach = 1.5): Dial[] =>
	measures(list, reach);

export const faceDials: Record<string, Dial[]> = {
	輪郭: [
		...measures([
			["faceLength", "顔の長さ"],
			["jawWidth", "えらの幅"],
			["jawHeight", "えらの高さ"],
			["templeWidth", "こめかみの幅"],
			["cheekboneWidth", "ほお骨の幅"],
			["cheekFullness", "ほおの幅"],
			["foreheadHeight", "額の高さ"],
		]),
		...steps([
			["faceLow", "目鼻の低さ"],
			["jawWide", "えらの張り"],
			["jawCorner", "えらの角"],
			["taper", "あごへの細り"],
			["jawLong", "顔の下半分の長さ"],
			["cheekboneOut", "ほお骨の横への張り"],
			["cheekboneFront", "ほお骨の前への出"],
			["cheekFull", "ほおの肉"],
			["foreheadRound", "額の丸み"],
			["sag", "たるみ"],
			["uneven", "左右のずれ"],
		]),
	],
	あご: [
		...measures([
			["chinLength", "あごの長さ"],
			["chinForward", "あごの前後"],
		]),
		...steps([
			["chinLong", "あご先を伸ばす"],
			["chinOut", "あご先を出す"],
			["chinWide", "あご先の幅"],
			["chinCleft", "あごの割れ"],
		]),
	],
	頭: steps([
		["headWide", "頭の幅"],
		["headTall", "頭の高さ"],
		["headBack", "後頭部の丸み"],
	]),
	目: [
		...steps([
			["eyeSize", "目の大きさ"],
			["eyeUpper", "上まぶたの開き"],
			["eyeLower", "下まぶたの開き"],
			["eyeOuter", "目尻を伸ばす"],
			["eyeInner", "目頭を切る"],
			["eyeTilt", "目の傾き"],
			["eyeOuterLift", "目尻の上げ下げ"],
			["eyeHood", "目尻へのかぶさり"],
			["eyeApart", "目の間隔"],
			["eyeUp", "目の位置"],
			["eyeOut", "目の出"],
		]),
		...measures([
			["eyeOpening", "目の開き（自然）"],
			["eyeWidth", "目の幅（自然）"],
			["eyeSpacing", "目の間隔（自然）"],
			["eyeHeight", "目の高さ（自然）"],
			["eyeSlant", "つり上がり（自然）"],
			["eyeDepth", "目のくぼみ"],
		]),
	],
	眉の骨: [
		...steps([["browOut", "眉の骨の出"]]),
		...measures([
			["browRidge", "眉間の出"],
			["browHeight", "眉と目の間"],
		]),
	],
	鼻: [
		...steps([
			["noseSize", "鼻の大きさ"],
			["noseRoot", "鼻の付け根の高さ"],
			["noseHump", "鼻筋のこぶ"],
			["noseBridgeWidth", "鼻筋の幅"],
			["noseTip", "鼻先の丸み"],
			["noseTipHeight", "鼻先の上下"],
			["noseTipOut", "鼻先の出"],
			["nostrils", "小鼻の張り"],
			["nostrilHeight", "小鼻の上下"],
			["noseBend", "鼻の曲がり"],
		]),
		...measures([
			["noseLength", "鼻の長さ"],
			["noseWidth", "鼻の幅"],
			["noseBridge", "鼻筋の高さ"],
			["noseForward", "鼻の高さ"],
			["noseUpturn", "鼻先の上向き"],
		]),
	],
	口: [
		...steps([
			["mouthSize", "口の大きさ"],
			["mouthWide", "口の横幅"],
			["mouthUp", "口の位置"],
			["mouthCorner", "口角"],
			["mouthOut", "口もとの出"],
			["lipUpperFull", "上唇の厚み"],
			["lipLowerFull", "下唇の厚み"],
			["lipBow", "上唇の山"],
		]),
		...measures([
			["mouthWidth", "口の幅（自然）"],
			["mouthHeight", "鼻の下の長さ"],
			["upperLip", "上唇（自然）"],
			["lowerLip", "下唇（自然）"],
			["lipForward", "唇の出（自然）"],
		]),
	],
	耳: [
		...steps([
			["earSize", "耳の大きさ"],
			["earOut", "耳の開き"],
			["earPoint", "耳のとがり"],
			["earLobe", "耳たぶ"],
		]),
		...measures([
			["earLength", "耳の長さ（自然）"],
			["earSpread", "耳の開き（自然）"],
		]),
	],
};

export const bodyDials: Record<string, Dial[]> = {
	全体: [
		...measures(
			[
				["weight", "体重"],
				["height", "身長"],
			],
			3.5,
		),
		...steps(
			[
				["muscle", "筋肉"],
				["headSize", "頭の大きさ"],
			],
			2,
		),
	],
	胴: [
		...measures(
			[
				["shoulderWidth", "肩幅"],
				["chestDepth", "胸の厚み"],
				["bust", "胸のふくらみ"],
				["waistWidth", "胴の幅"],
				["belly", "おなかの出"],
				["hipWidth", "腰の幅"],
			],
			3.5,
		),
		...steps(
			[
				["waistIn", "くびれ"],
				["seat", "おしり"],
				["shoulderDrop", "なで肩"],
			],
			2,
		),
	],
	手足と首: [
		...measures(
			[
				["legLength", "脚の長さ"],
				["armLength", "腕の長さ"],
				["thigh", "太もも"],
				["calf", "ふくらはぎ"],
				["armThickness", "二の腕"],
				["neckThickness", "首の太さ"],
			],
			3.5,
		),
		...steps(
			[
				["forearm", "前腕"],
				["neckLong", "首の長さ"],
				["handSize", "手の大きさ"],
				["footSize", "足の大きさ"],
			],
			2,
		),
	],
};

export type Range = [name: string, label: string, low: number, high: number];
/** Numbers of the look, with where they start and end. */
export const lookDials: Record<string, Range[]> = {
	肌: [
		["skin", "肌の濃さ", 0, 1],
		["warmth", "肌の赤み・黄み", -1, 1],
		["tint", "ありえない肌色の強さ", 0, 1],
		["hue", "その色合い", 0, 360],
		["blush", "ほおの赤み", 0, 1],
		["relief", "顔の立体感", 0, 1],
		["freckles", "そばかす", 0, 1],
	],
	眉の調整: [
		["browUp", "眉の高さ", -5, 5],
		["browThick", "眉の太さ", -1, 1],
		["browTilt", "眉の傾き", -14, 14],
		["browArch", "眉山の高さ", -1, 1],
		["browBalance", "眉の高さの左右差", -1, 1],
		["browApart", "眉の間隔", -4, 4],
		["browDark", "眉の濃さ", 0, 1],
		["browGrey", "眉の白髪", 0, 1],
	],
	目元と口元: [
		["fold", "二重の線", 0, 1],
		["lowerLid", "下まぶたのふくらみ", 0, 1],
		["lidBalance", "目の開きの左右差", -1, 1],
		["smileWidth", "笑顔で口が広がる量", 0, 1],
		["cornerBalance", "口角の高さの左右差", -1, 1],
		["irisSize", "黒目の大きさ", -1, 1],
		["lash", "まつげ", 0, 1.5],
		["liner", "アイライン", 0, 1],
		["shadow", "アイシャドウ", 0, 1],
		["lipColour", "唇の色", 0, 1],
	],
	ひげと頭: [
		["beardDark", "ひげの濃さ", 0, 1],
		["scalp", "刈り上げ", 0, 1],
	],
	しわ: [
		["nasolabial", "ほうれい線", 0, 1],
		["eyeBags", "目の下のたるみ", 0, 1],
		["browFurrow", "眉間のしわ", 0, 1],
		["foreheadLines", "額のしわ", 0, 1],
	],
};
export const hairDials: Range[] = [
	["long", "長さ", -1, 1],
	["full", "ふくらみ", -1, 1],
	["fringe", "前髪", -1, 1],
	["part", "分け目", -1, 1],
	["partDepth", "七三・分け目の深さ", 0, 1],
	["frontLift", "七三・前髪の立ち上がり", 0, 1],
	["sweep", "七三・横へ流す量", 0, 1],
	["line", "生え際の高さ", -1, 1],
	["recess", "生え際の後退", 0, 1],
	["grey", "白髪の混じり", 0, 1],
];
export const wearDials: Range[] = [
	["fit", "ゆったり", -1, 1],
	["pushed", "袖まくり", 0, 1],
	["undone", "前を開ける", 0, 1],
	["rolled", "裾を折る", 0, 1],
];
export const patternDials: Range[] = [
	["patternSize", "柄の大きさ", 0.5, 2.5],
	["patternBold", "柄の太さ", 0, 1],
];
export const jewelDials: Range[] = [["jewelSize", "耳かざりの大きさ", 0, 1]];
/** Whole expressions; they add up. */
export const moodDials: Range[] = [
	["smile", "ほほえみ", 0, 1],
	["laugh", "笑い", 0, 1],
	["browsUp", "眉を上げる", 0, 1],
	["browsDown", "眉を寄せる", 0, 1],
	["squint", "目を細める", 0, 1],
	["pout", "口をとがらせる", 0, 1],
	["blinkLeft", "左目を閉じる", 0, 1],
	["blinkRight", "右目を閉じる", 0, 1],
];
