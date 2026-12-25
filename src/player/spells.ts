/**
 * Spells on a stage: where each gathers and where it lands follows from how all stand then, once for all of it; how it is
 * at a second, from that second alone.
 */
import { MathUtils, type Vector3 } from "three";
import type { Shine } from "../parts/shine";
import type { PersonNow, Time, Timetable } from "../play";
import { DOWN } from "../play/casting";
import { known } from "../play/registered";
import type { MakeSpell, Place, SpellDrawn, StageDrawn } from "./drawn";

type Cast = Timetable["casts"][number];

/**
 * Of the height of somebody's eyes: how high over the ground and how far before them a spell gathers that they cast at
 * something, and one that they have on their palm, below their face. Their hand is right behind it, or under it.
 */
const GATHERS = {
	thrown: { up: 0.85, ahead: 0.38 },
	held: { up: 0.76, ahead: 0.24 },
};
export const gathersAt = (cast: Pick<Cast, "on">, eyes: number) => {
	const { up, ahead } = GATHERS[cast.on === undefined ? "held" : "thrown"];
	return { up: up * eyes, ahead: ahead * eyes };
};
/** Of the height of their eyes: where it strikes somebody. */
const BREAST = 0.76;
/** Metres over the ground at the least where it lands, and to the side from which it comes down by itself. */
const LOW = 0.1;
const ASIDE = [0.7, 0.35] as const;

/** The light of the sky, as a screen shows it, for what of a spell gives none itself. */
const skies: Readonly<Record<Time, Place>> = {
	morning: [0.7, 0.72, 0.75],
	day: [0.72, 0.76, 0.8],
	evening: [0.6, 0.52, 0.48],
	night: [0.34, 0.38, 0.47],
};

type Makers = Readonly<Record<string, MakeSpell>> | undefined;
/** The same for all that the graphics card draws with the same programs. */
export const spellKey = ({ how, values }: Pick<Cast, "how" | "values">) =>
	JSON.stringify([how, values]);
/** One that is never seen. */
export const sample = ({ how, values }: Cast, makers: Makers = {}) =>
	known(
		makers,
		how,
		"maker of a spell",
	)({
		...values,
		from: [0, 1, 0],
		to: [1, 1, 0],
		ground: () => 0,
		sky: skies.day,
		seed: 0,
	});

/** Has a spell made for where all are as it leaves the hand and as it lands. */
export function castOn(
	cast: Cast,
	makers: Makers = {},
	{
		time,
		groundAt,
		eyes,
		caster,
		seen,
		made,
	}: {
		time: Time;
		groundAt: StageDrawn["groundAt"];
		/** How high somebody's are; nothing, of a thing. */
		eyes(name: string): number | undefined;
		/** Whoever casts it, as they stand then. */
		caster?: PersonNow;
		/** Where the eyes of somebody are when it lands, the middle of a thing, or a mark. */
		seen(name: string): Vector3;
		/** The middle of what it makes of whoever it lands on, as that has come to be there. */
		made(name: string): Vector3;
	},
): SpellDrawn {
	const { who, on, far, seed, values, into } = cast;
	const lands = (name: string): Place => {
		const { x, y, z } = seen(name);
		const ground = groundAt(x, z);
		// (Of somebody it strikes the breast, but the head if it comes down on them.)
		const much = caster && eyes(name) ? BREAST : 1;
		return [x, Math.max(ground + LOW, MathUtils.lerp(ground, y, much)), z];
	};
	const to = on === undefined ? undefined : lands(on);
	const from = ((): Place => {
		if (!caster) {
			const [x, y, z] = to!;
			return [x + ASIDE[0], y + DOWN, z + ASIDE[1]];
		}
		const { up, ahead } = gathersAt(cast, eyes(who!)!);
		const {
			at: [x, z],
			yaw,
		} = caster;
		return [
			x + ahead * Math.sin(yaw),
			groundAt(x, z) + up,
			z + ahead * Math.cos(yaw),
		];
	})();
	return known(
		makers,
		cast.how,
		"maker of a spell",
	)({
		...values,
		from,
		...(to && { to, far }),
		...(into && { into: made(into.what).toArray() }),
		ground: groundAt,
		sky: skies[time],
		seed,
	});
}

/** The light that spells give at a second, the strongest first. */
export const shining = (
	spells: ReadonlyMap<Cast, SpellDrawn>,
	second: number,
): Shine[] =>
	[...spells]
		.filter(([{ from, to }]) => from < second && second < to)
		.map(([{ from }, drawn]) => drawn.light(second - from))
		.toSorted((a, b) => strong(b) - strong(a));
const strong = ({ colour, dark }: Shine) => Math.max(...colour, dark);
