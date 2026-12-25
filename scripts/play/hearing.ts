/** What is heard of people's feet on the stages that a work is shown on: the same on a page of its own and in the studio. */
import { moodAt, type Work } from "../../src/play";
import type { Feet, Makers, StageDrawn } from "../../src/player";
import { footfallsOf } from "./acting/footfalls";
import type { Model } from "./acting/people";

/** The makers, with whoever makes a stage telling which they have made. `instead` makes another in its place. */
export function watched(
	makers: Makers,
	instead?: (name: string) => StageDrawn,
) {
	const made = new Map<string, StageDrawn>();
	const stages = Object.fromEntries(
		Object.entries(makers.stages).map(([name, make]) => [
			name,
			(...asked: Parameters<typeof make>) => {
				const stage = instead?.(name) ?? make(...asked);
				made.set(name, stage);
				return stage;
			},
		]),
	);
	return {
		makers: { ...makers, stages },
		stage: (name: string) => made.get(name)!,
	};
}

/** Metres of water in which a foot sounds wet. */
const WET = 0.01;
/** How somebody walks takes a while to find out: it is kept for whoever has been asked for. */
export function createFeet(
	model: Model,
	stage: (name: string) => StageDrawn,
): (work: Pick<Work, "cast">) => Feet {
	const footfalls = footfallsOf(model);
	const known = new Map<string, ReturnType<typeof footfalls>>();
	return ({ cast }) => {
		const walks = new Map(
			cast.map(({ id, person }) => {
				const key = JSON.stringify(person);
				const walk = known.get(key) ?? footfalls(person);
				known.set(key, walk);
				return [id, walk] as const;
			}),
		);
		return (table, who, way) => {
			const { groundAt, waterAt } = stage(table.stage);
			const mood = moodAt(table.people.get(who)!, way[0]!.when);
			return walks.get(who)!(way, groundAt, mood).map(
				({ second, at: [x, z] }) => ({
					second,
					wet: waterAt(x, z) > groundAt(x, z) + WET,
				}),
			);
		};
	};
}
