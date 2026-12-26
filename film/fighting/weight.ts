/** Where somebody's weight is, what of them is on the ground, and where the ground would have to push. */
import { Vector3 } from "three";
import { sides } from "../../scripts/play/acting/people";
import type { Posed } from "./body";

export const G = 9.81;
/** A place on the ground: along the stage and across it. */
export type Flat = readonly [x: number, z: number];

/** How much of a person each part of them is, and where between two joints its middle is (after Winter). */
const trunk = [
	[0.142, "hips", "spine_1", 0.3],
	[0.139, "spine_1", "spine_3", 0.4],
	[0.216, "spine_3", "neck", 0.35],
] as const;
const limbs = [
	[0.028, "arm", "elbow", 0.436],
	[0.022, "elbow", "hand", 0.6],
	[0.1, "leg", "knee", 0.433],
	[0.0465, "knee", "foot", 0.433],
	[0.0145, "foot", "toe_base", 0.5],
] as const;
const HEAD = 0.081;

export type Mass = { much: number; at: Vector3 };
/** The parts of somebody; together they are 1. */
export function masses({ bones, root }: Posed): Mass[] {
	const at = (name: string) => bones.at(name).applyMatrix4(root);
	const between = (much: number, a: string, b: string, far: number) => ({
		much,
		at: at(a).lerp(at(b), far),
	});
	return [
		{
			much: HEAD,
			at: bones
				.carried("head", bones.rest("head").add(new Vector3(0, 0.09, 0.02)))
				.applyMatrix4(root),
		},
		...trunk.map(([much, a, b, far]) => between(much, a, b, far)),
		...sides.flatMap(({ side }) =>
			limbs.map(([much, a, b, far]) =>
				between(much, `${side}_${a}`, `${side}_${b}`, far),
			),
		),
	];
}
export function middle(parts: readonly Mass[]) {
	const all = parts.reduce((sum, { much }) => sum + much, 0);
	return parts.reduce(
		(sum, { much, at }) => sum.addScaledVector(at, much / all),
		new Vector3(),
	);
}

/** The backs of those who lie, from the joint; clothes and all. */
const backs = [
	["hips", -0.06, -0.13],
	["spine_1", 0, -0.12],
	["spine_3", 0.1, -0.13],
	["head", 0.1, -0.1],
] as const;
/** So high over the ground a sole still bears, and a back that lies there. */
const SOLE = 0.045;
const BACK = 0.09;
/** What of them is on the ground. */
export function footing({ bones, root }: Posed): {
	feet: Record<"left" | "right", Flat[]>;
	all: Flat[];
} {
	const down = (bone: string, place: Vector3, high: number): Flat[] => {
		const { x, y, z } = bones.carried(bone, place).applyMatrix4(root);
		return y < high ? [[x, z]] : [];
	};
	const foot = (side: "left" | "right") => {
		const [ankle, toes] = [
			bones.rest(`${side}_foot`),
			bones.rest(`${side}_toe_base`),
		];
		const low = toes.y - 0.02;
		return [
			...down(`${side}_foot`, new Vector3(ankle.x, low, ankle.z - 0.05), SOLE),
			...[-0.04, 0.04].flatMap((x) =>
				down(`${side}_foot`, new Vector3(toes.x + x, low, toes.z), SOLE),
			),
			...down(
				`${side}_toe_base`,
				new Vector3(toes.x, low, toes.z + 0.06),
				SOLE,
			),
		];
	};
	const feet = { left: foot("left"), right: foot("right") };
	return {
		feet,
		all: [
			...feet.left,
			...feet.right,
			...backs.flatMap(([bone, y, z]) =>
				[-0.1, 0.1].flatMap((x) =>
					down(bone, bones.rest(bone).add(new Vector3(x, y, z)), BACK),
				),
			),
		],
	};
}

const across = (o: Flat, a: Flat, b: Flat) =>
	(a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** The line round some places. */
function round(places: readonly Flat[]) {
	const sorted = [...places].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const half = (all: readonly Flat[]) => {
		const line: Flat[] = [];
		for (const place of all) {
			while (
				line.length > 1 &&
				across(line.at(-2)!, line.at(-1)!, place) <= 1e-9
			)
				line.pop();
			line.push(place);
		}
		return line.slice(0, -1);
	};
	return places.length < 2
		? sorted
		: [...half(sorted), ...half(sorted.reverse())];
}
/** The nearest place between those on which somebody stands, and how far that is: 0 for whoever is over it. */
export function nearest(to: Flat, places: readonly Flat[]) {
	const line = round(places);
	if (!line.length) throw new RangeError("nothing is on the ground");
	const next = (i: number) => line[(i + 1) % line.length]!;
	if (line.length > 2 && line.every((a, i) => across(a, next(i), to) >= 0))
		return { at: to, far: 0 };
	return line
		.map((a, i) => {
			const b = next(i);
			const [x, z] = [b[0] - a[0], b[1] - a[1]];
			const long = x * x + z * z;
			const t = long ? ((to[0] - a[0]) * x + (to[1] - a[1]) * z) / long : 0;
			const on = Math.min(1, Math.max(0, t));
			const at: Flat = [a[0] + on * x, a[1] + on * z];
			return { at, far: Math.hypot(at[0] - to[0], at[1] - to[1]) };
		})
		.reduce((a, b) => (b.far < a.far ? b : a));
}

/** Smooth ways of all the parts, a so many-th of a second apart, and how each is sped up. */
export function sped(frames: readonly (readonly Mass[])[], rate: number) {
	const wide = [-3, -2, -1, 0, 1, 2, 3].map((d) => ({
		d,
		much: Math.exp(-((d / (0.027 * rate)) ** 2) / 2),
	}));
	const all = wide.reduce((sum, { much }) => sum + much, 0);
	const last = frames.length - 1;
	const smooth = frames.map((parts, i) =>
		parts.map(({ much }, k) => ({
			much,
			at: wide.reduce(
				(sum, { d, much }) =>
					sum.addScaledVector(
						frames[Math.min(last, Math.max(0, i + d))]![k]!.at,
						much / all,
					),
				new Vector3(),
			),
		})),
	);
	return smooth.map((parts, i) =>
		parts.map(({ much, at }, k) => ({
			much,
			at,
			speeds:
				i && i < last
					? smooth[i + 1]![k]!.at.clone()
							.add(smooth[i - 1]![k]!.at)
							.addScaledVector(at, -2)
							.multiplyScalar(rate * rate)
					: new Vector3(),
		})),
	);
}
export type Sped = ReturnType<typeof sped>[number];
/** With how much of their weight the ground has to push, and where. */
export function pushed(parts: Sped) {
	let [all, up, x, z] = [0, 0, 0, 0];
	for (const { much, at, speeds } of parts) {
		const load = much * (speeds.y + G);
		all += much;
		up += load;
		x += load * at.x - much * at.y * speeds.x;
		z += load * at.z - much * at.y * speeds.z;
	}
	return {
		load: up / (all * G),
		turns: [x / (all * G), z / (all * G)] as Flat,
	};
}
