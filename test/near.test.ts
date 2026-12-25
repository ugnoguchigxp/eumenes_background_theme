/** Where people are seen from near, on every stage: whoever is to be seen is in the picture, and nothing of the ground is before them. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { grounds } from "../scripts/judge/acting";
import { registered } from "../scripts/play/registered";
import type { StagePlan, Subject } from "../src/play";
import { near } from "../src/player/near";

/** Metres from the ground to the eyes: a child, and the smallest and largest that anybody is made. */
const EYES = [0.95, 1.3, 1.45, 1.6, 1.95];
const stages = Object.entries(registered.stages).map(
	([name, plan]) =>
		[name, plan, grounds[name as keyof typeof grounds]] as const,
);
const drifting = (plan: StagePlan) =>
	new Set(Object.values(plan.streams).map(({ from }) => from));

test.each(stages)(
	"whoever stands at a mark is seen from near with their whole head: %s",
	(_, plan, groundAt) => {
		const marks = Object.entries(plan.marks).filter(
			([name]) => !drifting(plan).has(name),
		);
		const pairs = marks.flatMap(([, a], i) =>
			marks
				.slice(i + 1)
				.filter(
					([, b]) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 1.5,
				)
				.map(([, b]) => [a.at, b.at]),
		);
		let seen = 0;
		const each = [...marks.map(([, { at }]) => [at]), ...pairs];
		for (const spots of each)
			for (const high of EYES) {
				const of: Subject = {
					heads: spots.map((at, i) => ({ who: String(i), at })),
					low: [],
				};
				const found = near(of, plan, { groundAt, eyes: () => high });
				if (!found) continue;
				seen++;
				const eye = new Vector3(...found.eye);
				const fore = new Vector3(...found.to).sub(eye).normalize();
				const right = new Vector3()
					.crossVectors(fore, new Vector3(0, 1, 0))
					.normalize();
				const up = new Vector3().crossVectors(right, fore);
				const half = Math.tan((found.fov * Math.PI) / 360);
				for (const [x, z] of spots) {
					const face = new Vector3(x, groundAt(x, z) + high, z);
					for (const dy of [-0.15, 0.25]) {
						const way = face
							.clone()
							.setY(face.y + dy)
							.sub(eye);
						const deep = way.dot(fore) * half;
						expect(deep).toBeGreaterThan(0);
						expect(Math.abs(way.dot(up)) / deep).toBeLessThan(1);
						expect(Math.abs(way.dot(right)) / deep).toBeLessThan(16 / 9);
					}
					for (let t = 0; t < 0.98; t += 0.02) {
						const at = eye.clone().lerp(face, t);
						expect(at.y).toBeGreaterThan(groundAt(at.x, at.z) + 0.05);
					}
				}
			}
		expect(seen).toBeGreaterThan(0.8 * each.length * EYES.length);
	},
);

test.each(stages)(
	"wherever anybody may stand there is level ground behind them to fall on: %s",
	(_, plan, groundAt) => {
		for (const [name, { at, spot }] of Object.entries(plan.marks)) {
			if (drifting(plan).has(name)) continue;
			const way = [at[0] - spot[0], at[1] - spot[1]] as const;
			const long = Math.hypot(...way);
			for (const far of [0.25, 0.4, 0.5]) {
				const [x, z] = way.map((d, i) => at[i]! + (d / long) * far);
				const rises = groundAt(x!, z!) - groundAt(...at);
				expect([name, Math.abs(rises) < 0.3 ? "" : rises]).toEqual([name, ""]);
			}
		}
	},
);
