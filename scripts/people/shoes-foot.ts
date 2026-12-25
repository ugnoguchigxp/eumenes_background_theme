/** One person's foot and shin, measured in its own directions: along the foot, outward, up. */
import { Vector3 } from "three";
import { bounds, type Bind, cut, type Point, smooth } from "./extras-mesh";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Rig } from "./rig";

export interface Foot {
	g: 1 | -1;
	/** A place from along the foot (from the ankle), outward and up. */
	world: (s: number, t: number, y: number) => Vector3;
	/** The back of the heel and the tips of the toes, along the foot. */
	heel: number;
	toe: number;
	ball: number;
	/** Against a foot of a quarter of a metre and a bit. */
	scale: number;
	ankle: number;
	knee: number;
	/** The cut square to the foot at a place along it: outward and up. */
	across: (s: number) => Point[];
	/** The cut level with the floor at a height: along and outward. */
	level: (y: number) => Point[];
	bind: (s: number, y: number) => Bind;
	/** Marks the skin under a surface that reaches this high at each place along the foot. */
	hide: (hidden: Uint8Array, below: (s: number) => number) => void;
}

export function footer(model: Model, rig: Rig) {
	const shins = ([1, -1] as const).map((g) => {
		const own = (v: number) =>
			model.at[v * 3]! * g > 0.02 && model.at[v * 3 + 1]! < 0.62;
		const faces: number[] = [];
		const { skin } = model.parts;
		for (let i = 0; i < skin.length; i += 3)
			if (own(skin[i]!) && own(skin[i + 1]!) && own(skin[i + 2]!))
				faces.push(skin[i]!, skin[i + 1]!, skin[i + 2]!);
		const side = g > 0 ? "left" : "right";
		return {
			g,
			faces,
			corners: [...new Set(faces)],
			bones: [`${side}_foot`, `${side}_toe_base`, `${side}_knee`].map((n) =>
				rig.names.indexOf(n),
			) as [number, number, number],
			local: new Float32Array(model.corners * 3),
		};
	});

	return (made: Made): Foot[] =>
		shins.map(({ g, faces, corners, bones: [foot, toe, shin], local }) => {
			const joint = (j: number) => new Vector3().fromArray(made.joints, j * 3);
			const origin = joint(foot);
			const along = joint(toe).sub(origin).setY(0).normalize();
			const out = new Vector3(along.z * g, 0, -along.x * g);
			const low: Point[] = [];
			for (const v of corners) {
				const x = made.at[v * 3]! - origin.x;
				const y = made.at[v * 3 + 1]!;
				const z = made.at[v * 3 + 2]! - origin.z;
				const s = x * along.x + z * along.z;
				local[v * 3] = s;
				local[v * 3 + 1] = x * out.x + z * out.z;
				local[v * 3 + 2] = y;
				if (y < 0.07) low.push([s, y]);
			}
			const box = bounds(low);
			const ankle = origin.y;
			const ball = joint(toe).sub(origin).dot(along);
			return {
				g,
				world: (s, t, y) =>
					new Vector3(
						origin.x + along.x * s + out.x * t,
						y,
						origin.z + along.z * s + out.z * t,
					),
				heel: box.x0,
				toe: box.x1,
				ball,
				scale: (box.x1 - box.x0) / 0.262,
				ankle,
				knee: joint(shin).y,
				across: (s) => cut(local, faces, 0, s),
				level: (y) => cut(local, faces, 2, y).map(([s, t]): Point => [s, t]),
				bind: (s, y) => {
					const up = smooth(ankle - 0.018, ankle + 0.045, y);
					const front = smooth(ball - 0.025, ball + 0.02, s) * (1 - up);
					return [
						[foot, 1 - up - front],
						[toe, front],
						[shin, up],
					];
				},
				hide: (hidden, below) => {
					for (const v of corners)
						if (local[v * 3 + 2]! < below(local[v * 3]!)) hidden[v] = 1;
				},
			};
		});
}
