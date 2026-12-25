/** What somebody's clothes are woven of and sewn together from, once it is settled which clothes they are. */
import type { dice } from "./asked";
import type { Outfit } from "./outfit";
import type { Role, World } from "./worlds/world";

type Dice = ReturnType<typeof dice>;
/** What a garment of today is had in: the same name more than once comes up more often. */
interface Stock {
	patterns?: string[];
	blocks?: string[];
	/** Something may be printed or sewn on its breast. */
	mark?: true;
}
const tee: Stock = {
	patterns: ["stripes", "stripes", "tieDye", "dots", "bands"],
	blocks: ["sleeves", "collar", "chestBand", "sleeves"],
	mark: true,
};
const sweat: Stock = {
	patterns: ["stripes", "tieDye", "checks"],
	blocks: ["yoke", "chestBand", "halves", "sleeves"],
	mark: true,
};
const shirt: Stock = {
	patterns: ["plaid", "gingham", "uprights", "pinstripe", "dots", "stripes"],
	blocks: ["collar", "yoke"],
};
const dress: Stock = {
	patterns: [
		"hemmed",
		"flowers",
		"leaves",
		"dots",
		"paisley",
		"gingham",
		"diagonal",
		"checks",
		"tieDye",
	],
	blocks: ["lower", "edges", "lower"],
};
const coat: Stock = { patterns: ["houndstooth", "tweed", "plaid", "tweed"] };
const stocks: Record<string, Stock> = {
	tee,
	teeTucked: tee,
	tank: { patterns: ["stripes", "tieDye", "leaves"], mark: true },
	longTee: { ...tee, blocks: ["sleeves", "chestBand", "yoke"] },
	polo: { patterns: ["stripes"], blocks: ["collar", "chestBand"], mark: true },
	sweatshirt: sweat,
	hoodie: sweat,
	sweater: {
		patterns: ["argyle", "bands", "cable", "stripes", "bands"],
		blocks: ["chestBand", "yoke", "edges"],
	},
	turtleneck: { patterns: ["cable", "stripes", "uprights"] },
	shirt,
	shirtRolled: shirt,
	shirtTucked: { patterns: ["pinstripe", "gingham", "uprights"] },
	bandShirt: { patterns: ["uprights", "pinstripe"] },
	blouse: {
		patterns: ["dots", "flowers", "paisley", "leaves", "gingham"],
		blocks: ["collar"],
	},
	tunic: { patterns: ["paisley", "flowers", "hemmed", "tieDye"] },
	gatheredDress: dress,
	looseDress: dress,
	wrapDress: { patterns: dress.patterns },
	sari: { patterns: ["paisley", "bands", "dots"] },
	jumpsuit: { blocks: ["collar", "yoke"], mark: true },
	cardigan: { patterns: ["argyle", "cable", "bands"], blocks: ["edges"] },
	longCardigan: { patterns: ["bands", "cable", "uprights"], blocks: ["edges"] },
	knitVest: { patterns: ["argyle", "cable", "bands"], blocks: ["edges"] },
	trackJacket: { blocks: ["sleeves", "yoke", "chestBand", "halves"] },
	workJacket: { patterns: ["plaid"], blocks: ["collar", "yoke"] },
	denimJacket: { patterns: ["denim"], blocks: ["collar", "sleeves"] },
	parka: { blocks: ["yoke", "sleeves"] },
	puffer: { blocks: ["yoke", "halves", "chestBand"] },
	vest: { blocks: ["yoke"] },
	blazer: coat,
	longCoat: coat,
	wrapCoat: coat,
	pleatedSkirt: { patterns: ["houndstooth", "plaid", "gingham"] },
	longSkirt: { patterns: ["hemmed", "gingham", "dots", "paisley"] },
	shortSkirt: { patterns: ["houndstooth", "plaid", "gingham"] },
	chinos: { patterns: ["houndstooth", "plaid"] },
	wide: { patterns: ["pinstripe", "houndstooth"] },
	palazzo: { patterns: ["paisley", "uprights", "leaves"] },
	culottes: { patterns: ["gingham", "pinstripe"] },
};
/** Those that go beside others. */
const quiet = new Set(["plain", "denim", "tweed", "cable", "pinstripe"]);
/** Second colours: such as go with everything, and such as catch the eye. */
const calm = ["#ece2c9", "#302f34", "#ece9e1", "#95959b", "#78533b"];
const bright = [
	"#e1a941",
	"#bd5e41",
	"#7a353f",
	"#446151",
	"#356c70",
	"#688eb3",
	"#cf8c8f",
	"#394367",
	"#a0c3ac",
];

