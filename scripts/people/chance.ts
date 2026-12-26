/** Who somebody is of whom nothing is said: their build, colours, mood, hair and clothes. */
import type { Asked, dice, Look, Person } from "./asked";
import {
	beards,
	type Blend,
	brows,
	dyes,
	frames,
	metals,
	origins,
	type Origin,
	tattoos,
} from "./choices";
import { type About, type Closet, dressedAs } from "./dressing";
import { footwear } from "./shoes-kinds";
import { garments } from "./wear-kinds";
import type { Role, World } from "./worlds/world";

type Dice = ReturnType<typeof dice>;

/** Brows nobody gets unless they are asked for. */
const rare = new Set(["dots", "joined", "bushy", "rising"]);

const curls: Record<Origin, [number, number]> = {
	middleEastern: [0.1, 0.6],
	asian: [0, 0.25],
	white: [0, 0.5],
	black: [0.8, 1],
};
/** What goes with an origin: colours, and how hair curls. */
export type Its = Pick<Blend, "skin" | "hair" | "iris" | "coily">;
export const itsOf = (main: Origin): Its => ({
	...origins[main],
	coily: curls[main],
});

/** Most people smile a little when somebody draws them. */
export function moodOf(d: Dice): Person["mood"] {
	const which = d.next();
	const much = d.in(0.5, 1);
	if (which < 0.56) return { smile: much };
	if (which < 0.69) return { smile: 0.15 };
	if (which < 0.76) return { pout: much * 0.35, browsDown: much * 0.4 };
	if (which < 0.94) return { laugh: 0.2 + much * 0.7 };
	return { smile: 0.5, browsUp: much * 0.5 };
}

/**
 * One in seven is heavy, one in ten thin, one man in six strong; and nobody is made in the same
 * proportions as the next one.
 */
export function buildOf(d: Dice, man: boolean): Person["body"] {
	const [which, much, tall] = [d.next(), d.next(), d.bell()];
	const [strong, power] = [d.next(), d.next()];
	const weight =
		which < 0.15
			? 1.5 + 1.7 * much ** 0.8
			: which < 0.25
				? -1.4 - 1.3 * much
				: (much - 0.5) * 1.6;
	const round = (n: number) => Math.round(n * 100) / 100 || 0;
	const some = (much: number, most: number) =>
		round(Math.min(most, Math.max(-most, d.bell() * much)));
	const height = round(Math.min(1.35, Math.max(-1.8, tall * 1.15)));
	// The same weight on somebody small is more of it, and so is the same strength.
	const stout = weight > 0 ? weight * (1 + 0.2 * Math.min(0, height)) : weight;
	const muscle =
		(strong < (man ? 0.17 : 0.06) ? 0.9 + 1.1 * power : 0.2 * power) *
		(1 + 0.27 * Math.min(0, height));
	// Drawn people have large heads; the tall and the heavy no smaller ones than most.
	const head = round(0.45 + some(0.3, 0.7));
	return {
		weight: round(stout),
		// The strong are broad by their shoulders' own flesh.
		shoulderWidth: Math.min(muscle > 1 ? 0.3 : 1.6, some(0.7, 1.6)),
		hipWidth: some(0.6, 1.4),
		legLength: some(0.7, 1.6),
		headSize: height > 1 || weight > 1.4 ? Math.max(0.3, head) : head,
		neckLong: some(0.3, 0.7),
		// No further than the slider goes, or it would be cut off when it comes back from outside.
		height,
		muscle: round(muscle),
	};
}

