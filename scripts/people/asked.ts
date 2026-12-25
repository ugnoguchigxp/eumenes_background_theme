/** What may be asked of a person, and who they are when little is asked. */
import {
	blends,
	type FaceDials,
	type Feature,
	type Hair,
	type Iris,
	kinds,
	type Origin,
	origins,
} from "./choices";
import { buildOf, itsOf, lookOf, moodOf, wornBy } from "./chance";
import { ofOld } from "./folk";
import { type Hairdo, plainHair } from "./hair";
import { poses, suits } from "./pose";
import { pocketed, sleeveless } from "./wear-kinds";
import { type Outfit, plainWear } from "./outfit";

export interface Look {
	/** Light 0 to dark 1. */
	skin: number;
	/** Cool -1 to warm 1. */
	warmth: number;
	hair: Hair;
	iris: Iris;
	irisSize: number;
	brow: string;
	/** Millimetres up, steps of thickness, degrees outward end up, millimetres apart. */
	browUp: number;
	browThick: number;
	browTilt: number;
	browApart: number;
	browDark: number;
	beard: string;
	beardDark: number;
	/** One of `tattoos`. */
	tattoo: string;
	/** How much of the scalp shows hair cut to the skin. */
	scalp: number;
	lash: number;
	/** The fold over the eye. */
	fold: number;
	freckles: number;
	blush: number;
	lipColour: number;
	shadow: number;
	liner: number;
}
export interface Person {
	seed: number;
	/** Whose body it is, when not the seed's own. */
	bodySeed?: number;
	/** Woman -1 to man 1. */
	sex: number;
	/** Years, from 18. */
	age: number;
	origin: Partial<Record<Origin, number>>;
	/** How far this person is from the middling one of their kind: 0 not at all, 1 as people are. */
	variety: number;
	/** How well the face is put together, 0 to 1. */
	looks: number;
	/** How far it is drawn rather than copied from life: big eyes, little nose. 0 to 1. */
	drawn: number;
	kinds: Record<Feature, string>;
	/** On top of who they are: spreads for measures, steps for shapings. 0 changes nothing. */
	face: FaceDials;
	body: Partial<Record<string, number>>;
	/** Whole expressions, 0 to 1 each. */
	mood: Partial<Record<string, number>>;
	pose: string;
	hair: Hairdo;
	wear: Outfit;
	look: Look;
}
export type Asked = Partial<
	Omit<Person, "kinds" | "look" | "hair" | "wear">
> & {
	hair?: Partial<Hairdo>;
	wear?: Partial<Outfit>;
	kinds?: Partial<Person["kinds"]>;
	look?: Partial<Look>;
	/** One of `blends`: where the seed's own origin and colours are taken from. */
	blend?: string;
};

export function dice(seed: number) {
	let a = (seed ^ 0x9e3779b9) >>> 0;
	const next = () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), a | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
	return {
		next,
		bell: () =>
			Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
		of: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
		in: (low: number, high: number) => low + (high - low) * next(),
	};
}

/**
 * What is not asked for is thrown with the seed's dice: the same number is always the same person.
 * Everything is thrown whether it is needed or not, so that asking for an age changes no brow.
 */