const parts = (hex: string) =>
	[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [
		number,
		number,
		number,
	];
const light = (hex: string) => {
	const [r, g, b] = parts(hex);
	return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
/** Where on the wheel a colour is, in degrees; black, white, greys, creams and browns are nowhere. */
export function hueOf(hex: string): number | undefined {
	const [r, g, b] = parts(hex);
	const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
	const much = most - least;
	if (much < 34) return;
	const hue =
		60 *
		(most === r
			? ((g - b) / much + 6) % 6
			: most === g
				? (b - r) / much + 2
				: (r - g) / much + 4);
	// What is brown or sandy is a dull orange.
	return hue > 14 && hue < 50 && much < 120 ? undefined : hue;
}
const alike = (a: number, b: number) =>
	Math.abs(((a - b + 540) % 360) - 180) < 30;
/** The colours of a whole outfit, each hue once. */
export function huesOf(colours: string[]) {
	const out: number[] = [];
	for (const hex of colours) {
		const hue = hueOf(hex);
		if (hue !== undefined && !out.some((it) => alike(it, hue))) out.push(hue);
	}
	return out;
}
/** Whether a pattern is drawn in the second colour. */
export const twoColoured = (pattern: string) =>
	!/^(plain|pinstripe|tweed|denim|cable|uprights|splashed|houndstooth)$/.test(
		pattern,
	);

interface About {
	world: World;
	role: Role;
	/** Everything they have on, as it was thrown or asked for, and what of it was asked for. */
	wear: Outfit;
	own: Partial<Outfit>;
	hat?: string;
}
/** The same dice give the same cloth; every throw is made for everybody. */
export function clothOf(
	d: Dice,
	about: About,
): { wear: Partial<Outfit>; hatColour?: string } {
	const { world, role, wear, own, hat } = about;
	const some = <T>(list: readonly T[] | undefined, throw_: number) =>
		list?.length ? list[Math.floor(throw_ * list.length)] : undefined;
	/** So many of ten of those in a role have something of it. */
	const ofRole = (it: Role["mark"], may: number, which: number) =>
		it && may * 10 < it[0] ? some(it[1], which)! : "none";
	const roll = () => [d.next(), d.next(), d.next()] as const;
	const [top, over, bottom, sign] = [roll(), roll(), roll(), roll()];
	const [size, bold, eye, eyeOver] = [d.next(), d.next(), roll(), roll()];

	const out = {
		pattern: wear.pattern,
		overPattern: wear.overPattern,
		bottomPattern: wear.bottomPattern,
		blocks: ofRole(role.blocks, top[0], top[1]),
		overBlocks: ofRole(role.overBlocks, over[0], over[1]),
		mark: ofRole(role.mark, sign[0], sign[1]),
	};
	const body = wear.top === "none" ? wear.bottom : wear.top;
	const covered = wear.over !== "none";
	if (world.stocked && !own.pattern && !own.blocks) {
		const stock = stocks[body] ?? {};
		const smart = !!role.suit;
		const list = stock.patterns?.filter((it) => !smart || quiet.has(it));
		// Nobody knits a check: what a garment is not had in gives way.
		if (stock.patterns && !quiet.has(out.pattern))
			if (!stock.patterns.includes(out.pattern)) out.pattern = "plain";
		if (out.pattern === "plain" && wear.top !== "none") {
			if (top[0] < 0.36) out.pattern = some(list, top[1]) ?? "plain";
			// What is sewn of two cloths is hidden under a coat.
			else if (top[0] < 0.72 && !covered)
				out.blocks = some(stock.blocks, top[1]) ?? "none";
		} else if (wear.top === "none" && top[0] < 0.4)
			out.blocks = some(stock.blocks, top[1]) ?? "none";
		if (
			stock.mark &&
			out.pattern === "plain" &&
			!covered &&
			(out.blocks === "none" || /sleeves|collar/.test(out.blocks)) &&
			sign[0] < 0.5
		)
			out.mark = some(signs, sign[1])!;
	}
	if (world.stocked && !own.overPattern && !own.overBlocks && !role.suit) {
		const stock = stocks[wear.over] ?? {};
		if (covered && out.overPattern === "plain") {
			const list = stock.patterns?.filter(
				(it) => quiet.has(out.pattern) || quiet.has(it),
			);
			if (over[0] < 0.42) out.overPattern = some(list, over[1]) ?? "plain";
			else if (over[0] < 0.75)
				out.overBlocks = some(stock.blocks, over[1]) ?? "none";
		}
	}
	const still =
		quiet.has(out.pattern) &&
		quiet.has(out.overPattern) &&
		out.blocks === "none" &&
		out.overBlocks === "none";
	if (
		world.stocked &&
		!own.bottomPattern &&
		!role.suit &&
		still &&
		out.bottomPattern === "plain" &&
		bottom[0] < 0.3
	)
		out.bottomPattern = some(stocks[wear.bottom]?.patterns, bottom[1])!;
	out.bottomPattern ??= "plain";

	const all = { ...wear, ...out, ...own };
	const beside = [
		body === wear.top ? wear.topColour : wear.bottomColour,
		...(covered ? [wear.overColour] : []),
		...(wear.top === "none" || wear.bottom === "none"
			? []
			: [wear.bottomColour]),
	];
	// A hat or shoes that would be a fourth colour are grey, brown or black ones.
	const hatColour =
		hat && huesOf([...beside, hat]).length > 3
			? light(hat) > 0.3
				? "#b3aca0"
				: "#42424a"
			: hat;
	if (hatColour) beside.push(hatColour);
	const shoeColour =
		!own.shoeColour && huesOf([...beside, wear.shoeColour]).length > 3
			? light(wear.shoeColour) > 0.3
				? "#78533b"
				: "#35302f"
			: wear.shoeColour;
	if (wear.shoes !== "none") beside.push(shoeColour);
	// A colour that is told from the cloth: mostly one that goes with everything.
	const second = (
		cloth: string,
		[may, which, other]: readonly [number, number, number],
		named: string[] | undefined,
		apart: number,
	) => {
		const told = (list: string[]) =>
			list.filter((it) => Math.abs(light(it) - light(cloth)) >= apart);
		if (named) return some(told(named), which) ?? some(named, which)!;
		const fits = told(bright).filter(
			(it) => huesOf([...beside, it]).length <= 3,
		);
		const own = world.dyes ? told(world.dyes) : may < 0.5 ? told(calm) : fits;
		return some(own, which) ?? some(told(calm), other) ?? "#ece2c9";
	};
	const cloth =
		out.pattern === "plain" && covered && out.overPattern !== "plain"
			? wear.overColour
			: twoColoured(out.pattern) || out.mark !== "none"
				? beside[0]!
				: wear.bottomColour;
	const trims = role.colours?.trim;
	const patternColour = second(cloth, eye, role.colours?.pattern ?? trims, 0.2);
	const more: Partial<Outfit> = {};
	if (out.blocks !== "none" && out.blocks !== "reflective")
		more.blocksColour = second(beside[0]!, eye, role.colours?.blocks, 0.18);
	if (out.overBlocks !== "none" && out.overBlocks !== "reflective")
		more.overBlocksColour = second(
			wear.overColour,
			eyeOver,
			role.colours?.blocks,
			0.18,
		);
	const used = [all.pattern, all.overPattern, all.bottomPattern].some(
		twoColoured,
	);
	// Whoever names a pattern has it as it always is, in the colour of the trimmings.
	const named = !!(
		own.pattern ||
		own.overPattern ||
		own.bottomPattern ||
		own.trimColour
	);
	const cloths: Partial<Outfit> = {
		...out,
		...more,
		shoeColour,
		...(!named && (used || out.mark !== "none") && { patternColour }),
		...(world.stocked &&
			!named &&
			used && {
				patternSize: some([1, 1, 0.75, 1.3, 1.7], size)!,
				patternBold: some([0.5, 0.5, 0.35, 0.7], bold)!,
			}),
	};
	return { wear: cloths, hatColour };
}
export const signs = ["ring", "leaf", "diamond", "wave", "mountain", "dots"];
