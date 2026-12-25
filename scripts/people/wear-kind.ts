/** How every garment is described, and the colours they come in. */

export interface Choice {
	name: string;
	label: string;
}
export type Neck =
	| "crew"
	| "wide"
	| "scoop"
	| "boat"
	| "square"
	| "v"
	| "deep"
	| "shirt"
	| "unbuttoned"
	| "open"
	| "band"
	| "turtle"
	| "hood"
	| "tailored"
	| "laid"
	| "crossed";
export type Collar =
	| "rib"
	| "shirt"
	| "open"
	| "band"
	| "turtle"
	| "hood"
	| "lapel"
	| "trench"
	| "leather"
	| "stand"
	| "crossed"
	| "none";
/** What is drawn or added on top of the plain cut. */
export type Detail =
	| "placket"
	| "buttons"
	| "buttonsDouble"
	| "zip"
	| "zipAside"
	| "stormFlap"
	| "chestZips"
	| "chestPocket"
	| "chestFlaps"
	| "lowFlaps"
	| "fourPockets"
	| "patchPockets"
	| "welt"
	| "breast"
	| "kangaroo"
	| "drawstrings"
	| "ribHem"
	| "ribCuffs"
	| "stitch"
	| "knit"
	| "vBand"
	| "openBand"
	| "embroidery"
	| "tie"
	| "waistcoat"
	| "belted"
	| "shine"
	/** Sewn through in rows, with something soft between. */
	| "quilt"
	/** Closed from one side of the neck to the other side of the hem. */
	| "aslant"
	| "seamWaist"
	| "tiers"
	| "wrap"
	| "sideStripes"
	| "tabs"
	| "epaulets"
	| "leatherCollar"
	| "collarPoints"
	| "crease"
	| "fly"
	| "slant"
	| "coins"
	| "cargo"
	| "turnup"
	| "cuffRib"
	| "waistband"
	| "hemBand"
	| "waistCord"
	| "beltLoops"
	| "kiltPin"
	| "bib"
	| "drape"
	/** Of a kimono: its band in a darker cloth, and an apron under the sash. */
	| "darkBand"
	| "apron"
	/** Trousers that have neither a fly nor pockets. */
	| "seamless";

export interface TopCut {
	/** Heights are those of the middling body, in metres. */
	hem: number;
	/** Off the skin. */
	ease: number;
	/** 0 follows the body, 1 hangs straight from what stands out furthest. */
	loose: number;
	/** The same under the waist, when not as above it. */
	below?: number;
	/** Outward for each metre down. */
	flare?: number;
	neck: Neck;
	collar: Collar;
	/** 0 none, 1 to the elbow, 2 to the wrist. */
	sleeve: number;
	sleeveEase?: number;
	/** Tailored: how much further out than the shoulder itself the sleeve is set in. */
	padded?: number;
	cuff?: "plain" | "rib" | "shirt" | "roll" | "bell" | "hanging";
	/** Hanging sleeves: how far they hang down behind the wrist. */
	pouch?: number;
	/** Sleeveless: how far from the middle the shoulder ends. */
	strap?: number;
	/** Where the armhole ends below, when not where it usually does. */
	armpit?: number;
	/** How much higher it ends at the sides than before and behind. */
	tail?: number;
	/** Where it is gathered or tied in, and how many folds hang from there. */
	waist?: number;
	gathers?: number;
	/** Something under it hangs further down: it goes with that. */
	along?: boolean;
	/** Of what is crossed in front: how deep the sash round the waist is. */
	obi?: number;
	/** Half the opening in front, from the hem up: [height, half width]. */
	open?: [number, number][];
}
export interface BottomCut {
	shape: "trousers" | "skirt";
	/** Where it ends above and below. */
	top: number;
	hem: number;
	/** Off the skin at the seat and thighs, at the knees, and at the lower end. */
	ease: number;
	knee?: number;
	end?: number;
	/** Its legs break over the shoe. */
	stacked?: boolean;
	/** Its legs go into tall boots, and nothing of them is made that is within. */
	booted?: boolean;
	/** Skirts: outward for each metre down. */
	flare?: number;
	pleats?: number;
	/** Overalls and boiler suits. */
	bib?: boolean;
}