/** One more to choose from would give every number another beard. */
const usual = beards.filter(({ name }) => name !== "outline");
export function lookOf(d: Dice, its: Its, man: boolean, age: number): Look {
	const greyFrom = d.in(44, 66);
	const grey = d.of(["grey", "silver", "white"] as const);
	const own = d.of(its.hair);
	const [dyed, dye] = [d.next(), d.of(dyes)];
	const [bearded, beard, freckled, freckles] = [
		d.next(),
		d.of(usual).name,
		d.next(),
		d.in(0.3, 1),
	];
	const [lash, lips, shadow, liner, fold] = [
		d.next(),
		d.next(),
		d.next(),
		d.next(),
		d.next(),
	] as const;
	const [marked, tattoo] = [d.next(), d.of(tattoos.slice(1)).name];
	return {
		skin: d.in(...its.skin),
		warmth: d.in(-0.5, 0.5),
		// (Nobody has this by chance.)
		tint: 0,
		hue: 0,
		hair: age > greyFrom + 9 ? grey : dyed < 0.05 && age < 40 ? dye : own,
		iris: d.of(its.iris),
		irisSize: d.in(-0.3, 0.3),
		brow: d.of(brows.filter(({ name }) => !rare.has(name))).name,
		browUp: d.in(-1, 1) + (man ? 0 : 1),
		browThick: d.in(-0.25, 0.25) + (man ? 0.24 : -0.35),
		browTilt: d.in(-8, -1),
		browArch: 0,
		lidBalance: 0,
		browBalance: 0,
		cornerBalance: 0,
		smileWidth: 0,
		browApart: d.in(-1, 1),
		browDark: d.in(0.6, 1),
		browGrey: 0,
		beard:
			man && bearded < 0.5
				? age < 45 && beard.startsWith("long")
					? "stubble"
					: beard
				: "none",
		beardDark: d.in(0.5, 1),
		tattoo: marked < 0.05 ? tattoo : "none",
		scalp: d.in(0.85, 1),
		lash: man ? 0.05 + 0.15 * lash : 0.45 + 0.35 * lash,
		fold: its.coily[1] < 0.3 ? 0.8 * fold : 0.5 + 0.5 * fold,
		freckles: its.skin[1] < 0.4 && freckled < 0.25 ? freckles : 0,
		blush: d.in(0.25, 0.7),
		relief: 0,
		nasolabial: 0,
		eyeBags: 0,
		lowerLid: 0,
		browFurrow: 0,
		foreheadLines: 0,
		lipColour: man ? 0.05 : 0.24 + 0.4 * lips,
		shadow: man ? 0 : 0.5 * shadow,
		liner: man ? 0 : 0.6 * liner,
	};
}

/** The same face as it was seen in another world, or in a role that asks for something of it. */
export function lookIn(
	d: Dice,
	look: Look,
	its: Its,
	{ world, role, man }: { world: World; role: Role; man: boolean },
): Look {
	const own = d.of(its.hair);
	const [often, names] = role.beard ?? [];
	const [bearded, beard] = [d.next() * 10, d.of(names ?? ["none"])];
	const dyed = (dyes as readonly string[]).includes(look.hair);
	return {
		...look,
		...(dyed && (!world.now || world.sober) && { hair: own }),
		...(!world.now && {
			tattoo: "none",
			shadow: 0,
			liner: 0,
		}),
		...(man &&
			often !== undefined && { beard: bearded < often ? beard : "none" }),
	};
}

const every = Object.values(garments).flat();
const closet: Closet = {
	colours: (name) =>
		(
			every.find((it) => it.name === name) ??
			footwear.find((it) => it.name === name)
		)?.colours ?? [],
	trims: (name) => footwear.find((it) => it.name === name)?.trims ?? [],
	dress: (name) => !!every.find((it) => it.name === name)?.dress,
	alone: (name) => !!every.find((it) => it.name === name)?.alone,
};
export function wornBy(
	d: Dice,
	about: Omit<About, "coily"> & { coily: [number, number] },
): Pick<Asked, "hair" | "wear"> & { role: Role } {
	const { role, wear, hair } = dressedAs(
		d,
		{ ...about, coily: d.in(...about.coily) },
		closet,
	);
	const grey = Math.min(1, Math.max(0, (about.age - 38) / 26)) * d.in(0.2, 1);
	const trinkets = {
		frameColour: d.of(frames),
		jewelColour: d.of(metals),
		jewelSize: d.next(),
	};
	return { role, hair: { grey, ...hair }, wear: { ...wear, ...trinkets } };
}
