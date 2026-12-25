/** Hair and clothes for somebody out of a world: what belongs together, in colours that go together. */
import type { dice } from "./asked";
import { type Hairdo, hairKinds } from "./hair";
import type { Outfit } from "./outfit";
import type { Role, World } from "./worlds/world";

type Dice = ReturnType<typeof dice>;

const jeanCuts = new Set(["straight", "slim", "wide", "overalls", "shorts"]);
const denims = ["#4c658c", "#8ea6c2", "#333c5c", "#4c658c", "#3b3b42"];
const knotted = /[bB]un$|[tT]ails?$|braid/;
const usualTights = [
	"black",
	"black",
	"grey",
	"navy",
	"brown",
	"wine",
	"whiteSocks",
	"navySocks",
];
const tweeds = new Set(["blazer", "longCoat", "waistcoat"]);

const light = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) =>
		Number.parseInt(hex.slice(i, i + 2), 16),
	) as [number, number, number];
	return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
export interface About {
	sex: number;
	age: number;
	coily: number;
	/** The role is theirs whatever their age. */
	world: World;
	roles: readonly Role[];
	/** What they were asked to wear. */
	own: Partial<Outfit>;
}
/** What the lists say of a garment by its name. */
export interface Closet {
	colours: (name: string) => string[];
	trims: (name: string) => string[];
	dress: (name: string) => boolean;
	alone: (name: string) => boolean;
}