export interface Kind extends Choice {
	/** Who usually has it on: -1 women, 1 men, 0 anybody. */
	sex: -1 | 0 | 1;
	ages: [number, number];
	weather: "warm" | "cool" | "any";
	style: "casual" | "formal" | "work" | "sport";
	/** Colours that suit it. */
	colours: string[];
	details: Detail[];
	/** A dress needs no bottom. */
	dress?: boolean;
	/** Worn tucked into the waistband. */
	tuck?: boolean;
	/** Something may be worn over it. */
	under?: boolean;
	/** Whatever is worn on the body goes into it, be it a kimono down to the feet. */
	holds?: boolean;
	/** A boiler suit needs no top. */
	alone?: boolean;
	top?: TopCut;
	bottom?: BottomCut;
}

const colour = {
	white: ["白", "#ece9e1"],
	cream: ["生成り", "#ece2c9"],
	sand: ["砂色", "#e1c292"],
	camel: ["キャメル", "#bd8b57"],
	mustard: ["からし", "#e1a941"],
	rust: ["赤茶", "#bd5e41"],
	coral: ["珊瑚", "#e4806f"],
	rose: ["くすみ桃", "#cf8c8f"],
	wine: ["えんじ", "#7a353f"],
	plum: ["暗紫", "#653554"],
	lavender: ["藤色", "#b99cce"],
	navy: ["紺", "#394367"],
	blue: ["青", "#688eb3"],
	sky: ["水色", "#bcd1ec"],
	denim: ["デニム紺", "#55719d"],
	paleDenim: ["淡いデニム", "#9fbad9"],
	teal: ["青緑", "#356c70"],
	sage: ["セージ", "#a0c3ac"],
	olive: ["オリーブ", "#7c805b"],
	moss: ["苔色", "#8c9b67"],
	forest: ["深緑", "#446151"],
	charcoal: ["消し炭", "#42424a"],
	black: ["黒", "#302f34"],
	grey: ["灰", "#95959b"],
	stone: ["石色", "#c8c1b3"],
	brown: ["焦げ茶", "#78533b"],
	ochre: ["黄土", "#cb9342"],
	orange: ["橙", "#e07d35"],
	// What was dyed with plants: indigo, persimmon, tea, madder, and the greys between them.
	indigo: ["藍", "#46566f"],
	paleIndigo: ["浅葱", "#7d95a0"],
	persimmon: ["柿渋", "#94644c"],
	kite: ["鳶", "#6b4d43"],
	tea: ["利休茶", "#8a7f64"],
	warbler: ["うぐいす", "#7b7d56"],
	mouse: ["ねずみ", "#87868a"],
	azuki: ["あずき", "#875558"],
	wisteria: ["藤ねずみ", "#837b91"],
	hemp: ["麻", "#cdbf9f"],
} as const;
/** The colours clothes come in, for whoever offers them by name. */
export const cloths = Object.entries(colour).map(([name, [label, own]]) => ({
	name,
	label,
	colour: own as string,
}));
export const c = (...names: (keyof typeof colour)[]) =>
	names.map((n): string => colour[n][1]);

const everyone = {
	sex: 0,
	ages: [18, 90],
	weather: "any",
	style: "casual",
} as const;
type Own = Partial<Kind> &
	Pick<Kind, "name" | "label" | "colours"> &
	Partial<{ details: Detail[] }>;
export const kind = (own: Own): Kind => ({
	...everyone,
	ages: [18, 90],
	details: [],
	...own,
});
/** Whether it is laid round the legs, and goes with them: a wide skirt under a crossed collar swings as any does. */
export const wrapped = (cut: TopCut) =>
	cut.collar === "crossed" && (cut.flare ?? 0) < 0.12;
/** Whether these are trousers that come down to the shoes and lie over their laces. */
export const overLaces = (cut?: BottomCut) =>
	cut?.shape === "trousers" && cut.hem < 0.12;
/** Close trousers, and those that end below the knee, go into a tall boot. */
export const inBoots = (cut: BottomCut | undefined, shoes: string) =>
	shoes === "tallBoots" &&
	cut?.shape === "trousers" &&
	cut.hem < 0.48 &&
	(cut.end! < 0.02 || !overLaces(cut));
/** The others come down over boots. */
export const overBoots = (cut: BottomCut | undefined, shoes: string) =>
	shoes.endsWith("Boots") && overLaces(cut) && !inBoots(cut, shoes);
