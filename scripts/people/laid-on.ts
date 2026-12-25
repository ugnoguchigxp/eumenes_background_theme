/** What somebody has on over their clothes, and in which colours: capes and aprons. */
import type { dice } from "./asked";
import { huesOf, twoColoured } from "./cloths";
import type { Outfit } from "./outfit";
import { lightness } from "./wear-paint";
import { type Laid, laid, type Role, type World } from "./worlds/world";

type Dice = ReturnType<typeof dice>;
interface About {
	world: World;
	role: Role;
	man: boolean;
	age: number;
	/** Everything they have on, and what of it was asked for. */
	wear: Outfit;
	own: Partial<Outfit>;
	hat?: string;
}
type Some = [often: number, names: string[]];
const carried = ["shoulderBag", "shoulderBag", "rucksack"];
/** Of today's people, whatever else they are. */
function todays({ role, man, age, wear }: About): Partial<Record<Laid, Some>> {
	const neat = !!role.suit || wear.top === "none";
	const coated = /[cC]oat|parka|trench/.test(wear.over);
	return {
		slung: [age < 60 ? 2.6 : 1.4, age < 40 ? carried : ["shoulderBag"]],
		gloves: coated ? [2, ["gloves"]] : undefined,
		shoulders: !man && age > 34 ? [0.9, ["shawl"]] : undefined,
		waist:
			age < 45 && !neat && wear.over === "none" && wear.bottom !== "none"
				? [0.6, ["tiedJacket"]]
				: undefined,
	};
}
/** What bags are made of. */
const leather = ["#6d5238", "#3f342e", "#8a6a48", "#42424a", "#394367"];
const calm = ["#42424a", "#ece2c9", "#78533b", "#b3aca0", "#394367"];
const bright = [
	"#7a353f",
	"#446151",
	"#356c70",
	"#e1a941",
	"#bd5e41",
	"#688eb3",
];

/** The same dice give the same things; every throw is made for everybody. */
export function laidOn(d: Dice, about: About): Partial<Outfit> {
	const { world, role, man, age, wear, own, hat } = about;
	const set = (man ? (role.men ?? role.women) : (role.women ?? role.men))!;
	const usual = world.name === "today" ? todays(about) : {};
	const out: Partial<Outfit> = {};
	const outer =
		wear.over !== "none"
			? wear.overColour
			: wear.top !== "none"
				? wear.topColour
				: wear.bottomColour;
	const seen = [
		outer,
		...(["top", "bottom"] as const).flatMap((slot) =>
			wear[slot] === "none" ? [] : [wear[`${slot}Colour`]],
		),
		...(wear.shoes === "none" ? [] : [wear.shoeColour]),
		...(wear.blocks === "none" ? [] : [wear.blocksColour]),
		...(wear.overBlocks === "none" ? [] : [wear.overBlocksColour]),
		...(wear.mark !== "none" ||
		[wear.pattern, wear.overPattern, wear.bottomPattern].some(twoColoured)
			? [wear.patternColour]
			: []),
		...(hat ? [hat] : []),
	];
	for (const slot of laid) {
		const [may, which, hue] = [d.next() * 10, d.next(), d.next()];
		const some = set[slot] ?? role[slot] ?? usual[slot];
		const thrown =
			some && may < some[0]
				? some[1][Math.floor(which * some[1].length)]!
				: "none";
		// A pack on the back and cloth over the shoulders do not go together.
		const both =
			slot === "shoulders"
				? (own.slung ?? out.slung) === "rucksack"
				: thrown === "rucksack" && (own.shoulders ?? "none") !== "none";
		const name = both ? "none" : thrown;
		out[slot] = name;
		if ((own[slot] ?? name) === "none") continue;
		// Told from what it lies on, and no fourth colour to the rest.
		const under = slot === "waist" ? wear.bottomColour : outer;
		const fits = (list: string[], apart: number) =>
			list.filter(
				(it) =>
					Math.abs(lightness(it) - lightness(under)) >= apart &&
					huesOf([...seen, it]).length <= 3,
			);
		const named = set.colours?.[slot] ?? role.colours?.[slot];
		const common =
			slot === "slung" || slot === "gloves"
				? leather
				: (world.dyes ?? [...calm, ...bright]);
		const all = named ?? common;
		const list = [
			fits(all, 0.12),
			fits(all, 0),
			named ?? [],
			slot === "slung" ? leather : calm,
		].find((it) => it.length)!;
		const colour = list[Math.floor(hue * list.length)]!;
		out[`${slot}Colour`] = colour;
		seen.push(colour);
	}
	const [open, up] = [d.next(), d.next()];
	if (world.name === "today" && !role.suit) {
		if (open < 0.3) out.undone = 1;
		if (up < 0.22 && age < 55) out.rolled = 1;
	}
	return out;
}

/** The colour of what a hat goes with: of what lies under that, where they have none of it on. */
export function likeOf(slot: NonNullable<Role["hatLike"]>, wear: Outfit) {
	const top = wear.top === "none" ? wear.bottomColour : wear.topColour;
	if (slot === "bottom")
		return wear.bottom === "none" ? top : wear.bottomColour;
	if (slot === "blocks")
		return wear.blocks === "none" ? top : wear.blocksColour;
	if (slot === "top" || wear[slot] === "none") return top;
	return wear[`${slot}Colour`];
}
