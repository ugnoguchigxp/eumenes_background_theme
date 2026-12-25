/** What people wore in the Japan of old tales. Nobody gets it unless it is asked for (./folk.ts). */
import { type BottomCut, c, type Kind, kind, type TopCut } from "./wear-kind";

const kimono: TopCut = {
	hem: 0.115,
	ease: 0.017,
	loose: 0.9,
	// It hangs straight from what stands out furthest.
	below: 1,
	flare: 0.045,
	neck: "crossed",
	collar: "crossed",
	sleeve: 1.74,
	sleeveEase: 0.03,
	cuff: "hanging",
	pouch: 0.085,
	waist: 1.075,
	obi: 0.095,
};
/** To work in: the sleeves are plain tubes. */
const working: TopCut = {
	...kimono,
	sleeve: 1.66,
	sleeveEase: 0.028,
	pouch: 0.024,
	obi: 0.06,
};
const quiet = c("indigo", "tea", "mouse", "kite", "warbler", "charcoal");
const soft = c("wisteria", "azuki", "paleIndigo", "warbler", "persimmon");

export const oldTops: Kind[] = [
	kind({
		name: "kimono",
		label: "着物",
		dress: true,
		under: true,
		top: kimono,
		colours: [...quiet, ...soft],
	}),
	kind({
		name: "apronKimono",
		label: "前掛けの着物",
		sex: -1,
		dress: true,
		under: true,
		style: "work",
		top: { ...working, hem: 0.15, obi: 0.07 },
		details: ["darkBand", "apron"],
		colours: [...soft, ...c("indigo", "mouse")],
	}),
	kind({
		name: "shortKimono",
		label: "短い着物",
		under: true,
		style: "work",
		top: { ...working, hem: 0.52, flare: 0.06 },
		details: ["darkBand"],
		colours: [...quiet, ...c("persimmon", "hemp")],
	}),
	kind({
		name: "noragi",
		label: "野良着",
		under: true,
		style: "work",
		top: { ...working, hem: 0.82, flare: 0.09 },
		details: ["darkBand"],
		colours: [...quiet, ...c("persimmon", "paleIndigo")],
	}),
];
const open: TopCut["open"] = [
	[0.4, 0.075],
	[1.1, 0.06],
	[1.36, 0.052],
	[1.5, 0.062],
];
export const oldOvers: Kind[] = [
	kind({
		name: "haori",
		label: "羽織",
		style: "formal",
		top: {
			...kimono,
			waist: undefined,
			below: undefined,
			obi: undefined,
			hem: 0.62,
			ease: 0.024,
			loose: 0.95,
			neck: "v",
			collar: "none",
			sleeveEase: 0.036,
			pouch: 0.1,
			open,
		},
		details: ["openBand"],
		colours: c("charcoal", "indigo", "kite", "mouse", "warbler"),
	}),
	kind({
		name: "sleevelessHaori",
		label: "袖なし羽織",
		weather: "cool",
		top: {
			...kimono,
			waist: undefined,
			below: undefined,
			obi: undefined,
			hem: 0.8,
			ease: 0.03,
			loose: 0.95,
			flare: 0.05,
			neck: "v",
			collar: "none",
			sleeve: 0,
			sleeveEase: undefined,
			cuff: undefined,
			pouch: undefined,
			strap: 0.17,
			open,
		},
		details: ["openBand"],
		colours: c("persimmon", "kite", "azuki", "indigo", "tea"),
	}),
];
const trousers: BottomCut = {
	shape: "trousers",
	top: 1.05,
	hem: 0.075,
	ease: 0.04,
	knee: 0.066,
	end: 0.05,
};
export const oldBottoms: Kind[] = [
	kind({
		name: "monpe",
		label: "もんぺ",
		style: "work",
		bottom: trousers,
		details: ["cuffRib", "seamless"],
		colours: c("indigo", "mouse", "kite", "tea", "azuki"),
	}),
	kind({
		name: "momohiki",
		label: "股引",
		style: "work",
		bottom: { ...trousers, ease: 0.012, knee: 0.016, end: 0.012, hem: 0.095 },
		details: ["seamless"],
		colours: c("indigo", "charcoal", "mouse", "tea"),
	}),
	kind({
		name: "hakama",
		label: "はかま",
		style: "formal",
		holds: true,
		bottom: {
			shape: "skirt",
			top: 1.1,
			hem: 0.09,
			ease: 0.014,
			flare: 0.13,
			pleats: 12,
		},
		details: ["waistband"],
		colours: c("indigo", "mouse", "charcoal", "tea", "warbler"),
	}),
];
