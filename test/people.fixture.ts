import { join } from "node:path";
import { settled } from "../scripts/people/asked";
import type { Asked } from "../scripts/people/asked";
import type { faceDials } from "../scripts/people/dials";
import { readModel } from "../scripts/people/model";
import { type Made, maker } from "../scripts/people/person";

const file = join(import.meta.dir, "../scripts/people/people.bin");
export const model = readModel(await Bun.file(file).bytes());
export const make = maker(model);
export const own = {
	contour: "own",
	eyes: "own",
	nose: "own",
	mouth: "own",
	ears: "own",
};
/** The middling person, with what is asked of them. */
export const middling = (more: Asked = {}) =>
	make(
		settled({
			seed: 4,
			sex: 0,
			age: 25,
			variety: 0,
			looks: 0.5,
			origin: { white: 1 },
			kinds: own,
			body: {},
			mood: {},
			...more,
		}),
	);
/** How far the corner that moved most is from where it was, in millimetres. */
export const stirred = (now: Made, was: Made) => {
	let most = 0;
	for (let i = 0; i < was.at.length; i++)
		most = Math.max(most, Math.abs(now.at[i]! - was.at[i]!));
	return most * 1000;
};
export const all = (sets: typeof faceDials) => Object.values(sets).flat();