export function settled(wish: Asked): Person {
	const seed = wish.seed ?? 1;
	const d = dice(seed);
	const ownSex = d.in(0.65, 1) * (d.next() < 0.5 ? -1 : 1);
	const sex = wish.sex ?? ownSex;
	const man = sex > 0;
	// Most are between twenty and forty-five.
	const years = d.next();
	const ownAge =
		years < 0.68 ? 19 + 26 * (years / 0.68) : 45 + 35 * ((years - 0.68) / 0.32);
	const age = wish.age ?? Math.round(ownAge);
	const asked = ofOld(wish, { sex, age }, dice(seed * 19 + 3));
	const chosen = d.of(blends);
	const blend = blends.find(({ name }) => name === asked.blend) ?? chosen;
	const origin = asked.origin ?? blend.of;
	const names = Object.keys(origins) as Origin[];
	const main = names.reduce((a, b) =>
		(origin[b] ?? 0) > (origin[a] ?? 0) ? b : a,
	);
	const its = asked.origin && !asked.blend ? itsOf(main) : blend;
	const some = Object.fromEntries(
		(Object.keys(kinds) as Feature[]).map((feature) => {
			const list = kinds[feature].filter(({ name }) => !odd.has(name));
			const kind = d.of(list).name;
			return [feature, d.next() < 0.45 ? "own" : kind];
		}),
	) as Person["kinds"];
	// One in seven is as good-looking as can be.
	const fair = d.bell();
	const looks =
		fair > 1.07 ? 1 : Math.min(0.9, Math.max(0.1, 0.6 + 0.3 * fair));
	const mood = moodOf(d);
	const stance = d.next();
	const body = buildOf(dice((asked.bodySeed ?? seed) * 13 + 4), man);
	const { hair, wear } = wornBy(dice(seed * 5 + 2), {
		sex,
		age,
		coily: its.coily,
	});
	const worn = { ...plainWear, ...wear, ...asked.wear };
	const build = { ...(asked.body ?? body) };
	return {
		seed,
		...(asked.bodySeed === undefined ? {} : { bodySeed: asked.bodySeed }),
		sex,
		age,
		origin,
		variety: asked.variety ?? 0.75,
		looks: asked.looks ?? looks,
		drawn: asked.drawn ?? 0.8,
		kinds: { ...some, ...asked.kinds },
		face: { ...asked.face },
		body: build,
		mood: { ...(asked.mood ?? mood) },
		// Where a belly is in the way no hand is put into a pocket or before it.
		pose:
			asked.pose ??
			poseOf(
				stance,
				age,
				pocketed(worn) && (build.weight ?? 0) < 1.3,
				(build.weight ?? 0) < 1.3 &&
					(worn.over === "none" ? worn.pattern : worn.overPattern) === "plain",
				!sleeveless(worn),
			),
		hair: { ...plainHair, ...hair, ...asked.hair },
		wear: worn,
		look: { ...lookOf(dice(seed * 3 + 1), its, man, age), ...asked.look },
	};
}

/** Kinds nobody gets unless they are asked for: they look out of a tale, or out of temper. */
const odd = new Set(["pointed", "stern"]);

/** The stance a throw between 0 and 1 falls on. */
function poseOf(
	throw_: number,
	age: number,
	pockets: boolean,
	clear: boolean,
	sleeved: boolean,
) {
	// Sleeves laid over a breast of the same pattern are not told apart; bare arms put behind are missed.
	const all = Object.entries(poses).filter(
		([name]) =>
			suits(name, age, pockets) &&
			(clear || name !== "front") &&
			(sleeved || name !== "behind"),
	);
	let left = throw_ * all.reduce((sum, [, { often }]) => sum + often, 0);
	return (all.find(([, { often }]) => (left -= often) < 0) ?? all[0]!)[0];
}

/** One origin's share set by hand: the others keep their proportions in what is left. */
export function shared(
	origin: Person["origin"],
	name: Origin,
	to: number,
): Person["origin"] {
	const names = Object.keys(origins) as Origin[];
	const total = names.reduce((a, other) => a + (origin[other] ?? 0), 0) || 1;
	const rest = 1 - (origin[name] ?? 0) / total;
	return Object.fromEntries(
		names.map((other) => [
			other,
			other === name
				? to
				: rest > 1e-6
					? (((origin[other] ?? 0) / total) * (1 - to)) / rest
					: (1 - to) / (names.length - 1),
		]),
	);
}

/** The least that has to be asked for so that `settled` gives this very person. */
export function short(person: Person): Asked {
	const same = (a: unknown, b: unknown) =>
		JSON.stringify(a) === JSON.stringify(b);
	const { seed } = person;
	const out: Record<string, unknown> = { seed };
	const own = settled({ seed });
	for (const name of ["bodySeed", "sex", "age", "origin"] as const)
		if (!same(person[name], own[name])) out[name] = person[name];
	const base = settled(out as Asked);
	for (const name of ["variety", "looks", "drawn"] as const)
		if (person[name] !== base[name]) out[name] = person[name];
	for (const name of ["face", "body", "mood"] as const)
		if (!same(person[name], base[name])) out[name] = person[name];
	const parts = ["kinds", "look", "hair", "wear"] as const;
	for (const name of parts) {
		const was = base[name] as unknown as Record<string, unknown>;
		const apart = Object.entries(person[name]).filter(
			([key, value]) => !same(value, was[key]),
		);
		if (apart.length) out[name] = Object.fromEntries(apart);
	}
	// Old clothes bring others with them: whatever they would change is told as well.
	if (!same(settled(out as Asked).origin, person.origin))
		out.origin = person.origin;
	const brought = settled(out as Asked);
	for (const name of parts) {
		const now = brought[name] as unknown as Record<string, unknown>;
		const apart = Object.entries(person[name]).filter(
			([key, value]) => !same(value, now[key]),
		);
		if (apart.length)
			out[name] = { ...(out[name] as object), ...Object.fromEntries(apart) };
	}
	// Build and clothes have a say in the pose, so it comes last.
	if (settled(out as Asked).pose !== person.pose) out.pose = person.pose;
	return out as Asked;
}
