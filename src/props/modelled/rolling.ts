/** What moves of a wagon as it goes: its wheels turn, and what draws it leaps along. By the metres that it has gone, and has left, alone. */
import { Group, Matrix4 } from "three";
import type { V } from "../../algorithms/vector";

export type Rolls = {
	/** The line along x about which they turn, and metres from it to the ground. */
	wheels: { axle: V; round: number };
	/**
	 * Metres of one leap; how high up its legs begin and how far before the middle; how far these swing, how high it leaps
	 * and how far it nods, in radians.
	 */
	gallop: {
		stride: number;
		hips: {
			fore: readonly [up: number, on: number];
			hind: Rolls["gallop"]["hips"]["fore"];
		};
		swing: number;
		up: number;
		nods: number;
	};
};
/** Metres in which it comes to leap, and to stand again. */
const RISES = 0.4;
/** The parts of a file that move so, and how much of a leap each leg is behind the first. */
const LEGS = { "fore-a": 0, "fore-b": 0.13, "hind-a": 0.5, "hind-b": 0.61 };
type Leg = keyof typeof LEGS;
type Part = Leg | "wheels" | "goats";
const legs = Object.keys(LEGS) as Leg[];
const parts: readonly Part[] = ["wheels", "goats", ...legs];
export const isRolling = (name: string) =>
	(parts as readonly string[]).includes(name);

export type Rolling = {
	object: Group;
	groups: Readonly<Record<Part, Group>>;
	set(gone: number, left?: number): void;
};
/** `middle`: where the middle of the whole is in its file. */
export function rolling(
	{ wheels: { axle, round }, gallop }: Rolls,
	middle: V,
): Rolling {
	const object = new Group();
	const groups = Object.fromEntries(
		parts.map((name) => {
			const group = new Group();
			group.matrixAutoUpdate = false;
			object.add(group);
			return [name, group];
		}),
	) as Record<Part, Group>;
	/** Turned about the line along x through a place. */
	const about = (y: number, z: number, by: number) =>
		new Matrix4()
			.makeTranslation(0, y, z)
			.multiply(new Matrix4().makeRotationX(by))
			.multiply(new Matrix4().makeTranslation(0, -y, -z));
	const { stride, hips, swing, up, nods } = gallop;
	const set = (gone: number, left = Infinity) => {
		const turn = (2 * Math.PI * gone) / stride;
		// (As it stands, it stands on all fours.)
		const much = Math.min(1, gone / RISES, left / RISES);
		const show = (name: Part, matrix: Matrix4) => {
			groups[name].matrix.copy(matrix);
			groups[name].matrixWorldNeedsUpdate = true;
		};
		show(
			"wheels",
			about(axle[1] - middle[1], axle[2] - middle[2], gone / round),
		);
		const [, high, on] = middle;
		const body = about(
			hips.hind[0] - high,
			hips.hind[1] - on,
			much * nods * Math.sin(turn),
		).premultiply(
			new Matrix4().makeTranslation(
				0,
				much * up * (0.5 - 0.5 * Math.cos(turn)),
				0,
			),
		);
		show("goats", body);
		for (const name of legs) {
			const [y, z] = name.startsWith("fore") ? hips.fore : hips.hind;
			const by = -much * swing * Math.sin(turn - 2 * Math.PI * LEGS[name]);
			show(name, body.clone().multiply(about(y - high, z - on, by)));
		}
	};
	set(0);
	return { object, groups, set };
}
