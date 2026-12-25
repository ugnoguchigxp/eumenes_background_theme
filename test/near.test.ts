/** Where people are seen from near, on every stage: whoever is to be seen is in the picture, and nothing of the ground is before them. */
import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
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
	"nobody who only stands by is cut off at the head, and whoever is to be seen stays as near: %s",
	(_, plan, groundAt) => {
		const marks = Object.entries(plan.marks).flatMap(([name, { at }]) =>
			drifting(plan).has(name) ? [] : [at],
		);
		const [high, wide] = [1.45, 16 / 9];
		const how = { groundAt, eyes: () => high };
		let [all, cut] = [0, 0];
		for (const at of marks)
			for (const other of marks) {
				if (Math.hypot(at[0] - other[0], at[1] - other[1]) < 0.5) continue;
				const of: Subject = { heads: [{ who: "one", at }], low: [] };
				const alone = near(of, plan, how);
				const found = near(
					{ ...of, by: [{ who: "other", at: other }] },
					plan,
					how,
				);
				if (!alone || !found) continue;
				const camera = new PerspectiveCamera(found.fov, wide);
				camera.position.set(...found.eye);
				camera.lookAt(...found.to);
				camera.updateMatrixWorld();
				const on = ([x, z]: readonly [number, number], y: number) =>
					new Vector3(x, groundAt(x, z) + y, z).project(camera);
				const face = on(at, high);
				expect(Math.max(Math.abs(face.x), Math.abs(face.y))).toBeLessThan(1);
				const size = ({ eye, to, fov }: typeof found) =>
					Math.hypot(...eye.map((it, i) => it - to[i]!)) *
					Math.tan((fov * Math.PI) / 360);
				expect(size(found)).toBeLessThan(1.51 * size(alone));
				const [head, feet] = [on(other, high + 0.15), on(other, 0)];
				all++;
				if (head.z < 1 && Math.abs(head.x) < 1 && head.y > 1 && feet.y < 1)
					cut++;
			}
		expect(all).toBeGreaterThan(5);
		expect(cut).toBe(0);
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

test("whoever speaks is not looked at through the back of somebody else, if they can be seen from elsewhere", () => {
	const [sink, cooker] = [marks("sink"), marks("cooker")];
	const how = { groundAt: () => 0, eyes: () => 1.55 };
	const of: Subject = { heads: [{ who: "one", at: cooker }], low: [] };
	const alone = near(of, registered.stages.kitchen!, how)!;
	const beside = near(
		{ ...of, by: [{ who: "other", at: sink }] },
		registered.stages.kitchen!,
		how,
	)!;
	const aside = ([x, , z]: readonly number[]) => {
		const [dx, dz] = [cooker[0] - x!, cooker[1] - z!];
		return (
			Math.abs((sink[0] - x!) * dz - (sink[1] - z!) * dx) / Math.hypot(dx, dz)
		);
	};
	expect(aside(alone.eye)).toBeLessThan(0.3);
	expect(aside(beside.eye)).toBeGreaterThan(0.3);
});

test("whoever comes up the bank from the river is seen from before, and whoever goes down to it too", () => {
	const plan = registered.stages["river-bank"]!;
	const { bank, "washing-place": stone } = plan.marks;
	const way = plan.ways.find(
		({ between }) =>
			between.includes("bank") && between.includes("washing-place"),
	)!;
	const up = [stone!.at, way.by![0]!, bank!.at];
	for (const spots of [up, up.toReversed()]) {
		const { eye } = near(
			{ heads: spots.map((at) => ({ who: "one", at })), low: [] },
			plan,
			{ groundAt: grounds["river-bank"], eyes: () => 1.4 },
		)!;
		const [from, to] = [spots[0]!, spots.at(-1)!];
		const [x, z] = [to[0] - from[0], to[1] - from[1]];
		expect(x * (eye[0] - to[0]) + z * (eye[2] - to[1])).toBeGreaterThan(0);
	}
	// Whoever waits for them there is not seen from behind.
	const beside = plan.marks["bank-beside"]!.at;
	const [one, two] = [
		up.map((at) => ({ who: "one", at })),
		{ who: "two", at: beside },
	];
	for (const of of [
		{ heads: one, low: [], by: [two] },
		{ heads: [...one, two], low: [] },
	]) {
		const { eye } = near(of, plan, {
			groundAt: grounds["river-bank"],
			eyes: () => 1.4,
		})!;
		expect(eye[2]).toBeGreaterThan(beside[1]);
	}
});

test("nobody walks past behind somebody who stands by, if they can be seen from elsewhere", () => {
	const shot = (eye: [number, number, number]) => ({
		means: "",
		eye,
		to: [0, 1, 0] as [number, number, number],
		fov: 50,
	});
	const shots = {
		wide: shot([0, 1.6, 9]),
		medium: shot([6, 1.6, 9]),
		above: shot([0, 9, 0.1]),
	};
	const way = [-2, 0, 2].map((x) => ({
		who: "one",
		at: [x, 0] as [number, number],
	}));
	const seen = (by: [number, number][]) =>
		near(
			{ heads: way, low: [], by: by.map((at) => ({ who: "two", at })) },
			{ shots, marks: {} },
			{ groundAt: () => 0, eyes: () => 1.5 },
		)!.eye[0];
	expect(seen([])).toBeLessThan(0.5);
	// (Before them at a quarter of their way, and neither at its ends nor in the middle.)
	expect(seen([[-0.8, 2]])).toBeGreaterThan(1);
});

const marks = (name: string) => registered.stages.kitchen!.marks[name]!.at;

test("a portrait contains both people and the prop, or leaves the shot wide when they cannot fit", () => {
	const aspect = 9 / 16;
	const how = { groundAt: () => 0, eyes: () => 1.5 };
	const stage = {
		marks: {},
		shots: { wide: { eye: [0, 1.6, 5], to: [0, 1.1, 0], fov: 48 } } as const,
	};
	const of: Subject = {
		heads: [
			{ who: "one", at: [-0.5, 0] },
			{ who: "two", at: [0.5, 0] },
		],
		low: [{ at: [0, 0.8], high: 0.6 }],
	};
	const found = near(of, stage, how, aspect)!;
	const camera = new PerspectiveCamera(found.fov, aspect);
	camera.position.set(...found.eye);
	camera.lookAt(...found.to);
	camera.updateMatrixWorld();
	for (const point of [
		[-0.5, 1.8, 0],
		[0.5, 1.8, 0],
		[0, 0.6, 0.8],
	] as const) {
		const { x, y } = new Vector3(...point).project(camera);
		expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1);
	}
	const spread: Subject = {
		...of,
		heads: [
			{ who: "one", at: [-3.4, 0] },
			{ who: "two", at: [3.4, 0] },
		],
	};
	expect(near(spread, stage, how)).toBeDefined();
	expect(near(spread, stage, how, aspect)).toBeUndefined();
});