/** Hair and clothes for somebody. The same dice give the same ones; every throw is made for everybody. */
export function dressedAs(d: Dice, about: About, closet: Closet) {
	const { sex, age, coily, world, roles, own } = about;
	const man = sex > 0;
	const now = !!world.now;
	/** Today's go as they always did. */
	const still = world.name === "today";
	const usual = roles.map(({ ages, often, women, men }) =>
		age < ages[0] || age > ages[1] || !(man ? men : women)
			? 0
			: often[man ? 1 : 0],
	);
	const pick = <T>(list: readonly T[], much: number[]) => {
		let left = d.next() * much.reduce((a, b) => a + b, 0);
		return list.find((_, i) => (left -= much[i]!) < 0) ?? list[0]!;
	};
	// Of an age that no role is for, they are of the one that comes nearest.
	const off = ({ ages }: Role) => Math.max(ages[0] - age, age - ages[1], 0);
	const drawn = pick(roles, usual);
	const who = usual.some((much) => much > 0)
		? drawn
		: (roles
				.filter(({ women, men }) => (man ? men : women))
				.sort((a, b) => off(a) - off(b))[0] ?? drawn);
	const set = (man ? (who.men ?? who.women) : (who.women ?? who.men))!;
	const dyes = { ...who.colours, ...set.colours };
	const colours = (slot: "top" | "over" | "bottom", name: string) => {
		const all = dyes[slot] ?? closet.colours(name);
		if (!world.dyes || dyes[slot]) return all;
		const some = all.filter((it) => world.dyes!.includes(it));
		return some.length || !all.length ? some : world.dyes;
	};
	const never = new Set([...(world.never ?? []), ...(who.never ?? [])]);
	/** Throws as ever, and then goes without. */
	const unless = <T extends string>(name: string, it: T) =>
		never.has(name as never) ? "none" : it;
	// Of today's people nobody asks how the rest goes with one thing they were given.
	const given = still ? {} : own;
	const thrown = d.of(set.top);
	const top = given.top ?? thrown;
	const [mayOver, over] = [d.next() * 10, d.of(set.over?.[1] ?? ["none"])];
	const lowest = d.of(set.bottom);
	const bottom = given.bottom ?? lowest;
	const worn = {
		top: closet.alone(bottom) ? "none" : top,
		over: given.over ?? (mayOver < (set.over?.[0] ?? 0) ? over : "none"),
		bottom: closet.dress(top) ? "none" : bottom,
		shoes: d.of(set.shoes),
	};
	// Something of their own in place of a dress, or of what is worn alone, leaves half of them with nothing on.
	const sets = [
		...world.roles.map(({ men, women }) => (man ? men : women)),
		...world.roles.map(({ men, women }) => (man ? women : men)),
	];
	const beside = (slot: "top" | "bottom", its: string) =>
		sets.find(
			(it) =>
				it?.[slot === "top" ? "bottom" : "top"].includes(its) &&
				it[slot][0] !== "none",
		)?.[slot][0];
	const [upper, under] = [own.top ?? worn.top, own.bottom ?? worn.bottom];
	if (under === "none" && !own.bottom && !closet.dress(upper))
		worn.bottom =
			lowest !== "none"
				? lowest
				: (beside("bottom", upper) ??
					(now ? "straight" : man ? "easyTrousers" : "longSkirt"));
	if (upper === "none" && !own.top && !closet.alone(under))
		worn.top = thrown !== "none" ? thrown : (beside("top", under) ?? "longTee");
	/** A colour of the garment's own that stands apart from the one beside it. */
	const apart = (all: string[], from: string | undefined, by: number) => {
		const first = d.next();
		if (!all.length) return;
		const some = from
			? all.filter((it) => Math.abs(light(it) - light(from)) >= by)
			: all;
		const list = some.length ? some : all;
		return list[Math.floor(first * list.length)]!;
	};
	const [mayJeans, woven, blue] = [d.next(), d.next(), d.of(denims)];
	const jeans =
		now &&
		!who.suit &&
		!who.twin &&
		!dyes.bottom &&
		jeanCuts.has(worn.bottom) &&
		mayJeans < 0.55;
	const dyed = apart(colours("bottom", worn.bottom), undefined, 0) ?? "#4b5058";
	const lower = jeans ? blue : dyed;
	const topColour =
		apart(
			colours("top", worn.top),
			worn.bottom === "none" || who.twin ? undefined : lower,
			0.15,
		) ?? "#ece9e1";
	const bottomColour = who.twin && worn.bottom !== "none" ? topColour : lower;
	const outer = apart(colours("over", worn.over), topColour, 0.14) ?? lower;
	const matched = d.next() < 0.75 || who.suit === "always";
	const suited = !!who.suit && worn.over !== "none" && matched;
	const leathers = world.leathers && worn.shoes !== "none" && world.leathers;
	const shoeColour =
		apart(
			dyes.shoes ?? (leathers || closet.colours(worn.shoes)),
			undefined,
			0,
		) ?? "#4a3a30";
	const trims = dyes.trim ?? closet.trims(worn.shoes);
	const trim = d.next();
	const [low, high] = who.fit ?? (still ? [-0.3, 0.5] : [-0.2, 0.2]);
	const cloth =
		who.overPatterns?.[Math.floor(woven * who.overPatterns.length)] ??
		(woven < 0.16 ? "pinstripe" : woven < 0.34 ? "tweed" : "plain");
	const lowerCloth =
		who.bottomPatterns?.[Math.floor(woven * who.bottomPatterns.length)];
	const skirt = !worn.bottom.endsWith("Skirt")
		? "plain"
		: who.name === "kilt" || woven > 0.75
			? "plaid"
			: woven > 0.6
				? "flowers"
				: "plain";
	const jewels = who.necklace ?? [1, ["chain"], ["scarf"]];
	const [mayJewel, mayGlasses, mayRings, mayWatch, mayHat] = [
		d.next() * 10,
		d.next(),
		d.next(),
		d.next(),
		d.next() * 10,
	];
	const jewel = d.next();
	// Bare legs show under these.
	const skirted =
		!man && (worn.bottom === "none" || /Skirt|culottes/.test(worn.bottom));
	const [mayTights, whichTights] = [d.next(), d.next()];
	const [often, legwear] = who.tights ?? [skirted ? 4.5 : 0, usualTights];
	const mine = man ? jewels[2] : jewels[1];
	const pattern = d.of(set.patterns ?? ["plain"]);
	const seen = who.glasses ??
		world.glasses ?? [
			age > 50 ? 4.5 : 2,
			["round", "square", "square", "half"],
		];
	const belts = Array.isArray(who.belt)
		? who.belt
		: ["none", "brown", "black", "tan"];
	const wear: Partial<Outfit> = {
		...worn,
		topColour,
		overColour: suited ? bottomColour : outer,
		bottomColour,
		shoeColour,
		// The waistcoat over a shirt goes with the trousers.
		trimColour:
			worn.top === "shirtVest"
				? bottomColour
				: (trims[Math.floor(trim * trims.length)] ?? "#d9d3c6"),
		pattern,
		overPattern:
			suited || tweeds.has(worn.over) || who.overPatterns ? cloth : "plain",
		bottomPattern: who.twin
			? pattern
			: jeans
				? "denim"
				: suited
					? cloth
					: (lowerCloth ?? skirt),
		fit: d.in(low, high),
		// By the same throw as the watch, so that nothing else about anybody changes.
		pushed: still && mayWatch > 0.85 ? 0.8 : 0,
		glasses: unless(
			"glasses",
			mayGlasses * 10 < seen[0] ? d.of(seen[1]) : "none",
		),
		earrings: unless(
			"earrings",
			mayRings < (man ? 0.08 : 0.6)
				? d.of(["hoops", "studs", "drops"])
				: "none",
		),
		watch: unless(
			"watch",
			mayWatch < 0.35 ? d.of(["watch", "watch", "bangles"]) : "none",
		),
		necklace: unless(
			"necklace",
			mayJewel < jewels[0] && mine.length
				? mine[Math.floor(jewel * mine.length)]!
				: "none",
		),
		belt: unless("belt", who.belt ? d.of(belts) : "none"),
		tights: unless(
			"tights",
			mayTights * 10 < often
				? legwear[Math.floor(whichTights * legwear.length)]!
				: "none",
		),
	};
	const grows = (only?: readonly string[]) =>
		hairKinds.map(({ name, women, men, ages, coily: [low, high] }) =>
			age < ages[0] ||
			age > ages[1] ||
			coily < low ||
			coily > high ||
			world.unknown?.includes(name) ||
			only?.includes(name) === false
				? 0
				: // Whoever has to have it done so has it, be it ever so rare.
					(man ? men : women) + (only ? 0.3 : 0),
		);
	const done = grows(man ? who.hairs?.men : who.hairs?.women);
	const kind = pick(hairKinds, done.some((it) => it) ? done : grows()).name;
	const balding = d.next();
	const which = d.of(["receding", "crown", "horseshoe"] as const);
	const old = man ? Math.max(0, (age - 36) / 60) : 0;
	const hats =
		set.hat ??
		who.hat ??
		(still ? [0.9, ["beanie", "cap", "cap", "fedora"]] : [0, ["none"]]);
	const hair: Partial<Hairdo> = {
		kind,
		long: d.in(-0.6, 0.6),
		full: d.in(-0.5, 0.6),
		part: d.of([-1, 1, -0.6, 0.6, 0]),
		fringe: d.in(-0.7, 0.7),
		line: d.in(-0.6, 0.6),
		recess: d.next() * (man ? 0.2 + old : 0.15),
		// Nobody ties up what does not grow on the crown.
		bald: balding >= old || knotted.test(kind) ? "none" : which,
		hat: mayHat < hats[0] ? d.of(hats[1]) : "none",
		hatColour: d.of(
			who.hatColours ?? [
				"#c08a34",
				"#6d2f38",
				"#3d5748",
				"#333c5c",
				"#85858a",
				"#6b4a35",
				"#b3aca0",
				"#2f6064",
			],
		),
	};
	return { role: who, wear, hair };
}
