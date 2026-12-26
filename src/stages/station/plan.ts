/**
 * A railway station out of values (../../algorithms/station) as three stages: on its platform, in its house by the gates, and on the
 * place before it. What one may ask for makes the station; the marks, the places and the shots are called the same in all of them.
 */
import {
	planned as groundPlanned,
	type Scenery,
	scenery,
} from "../../algorithms/grounds";
import { mended, type WordedValues } from "../../algorithms/values";
import {
	GROUND,
	planned,
	station,
	type StationPlan,
	texts,
} from "../../algorithms/station";
import type { StagePlan } from "../../play";
import { plansByName } from "../plans";
import { frontStage, hallStage } from "./house";
import { type Played, platformStage } from "./platform";
import { heightsOn, LINE } from "./put";

const { crossing, house, laid, long, size, ...others } = station;
/** (A lake has its far shore, and there is always something behind a station.) */
const beyond = {
	...scenery.beyond,
	of: scenery.beyond.of.filter((it) => it !== "none" && it !== "lake"),
} as const;
/** What one goes over the rails by is no house, and people act in one. */
const housed: WordedValues = {
	...others,
	beyond,
	laid,
	long: { ...long, least: 50 },
	crossing: {
		...crossing,
		means:
			"how one gets over the rails: not at all, on boards between them, over a footbridge, or through a passage under them",
		of: crossing.of.filter((it) => it !== "over"),
	},
	house: {
		...house,
		means:
			"what the station's house is of: wood, brick, concrete, panels, or glass",
		of: house.of.filter((it) => it !== "none"),
	},
	size: {
		...size,
		means: "how large it is: a station of a town, or a great one",
		of: ["town", "great"],
	},
};
const kinds = {
	"station-platform": {
		version: 6,
		means:
			"The platform of a railway station, in Japan or in the West, old or of today, seen from over the rails; no train is there or comes",
		values: {
			...station,
			long: { ...long, least: 50 },
			benches: { ...others.benches, least: 1 },
			beyond,
		} as WordedValues,
		made: platformStage,
	},
	"station-hall": {
		version: 1,
		means:
			"In the house of a railway station, in Japan or in the West, old or of today: the gates to the platforms, the window where tickets are sold, and benches to wait on",
		values: housed,
		made: hallStage,
	},
	"station-front": {
		version: 1,
		means:
			"The place before the house of a railway station, in Japan or in the West, old or of today, with the steps up to its door",
		values: housed,
		made: frontStage,
	},
} as const;
export type StationStage = keyof typeof kinds;
export const stationStages = Object.keys(kinds) as StationStage[];

/** The rails go on as far as one sees, but where they end here. */
const asFar = (tracks: StationPlan["tracks"]) =>
	tracks.map((it) => ({
		...it,
		x: [it.stops ? it.x[0] : -LINE, LINE] as const,
	}));
/** What is drawn by lot is drawn from this. */
const SEED = 7;
/** Those that have been asked for: a page asks for the same one again and again. */
const known = new Map<string, Played>();
const KEPT = 24;
export function playedAt(
	name: StationStage,
	given: Readonly<Record<string, unknown>> = {},
): Played {
	// (What lies behind it makes no other station, nor what its signs say.)
	const { beyond: _, ...all } = mended(kinds[name].values, given);
	const said = Object.entries(all).filter(([value]) => value in blank);
	const asked = { ...all, ...blank };
	const key = JSON.stringify([name, asked]);
	const made = known.get(key) ?? madeAt(name, asked, key);
	if (!said.length) return made;
	const { plan } = made;
	return {
		...made,
		plan: { ...plan, asked: { ...plan.asked, ...Object.fromEntries(said) } },
	};
}
const blank = Object.fromEntries(texts.map((it) => [it, ""]));
function madeAt(
	name: StationStage,
	asked: Readonly<Record<string, unknown>>,
	key: string,
): Played {
	const { plan, ...own } = kinds[name].made(asked, SEED);
	const made: Played = {
		...own,
		plan: {
			...plan,
			tracks: asFar(plan.tracks),
		},
	};
	if (known.size >= KEPT) known.delete(known.keys().next().value!);
	known.set(key, made);
	return made;
}

/** For whoever writes, what is otherwise than one expects of its name. */
const told = (asked: Readonly<Record<string, unknown>>) =>
	Object.entries(asked)
		.map(([name, value]) => `${name} ${value}`)
		.join(", ");
/** What of that is not as it was asked for, and how it is. */
function otherwise(
	asked: Readonly<Record<string, unknown>>,
	{ plan, instead }: Played,
): StagePlan["instead"] {
	const all: Record<string, number | string> = { ...instead };
	for (const { what, there } of plan.told)
		if (there !== undefined && !(what in all)) all[what] = there;
	const other = Object.entries(all).filter(
		([name, it]) => name in asked && asked[name] !== it,
	);
	return other.length ? Object.fromEntries(other) : undefined;
}
/** What may be asked for, each with what it is here if it is not: that goes by the land and the time. */
const usually = (
	name: StationStage,
	asked: StationPlan["asked"],
): WordedValues =>
	Object.fromEntries(
		Object.entries(kinds[name].values).map(([value, own]) => [
			value,
			value in asked
				? ({
						...own,
						usual: asked[value as keyof typeof asked],
					} as WordedValues[string])
				: own,
		]),
	);
const staged = (
	name: StationStage,
	asked: Readonly<Record<string, unknown>> = {},
): StagePlan => {
	const played = playedAt(name, asked);
	const own = told(asked);
	const instead = otherwise(asked, played);
	return {
		version: kinds[name].version,
		means: `${kinds[name].means}. What is not asked for is as that land had it at that time${own && ` (${own})`}`,
		...played.stage,
		values: usually(name, played.plan.asked),
		...(instead && { instead }),
	};
};
export const stations = plansByName(stationStages, (name) => ({
	...staged(name),
	as: (given) => staged(name, mended(kinds[name].values, given)),
}));

/** How high one stands on the stage that is made so, from the ground up. */
export const groundOf = ({ plan, put }: Played) => {
	const high = heightsOn(plan, put);
	return (x: number, z: number) => high([x, z]) - GROUND;
};
const grounds = new WeakMap<object, ReturnType<typeof groundOf>>();
const usualGround: Partial<Record<StationStage, ReturnType<typeof groundOf>>> =
	{};
export function groundAt(
	name: StationStage,
	x: number,
	z: number,
	values?: Readonly<Record<string, unknown>>,
) {
	// (Asked for at every step that somebody takes.)
	if (!values) return (usualGround[name] ??= groundOf(playedAt(name)))(x, z);
	let own = grounds.get(values);
	if (!own) {
		own = groundOf(playedAt(name, values));
		grounds.set(values, own);
	}
	return own(x, z);
}

/** The station alone, as it is asked for and where it is by itself, with nobody on it: to look at it. */
export const STATION = "station";
export function stationAlone(
	given: Readonly<Record<string, unknown>> = {},
): Played {
	const plan = planned(given, SEED);
	return {
		...playedAt("station-platform"),
		plan: { ...plan, tracks: asFar(plan.tracks) },
		put: { x: 0, z: 0, turn: 0 },
	};
}

/** The land behind it: grass and trees, and what one sees far off. */
export const behindIt = ({
	beyond: far = beyond.usual,
}: Readonly<Record<string, unknown>> = {}) =>
	groundPlanned(
		"square",
		{
			town: "none",
			beyond: far as Scenery["beyond"],
			trees: "none",
			lamps: "none",
			benches: 0,
			bins: 0,
			planters: 0,
			floor: "gravel",
		},
		SEED,
	);
