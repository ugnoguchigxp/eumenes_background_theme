/** Trousers, skirts, overalls and boiler suits. */
import { type BottomCut, c, type Kind, kind } from "./wear-kind";
import { shirt } from "./wear-tops";

const trousers: BottomCut = {
	shape: "trousers",
	top: 1.04,
	hem: 0.045,
	ease: 0.012,
	knee: 0.014,
	end: 0.022,
};
const skirt: BottomCut = {
	shape: "skirt",
	top: 1.075,
	hem: 0.31,
	ease: 0.009,
	flare: 0.2,
};
export const bottoms: Kind[] = [
	kind({
		name: "slim",
		label: "スキニー",
		bottom: {
			...trousers,
			ease: 0.004,
			knee: 0.005,
			end: 0.012,
			hem: 0.075,
		},
		ages: [18, 55],
		details: ["waistband", "fly", "coins", "beltLoops", "stitch"],
		colours: c("navy", "black", "charcoal", "denim"),
	}),
	kind({
		name: "straight",
		label: "ストレート",
		bottom: { ...trousers, ease: 0.02, knee: 0.034, end: 0.038 },
		details: ["waistband", "fly", "beltLoops", "crease", "slant"],
		colours: c("charcoal", "navy", "brown", "black", "grey", "plum", "denim"),
	}),
	kind({
		name: "wide",
		label: "ワイドジーンズ",
		sex: -1,
		bottom: {
			...trousers,
			top: 1.08,
			ease: 0.016,
			knee: 0.062,
			end: 0.1,
			hem: 0.012,
		},
		ages: [18, 50],
		details: ["waistband", "fly", "coins", "beltLoops", "stitch"],
		colours: c("denim", "paleDenim", "navy", "black", "cream"),
	}),
	kind({
		name: "chinos",
		label: "チノパン",
		bottom: { ...trousers, ease: 0.021, knee: 0.034, end: 0.031, hem: 0.056 },
		details: ["waistband", "fly", "beltLoops", "slant", "turnup"],
		colours: c("sand", "cream", "stone", "olive", "navy", "camel"),
	}),
	kind({
		name: "cargo",
		label: "カーゴパンツ",
		style: "work",
		bottom: { ...trousers, ease: 0.026, knee: 0.044, end: 0.042, hem: 0.048 },
		details: ["waistband", "fly", "beltLoops", "cargo", "cuffRib"],
		colours: c("olive", "charcoal", "sand", "moss", "black"),
	}),
	kind({
		name: "sweatpants",
		label: "スウェットパンツ",
		style: "sport",
		bottom: { ...trousers, ease: 0.032, knee: 0.056, end: 0.05, hem: 0.056 },
		details: ["waistCord", "slant", "cuffRib"],
		colours: c("grey", "charcoal", "black", "sage", "navy", "wine"),
	}),
	kind({
		name: "shalwar",
		label: "シャルワール",
		style: "formal",
		bottom: { ...trousers, ease: 0.05, knee: 0.085, end: 0.066, hem: 0.056 },
		details: ["cuffRib"],
		colours: c("cream", "white", "sand", "stone", "charcoal"),
	}),
	kind({
		name: "trackPants",
		label: "ジャージのズボン",
		style: "sport",
		bottom: { ...trousers, ease: 0.028, knee: 0.044, end: 0.038, hem: 0.055 },
		details: ["waistCord", "slant", "sideStripes", "cuffRib"],
		colours: c("navy", "black", "sage", "wine", "charcoal", "teal"),
	}),
	kind({
		name: "shorts",
		label: "ハーフパンツ",
		weather: "warm",
		bottom: { ...trousers, hem: 0.5, ease: 0.018, end: 0.03 },
		details: ["waistband", "fly", "beltLoops", "slant"],
		colours: c("sand", "cream", "grey", "navy", "olive"),
	}),
	kind({
		name: "sportShorts",
		label: "ショートパンツ",
		weather: "warm",
		style: "sport",
		ages: [18, 55],
		bottom: {
			...trousers,
			top: 1.01,
			hem: 0.67,
			ease: 0.01,
			end: 0.024,
		},
		details: ["waistband", "waistCord"],
		colours: c("black", "charcoal", "grey", "navy", "teal"),
	}),
	kind({
		name: "palazzo",
		label: "ワイドパンツ",
		sex: -1,
		bottom: {
			...trousers,
			top: 1.075,
			hem: 0.045,
			ease: 0.026,
			knee: 0.088,
			end: 0.15,
		},
		details: ["waistband"],
		colours: c("forest", "black", "cream", "camel", "navy", "plum"),
	}),
	kind({
		name: "cropped",
		label: "短めのワイドパンツ",
		bottom: {
			...trousers,
			top: 1.075,
			hem: 0.2,
			ease: 0.024,
			knee: 0.05,
			end: 0.062,
		},
		ages: [18, 60],
		details: ["waistband", "fly", "beltLoops", "crease", "slant"],
		colours: c("black", "charcoal", "sand", "olive", "cream", "brown"),
	}),
	kind({
		name: "culottes",
		label: "キュロット",
		sex: -1,
		bottom: {
			...trousers,
			top: 1.075,
			hem: 0.25,
			ease: 0.024,
			knee: 0.08,
			end: 0.15,
		},
		details: ["waistband"],
		colours: c("cream", "charcoal", "olive", "navy", "rust"),
	}),
	kind({
		name: "pleatedSkirt",
		label: "プリーツスカート",
		sex: -1,
		bottom: { ...skirt, hem: 0.34, pleats: 20, flare: 0.125 },
		details: ["waistband"],
		colours: c("wine", "navy", "charcoal", "forest", "camel"),
	}),
	kind({
		name: "longSkirt",
		label: "ロングスカート",
		sex: -1,
		bottom: { ...skirt, hem: 0.16, pleats: 17, flare: 0.135 },
		details: ["waistband"],
		colours: c("forest", "wine", "navy", "plum", "sand", "black"),
	}),
	kind({
		name: "borderSkirt",
		label: "縁取りのロングスカート",
		sex: -1,
		bottom: { ...skirt, hem: 0.17, pleats: 19, flare: 0.105 },
		details: ["waistband", "hemBand"],
		colours: c("wine", "forest", "navy", "rust", "black"),
	}),
	kind({
		name: "shortSkirt",
		label: "ミニスカート",
		sex: -1,
		ages: [18, 40],
		bottom: { ...skirt, top: 1.04, hem: 0.56, pleats: 16, flare: 0.28 },
		details: ["waistband", "kiltPin"],
		colours: c("charcoal", "forest", "navy", "wine"),
	}),
	kind({
		name: "overalls",
		label: "オーバーオール",
		style: "work",
		bottom: {
			...trousers,
			top: 1.08,
			ease: 0.026,
			knee: 0.042,
			end: 0.05,
			hem: 0.07,
			bib: true,
		},
		details: [
			"stitch",
			"turnup",
			"bib",
			"coins",
			"waistband",
			"beltLoops",
			"fly",
		],
		colours: c("denim", "paleDenim", "navy", "olive", "sand"),
	}),
	kind({
		name: "jumpsuit",
		label: "つなぎ",
		style: "work",
		alone: true,
		top: {
			...shirt,
			hem: 1.04,
			tail: 0,
			ease: 0.022,
			loose: 0.6,
			sleeve: 1.22,
			sleeveEase: 0.022,
			cuff: "roll",
			waist: 1.06,
		},
		bottom: {
			...trousers,
			top: 1.08,
			ease: 0.024,
			knee: 0.042,
			end: 0.048,
			hem: 0.07,
		},
		details: ["zip", "chestFlaps", "belted", "turnup", "slant"],
		colours: c("charcoal", "olive", "navy", "denim", "sand"),
	}),
];
/** Whether these are trousers that come down to the shoes and lie over their laces. */
export const overLaces = (name: string) => {
	const cut = bottoms.find((it) => it.name === name)?.bottom;
	return cut?.shape === "trousers" && cut.hem < 0.12;
};
/** Whether these are trousers that come down over boots: close ones go into a tall boot. */
export const overBoots = (name: string, shoes: string) => {
	const cut = bottoms.find((it) => it.name === name)?.bottom;
	return (
		shoes.endsWith("Boots") &&
		cut?.shape === "trousers" &&
		cut.hem < 0.12 &&
		!(name === "slim" && shoes === "tallBoots")
	);
};
