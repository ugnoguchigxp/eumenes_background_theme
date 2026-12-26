/** The parts of a person that the page changes, throws again, puts back or holds one by one. Needs no screen. */
import { type Asked, dice, type Look, type Person, settled } from "./asked";
import type { Feature } from "./choices";
import { faceDials } from "./dials";
import type { View } from "./scene";

export interface Part {
	name: string;
	label: string;
	/** Where the camera goes when it is worked on. */
	view: View;
	angle?: number;
	/** Rests on the face that the number gives: held, it holds that face too. */
	face?: true;
	whole?: (keyof Person)[];
	kinds?: Feature[];
	/** Groups of `faceDials`. */
	dials?: string[];
	look?: (keyof Look)[];
}
export const parts: Part[] = [
	{
		name: "whole",
		label: "全体",
		view: "body",
		whole: ["sex", "age", "origin", "variety", "looks", "drawn"],
		look: ["skin", "warmth", "freckles", "blush", "relief", "tattoo"],
	},
	{
		name: "contour",
		label: "輪郭と耳",
		view: "face",
		angle: 0.35,
		face: true,
		kinds: ["contour", "ears"],
		dials: ["輪郭", "あご", "頭", "耳"],
	},
	{
		name: "eyes",
		label: "目",
		view: "eyes",
		angle: 0.12,
		face: true,
		kinds: ["eyes"],
		dials: ["目"],
		look: [
			"iris",
			"irisSize",
			"lash",
			"fold",
			"liner",
			"shadow",
			"lowerLid",
			"lidBalance",
		],
	},
	{
		name: "mouth",
		label: "鼻と口",
		view: "mouth",
		angle: 0.5,
		face: true,
		kinds: ["nose", "mouth"],
		dials: ["鼻", "口"],
		look: ["lipColour", "smileWidth", "cornerBalance"],
	},
	{
		name: "brows",
		label: "眉とひげ",
		view: "face",
		angle: 0.15,
		dials: ["眉の骨"],
		look: [
			"brow",
			"browUp",
			"browThick",
			"browTilt",
			"browArch",
			"browBalance",
			"browApart",
			"browDark",
			"browGrey",
			"beard",
			"beardDark",
		],
	},
	{
		name: "hair",
		label: "髪",
		view: "hair",
		angle: 0.45,
		whole: ["hair"],
		look: ["hair", "scalp"],
	},
	{ name: "body", label: "体", view: "body", whole: ["body", "bodySeed"] },
	{ name: "wear", label: "服と小物", view: "body", whole: ["wear", "costume"] },
	{ name: "mood", label: "表情と姿勢", view: "face", whole: ["mood", "pose"] },
];

const dialsOf = (part: Part) =>
	(part.dials ?? []).flatMap((title) => faceDials[title]!);

/** What `part` is of one person, put on another. */
export function carry(part: Part, from: Person, to: Person): Person {
	const out = structuredClone(to) as unknown as Record<string, unknown>;
	for (const name of part.whole ?? [])
		if (from[name] === undefined) delete out[name];
		else out[name] = structuredClone(from[name]);
	const all = out as unknown as Person;
	for (const name of part.kinds ?? []) all.kinds[name] = from.kinds[name];
	for (const { name } of dialsOf(part)) {
		const much = from.face[name as keyof Person["face"]];
		if (much === undefined) delete all.face[name as keyof Person["face"]];
		else all.face[name as keyof Person["face"]] = much;
	}
	const look = all.look as unknown as Record<string, unknown>;
	for (const name of part.look ?? []) look[name] = from.look[name];
	return all;
}
/** Somebody else who has the sex, years and origins of this person, and the same costume. */
const kin = ({ sex, age, origin, costume }: Person): Asked => ({
	sex,
	age,
	origin,
	...(costume && { costume }),
});

/** The part as the person's own number gives it. */
export const reset = (part: Part, person: Person) =>
	carry(
		part,
		settled({
			seed: person.seed,
			...(part.name === "whole" ? {} : kin(person)),
		}),
		person,
	);
/** The part as another number gives it, and of the face some dials turned a little besides. */
export function thrown(part: Part, person: Person, seed: number) {
	const other = settled({
		seed,
		...(part.name === "whole" ? {} : kin(person)),
	});
	if (part.name === "body") other.bodySeed = seed;
	const d = dice(seed);
	const dials = dialsOf(part);
	for (let i = 0; i < Math.min(4, dials.length); i++) {
		const { name, low, high } = d.of(dials);
		other.face[name as keyof Person["face"]] = Math.min(
			high,
			Math.max(low, d.bell() * 0.45),
		);
	}
	return carry(part, other, person);
}
/** Somebody else, but for the parts that are held. */
export function another(person: Person, held: Set<string>, seed: number) {
	const kept = parts.filter(({ name }) => held.has(name));
	const face = kept.some((part) => part.face);
	let out = settled({
		...((face || held.has("whole")) && kin(person)),
		// Whoever is to have other clothes is not to have them out of the same costume.
		costume: held.has("wear") ? person.costume : undefined,
		seed,
	});
	if (face) out = { ...out, bodySeed: seed, seed: person.seed };
	for (const part of kept) {
		out = carry(part, person, out);
		if (part.name === "body") out.bodySeed = person.bodySeed ?? person.seed;
	}
	return out;
}
