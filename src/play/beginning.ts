/** How a scene is as it begins: where all are and how they stand there, before anything happens in it. */
import { FLAT } from "./falling";
import { facedAt } from "./film";
import { setsOf } from "./gaps";
import { onward } from "./manners";
import type { StagePlan, Spot } from "./registered";
import type { SceneScript, Work } from "./script";
import { sitting } from "./seats";
import { facedBy, insideOf, shutIn, type Standing, whereOf } from "./standing";
import type { Lying, PersonTrack, Stay, Timetable } from "./timetable";
import { facing } from "./ways";

/** Seconds that eyes take to turn, and that a face takes to change. */
export const LOOK = 0.6;
export const FEEL = 0.6;
/** Seconds that a scene is seen for in which nothing happens yet. */
const STILL = 1;

/** Whether whoever stands there and looks at what lies here has those who watch before them. */
function facesUs(at: Spot, spot: Spot, { shots: { wide } }: StagePlan) {
	const [x, , z] = wide.eye;
	const [ahead, aside] = [spot[0] - at[0], spot[1] - at[1]];
	return ahead * (x - spot[0]) + aside * (z - spot[1]) > 0;
}
/** The same for somebody for whom it is the wrong way round, or is not. */
export function seenBy(lies: Lying, wrong: boolean): Lying {
	const { turned: _, ...own } = lies;
	return { ...own, ...(wrong && { turned: true }) };
}
/** How a thing lies as things stand: turned to whoever has put it down, so that it need not turn in their hands. */
export function lying(stage: StagePlan, what: string, now: Standing): Lying {
	const { at: spot, afloat = false, high, closed } = whereOf(what, stage, now);
	const fixture = stage.fixtures?.[what];
	const { at } = stage.marks[facedBy(what, stage, now)]!;
	const turned = now.turned.has(what);
	const flat = now.seenInto.has(what) && facesUs(at, spot, stage);
	const box = insideOf(what, now);
	return {
		at: spot,
		yaw: fixture?.yaw ?? facing(at, spot, 0) + (turned ? Math.PI : 0),
		afloat,
		...(high !== undefined && { high }),
		...(closed && { closed }),
		...(box !== undefined && { in: box }),
		...(turned && { turned }),
		...(flat && { flat }),
		...(now.toppled.has(what) && { over: 1 }),
	};
}
/** That somebody has a thing in their hands. */
export const had = (by: string, what: string, { turned }: Standing) => ({
	by,
	...(turned.has(what) && { turned: true as const }),
});

/** All as a scene begins, in which nothing has happened yet. `last` is the one it goes on from, if it does. */
export function begun(
	scene: SceneScript,
	opening: Standing,
	{ cast, props }: Work,
	stage: StagePlan,
	{ from, last }: { from: number; last: Timetable | undefined },
): Timetable {
	const { id, stage: name, time, weather, seen: made } = scene;
	const { at: marks, holds, wears, down, looks, moods, opened, much } = opening;
	const { keeps } = opening;
	const here = (all: readonly { id: string }[]) =>
		all.map(({ id }) => id).filter((id) => marks.has(id));
	const track = (who: string): PersonTrack => {
		const { at, spot } = stage.marks[marks.get(who)!]!;
		// (What by rule they looked at last is not written anywhere else.)
		const seen = last?.people.get(who)?.looks.at(-1)?.at ?? looks.get(who);
		const mood = moods.get(who);
		const before = last?.people.get(who);
		const felt = before?.moods.at(-1);
		const slept =
			down.get(who) === "asleep"
				? before?.moves.findLast(({ act }) => act === "startle")
				: undefined;
		const manners = before && onward(before, from, made !== undefined);
		const sits = before && sitting(before);
		return {
			...(manners && { manners }),
			...(sits && { sits: [sits] }),
			// (Whoever sleeps does so a step behind their mark.)
			at: slept ? lastAt(before!) : at,
			yaw: before
				? lastYaw(before)
				: made === "as-film"
					? facedAt(who, scene, cast, opening, stage)
					: facing(at, spot, 0),
			// (Whoever lies there has fallen long ago.)
			moves: slept
				? [slept]
				: down.has(who)
					? [
							{
								from: from - FLAT,
								to: from,
								act: "startle",
								how: down.get(who)!,
							},
						]
					: [],
			// (Their eyes are there already.)
			looks:
				seen === undefined ? [] : [{ from: from - LOOK, to: from, at: seen }],
			// (Whoever goes on laughing from the scene before does not begin again.)
			moods:
				mood === undefined
					? []
					: [
							felt?.mood === mood
								? felt
								: { from: from - FEEL, to: from, mood },
						],
		};
	};
	const by = new Map([...holds].map(([who, what]) => [what, who]));
	/** Of what is not in the first of its two states, that it came to be so before. */
	const already = [...much].map(
		([what, much]) => [what, [{ from, to: from, much }]] as const,
	);
	return {
		scene: id,
		stage: name,
		time,
		weather: weather ?? last?.weather ?? "clear",
		from,
		to: from + STILL,
		events: [],
		people: new Map(here(cast).map((who) => [who, track(who)])),
		things: new Map(
			[...here(props), ...Object.keys(stage.fixtures ?? {})].map(
				(what): [string, Stay[]] => {
					const holder = by.get(what);
					if (holder) return [what, [{ from, ...had(holder, what, opening) }]];
					const drawn = last?.things.get(what)?.at(-1);
					// (What somebody sits on stays as far drawn up as they have it.)
					if (
						drawn &&
						"at" in drawn &&
						[...opening.sits.values()].includes(what)
					)
						return [
							what,
							[{ from, ...lying(stage, what, opening), at: drawn.at }],
						];
					const worn = wears.get(what);
					if (worn !== undefined) return [what, [{ from, worn }]];
					const kept = keeps.get(what);
					if (kept !== undefined) return [what, [{ from, shut: true, kept }]];
					if (shutIn(what, opening) !== undefined)
						return [what, [{ from, shut: true }]];
					return [what, [{ from, ...lying(stage, what, opening) }]];
				},
			),
		),
		// (What has run by itself since it was opened goes on as it did.)
		opens: new Map(
			[...opened].map((what) => [
				what,
				last?.opens.get(what) ?? { from, to: from },
			]),
		),
		turns: new Map(already.map(([what, all]) => [what, [...all]])),
		goes: new Map(
			already.flatMap(([what, all]) =>
				setsOf(stage, what) ? [[what, [...all]]] : [],
			),
		),
		lives: new Map(),
		casts: [],
		words: [],
		shots: [{ from, shot: stage.opening }],
		lights: [],
	};
}
/** Where somebody is when all they have been given to do is over. */
function lastAt({ at, moves }: PersonTrack) {
	const walk = moves.findLast((move) => move.act === "walk");
	return walk?.act === "walk" ? walk.steps.at(-1)!.at : at;
}
/** How somebody is turned when all they have been given to do is over. */
export function lastYaw({ yaw, moves }: PersonTrack) {
	const walk = moves.findLast((move) => move.act === "walk");
	return walk?.act === "walk" ? walk.steps.at(-1)!.yaw : yaw;
}
