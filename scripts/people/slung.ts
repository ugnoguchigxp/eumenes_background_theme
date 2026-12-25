/** What hangs from the shoulders by a strap: a bag at the hip, a rucksack, a sash. */
import { Vector3 } from "three";
import {
	type Builder,
	builder,
	lerp,
	mixed,
	type Point,
	type Skin,
	smooth,
} from "./extras-mesh";
import { away, type Over } from "./over-body";
import type { Art, Piece } from "./piece";
import { knot, strap, tight } from "./straps";
import type { Choice } from "./wear-kind";
import { lightness } from "./wear-paint";

export const slungs: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "shoulderBag", label: "肩掛けかばん" },
	{ name: "rucksack", label: "背負いかばん" },
	{ name: "sash", label: "斜めの帯" },
];

const SIZE = 256;
/** Above, the body of a bag beside its flap; along the foot the strap and its buckles. */
const FOOT = 0.8;
function bagArt(colour: string, metal: string, kind: string): Art {
	return {
		key: `bag ${kind} ${colour} ${metal}`,
		width: SIZE * 2,
		height: SIZE * 2,
		draw(on) {
			on.scale(2, 2);
			const pale = lightness(colour) > 0.3;
			const dark = mixed(colour, "#1c1210", pale ? 0.42 : 0.55);
			const strap = mixed(colour, "#1c1210", pale ? 0.24 : 0.34);
			on.fillStyle = colour;
			on.fillRect(0, 0, SIZE, SIZE);
			const sewn = (x: number, y: number, wide: number, high: number) => {
				on.strokeStyle = dark;
				on.lineWidth = 1.2;
				on.setLineDash([4, 2.4]);
				on.strokeRect(x, y, wide, high);
				on.setLineDash([]);
			};
			const half = SIZE / 2;
			const high = SIZE * FOOT;
			sewn(half * 0.09, high * 0.08, half * 0.82, high * 0.84);
			on.fillStyle = mixed(colour, "#1c1210", 0.09);
			on.fillRect(half, 0, half, high);
			sewn(half * 1.06, -8, half * 0.88, high * 0.96 + 8);
			on.fillStyle = strap;
			on.fillRect(0, high, SIZE * 0.6, SIZE - high);
			on.fillStyle = metal;
			on.fillRect(SIZE * 0.6, high, SIZE * 0.4, SIZE - high);
		},
	};
}
const STRAP: Point = [0.3, 0.9];
const METAL: Point = [0.7, 0.9];

function sashArt(colour: string): Art {
	return {
		key: `sash ${colour}`,
		width: 64,
		height: 256,
		draw(on) {
			on.fillStyle = colour;
			on.fillRect(0, 0, 64, 256);
			on.fillStyle = mixed(
				colour,
				"#1c1210",
				lightness(colour) > 0.4 ? 0.22 : 0.36,
			);
			for (const [x, wide] of [
				[13, 2],
				[30, 3],
				[48, 2],
			] as const)
				on.fillRect(x, 0, wide, 256);
		},
	};
}

/** Where it stands, and three directions square to each other: across, up and outward. */
interface Frame {
	at: Vector3;
	x: Vector3;
	y: Vector3;
	z: Vector3;
}
const placed = ({ at, x, y, z }: Frame, a: number, b: number, c: number) =>
	at.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c);

/** A bag: a soft box, narrower above by `taper`, whose back lies on z = 0. */
function box(
	mesh: Builder,
	frame: Frame,
	[wide, high, deep]: [number, number, number],
	how: Pick<Skin, "bind" | "line"> & {
		round?: number;
		taper?: number;
		uv?: Point;
	},
) {
	const { round = 0.03, taper = 0 } = how;
	const outline = (inset: number) => {
		const [w, h] = [wide / 2 - inset, high / 2 - inset];
		const r = Math.max(0.004, round - inset * 0.5);
		const out: Point[] = [];
		for (const [sx, sy, from] of [
			[1, 1, 0],
			[-1, 1, 90],
			[-1, -1, 180],
			[1, -1, 270],
		] as const)
			for (const turn of [0, 45, 90]) {
				const a = ((from + turn) * Math.PI) / 180;
				const y = sy * (h - r) + Math.sin(a) * r;
				const own = 1 - taper * (0.5 + y / high);
				out.push([(sx * (w - r) + Math.cos(a) * r) * own, y]);
			}
		return out;
	};
	const depths: Point[] = [
		[wide * 0.46, 0],
		[0.012, 0],
		[0, 0.012],
		[0, deep - 0.02],
		[0.013, deep - 0.005],
		[wide * 0.3, deep],
		[wide * 0.46, deep + 0.002],
	];
	const all = depths.map(([inset, z]) =>
		outline(Math.min(inset, high * 0.46)).map(([x, y]) => [x, y, z] as const),
	);
	mesh.loft(
		all.map((row) => row.map(([x, y, z]) => placed(frame, x, y, z))),
		{
			closed: true,
			uv: (i, k) => {
				if (how.uv) return how.uv;
				const [x, y] = all[i]![k]!;
				return [0.25 + (x / wide) * 0.49, (0.5 - y / high) * FOOT];
			},
			bind: how.bind,
			line: how.line ?? 1,
		},
	);
}

/** The flap over a bag: from its back over the top, and so far down its front. */
function flap(
	mesh: Builder,
	frame: Frame,
	[wide, high, deep]: [number, number, number],
	low: number,
	how: Pick<Skin, "bind"> & { taper?: number },
) {
	const [top, off] = [high / 2, 0.005];
	const path: Point[] = [
		[top - 0.03, 0.002],
		[top + off * 0.7, 0.008],
		[top + off, deep * 0.5],
		[top - 0.002, deep - 0.002],
		[top - 0.02, deep + off + 0.003],
		[top - low * 0.45, deep + off + 0.006],
		[top - low * 0.8, deep + off + 0.006],
		[top - low * 0.95, deep + off + 0.004],
		[top - low, deep + off],
	];
	const across = 8;
	mesh.loft(
		path.map(([y, z], i) => {
			const own = 1 - (how.taper ?? 0) * (0.5 + y / high);
			// Its lower corners are round, and its sides are bent down a little.
			const last = i === path.length - 1 ? 0.88 : 1;
			return Array.from({ length: across + 1 }, (_, k) => {
				const t = (k / across) * 2 - 1;
				const edge = Math.abs(t) > 0.99 ? 0.012 : 0;
				return placed(
					frame,
					t * (wide / 2 + 0.004) * own * last,
					i < 3 ? y - edge * 0.6 : y,
					i < 3 ? z : z - edge,
				);
			});
		}),
		{
			uv: (i, k) => [
				0.51 + (0.48 * k) / across,
				(i / (path.length - 1)) * FOOT * 0.99,
			],
			bind: how.bind,
			toward: frame.z.clone().add(frame.y),
		},
	);
}

/** From one shoulder to the other hip: where a strap or a sash goes. */
function slanting(over: Over) {
	const { neck, shoulder, joint } = over;
	return tight(
		over,
		new Vector3(-lerp(neck.x, shoulder.x, 0.52), shoulder.y + 0.02, 0),
		new Vector3(joint("left_leg").x + 0.085, joint("hips").y + 0.02, 0),
	);
}

function shoulderBag(over: Over, mesh: Builder) {
	const { joint, depth, points } = over;
	const hips = joint("hips");
	const size: [number, number, number] = [0.27, 0.215, 0.06];
	const bind = over.rigid([["hips", 1]]);
	const lies = slanting(over)(0, 0.004);
	const turns = Array.from({ length: 40 }, (_, i) => lies(i * 9));
	strap(
		mesh,
		turns.map(({ at }) => at),
		turns.map(({ out }) => out),
		0.034,
		{ loop: true, uv: () => STRAP, bind: (p) => over.bind(p, 0.2) },
	);
	// Behind the hip, where the arm swings past it.
	const round = (146 * Math.PI) / 180;
	const z = new Vector3(Math.sin(round), 0, Math.cos(round));
	const x = new Vector3(Math.cos(round), 0, -Math.sin(round));
	const middle = hips.y - 0.08;
	let far = 0;
	for (let i = 0; i < points.length; i += 3) {
		const [px, py, pz] = [points[i]!, points[i + 1]!, points[i + 2]! - depth];
		if (Math.abs(py - middle) > size[1] * 0.42) continue;
		if (Math.abs(px * x.x + pz * x.z) > size[0] * 0.34) continue;
		far = Math.max(far, px * z.x + pz * z.z);
	}
	const frame: Frame = {
		at: new Vector3(0, middle, depth).addScaledVector(z, far + 0.004),
		x,
		y: new Vector3(0, 1, 0),
		z,
	};
	box(mesh, frame, size, { bind, taper: 0.05 });
	flap(mesh, frame, size, size[1] * 0.66, { bind, taper: 0.05 });
	const low = size[1] * (0.5 - 0.6);
	for (const g of [1, -1])
		box(
			mesh,
			{ ...frame, at: placed(frame, g * 0.075, low, size[2] + 0.009) },
			[0.026, 0.034, 0.007],
			{ bind, round: 0.005, line: 0.5, uv: METAL },
		);
}

function rucksack(over: Over, mesh: Builder) {
	const { joint, points, middle, shoulder, trunk } = over;
	const hips = joint("hips");
	const [top, low] = [shoulder.y - 0.005, lerp(hips.y, shoulder.y, 0.2)];
	const size: [number, number, number] = [0.3, top - low, 0.125];
	const bind = over.rigid([
		["spine_3", 0.6],
		["spine_2", 0.4],
	]);
	/** How far back the body goes at the upper and the lower end. */
	const behind = (from: number, to: number) => {
		let far = 0;
		for (let i = 0; i < points.length; i += 3)
			if (
				points[i + 1]! > from &&
				points[i + 1]! < to &&
				Math.abs(points[i]!) < 0.11
			)
				far = Math.min(far, points[i + 2]!);
		return far;
	};
	const [zTop, zLow] = [
		behind(lerp(low, top, 0.6), top),
		behind(low, lerp(low, top, 0.4)),
	];
	// It leans as the back does.
	const y = new Vector3(0, size[1], (zTop - zLow) * 0.7).normalize();
	const z = new Vector3(0, y.z, -y.y);
	const frame: Frame = {
		at: new Vector3(
			0,
			(top + low) / 2,
			Math.min((zTop + zLow) / 2, zTop) - 0.004,
		),
		x: new Vector3(-1, 0, 0),
		y,
		z,
	};
	box(mesh, frame, size, { bind, taper: 0.14, round: 0.05 });
	flap(mesh, frame, size, size[1] * 0.34, { bind, taper: 0.14 });
	box(
		mesh,
		{ ...frame, at: placed(frame, 0, -size[1] * 0.2, size[2] - 0.012) },
		[0.215, size[1] * 0.4, 0.05],
		{ bind, round: 0.03, uv: [0.25, 0.3] },
	);
	// One strap in the middle: with two and the pocket below, a face would look out of it.
	box(
		mesh,
		{ ...frame, at: placed(frame, 0, size[1] * 0.17, size[2] + 0.007) },
		[0.034, 0.085, 0.005],
		{ bind, round: 0.004, line: 0.6, uv: STRAP },
	);
	box(
		mesh,
		{ ...frame, at: placed(frame, 0, size[1] * 0.14, size[2] + 0.012) },
		[0.042, 0.026, 0.005],
		{ bind, round: 0.005, line: 0.5, uv: METAL },
	);
	// Each strap goes over the shoulder, down the breast, and under the arm back to the bag.
	const broad = shoulder.x;
	for (const g of [1, -1]) {
		const x = g * lerp(0.05, broad, 0.42);
		const lies = tight(
			over,
			new Vector3(x, shoulder.y, 0),
			new Vector3(x + g * 0.012, middle - 0.2, 0),
			0.36,
		)(0, 0.005);
		const path: Vector3[] = [];
		const outs: Vector3[] = [];
		const front = middle + 0.005;
		// Turns count from below by the front, so it goes from behind over the top.
		for (let turn = 246; turn > 60; turn -= 10) {
			const { at, out } = lies(turn);
			if (turn < 170 && at.y < front) break;
			if (turn > 190 && at.y < top - 0.06) continue;
			path.push(at);
			outs.push(out);
		}
		const last = path.at(-1)!;
		const start = (Math.atan2(last.x * g, last.z - over.depth) * 180) / Math.PI;
		const steps = 9;
		for (let i = 1; i <= steps; i++) {
			const t = i / steps;
			const round = lerp(start, 158, t);
			const height = lerp(last.y, low + 0.05, smooth(0, 1.1, t));
			const at = away(
				over,
				round * g,
				trunk.out(height, round * g) + 0.006,
				height,
			);
			path.push(at);
			outs.push(new Vector3(at.x, 0, at.z - over.depth).normalize());
		}
		for (let pass = 0; pass < 2; pass++)
			for (let i = 1; i < path.length - 1; i++) {
				const mean = path[i - 1]!.clone()
					.add(path[i + 1]!)
					.multiplyScalar(0.5);
				// Pulled straight, but never into what it lies on.
				const inward = mean.clone().sub(path[i]!).dot(outs[i]!);
				path[i]!.lerp(mean, 0.5).addScaledVector(
					outs[i]!,
					Math.max(0, -inward * 0.5),
				);
			}
		strap(mesh, path, outs, 0.036, {
			uv: () => STRAP,
			bind: (p) => over.bind(p, 0.2),
			thick: 0.008,
		});
	}
}

function sash(over: Over, mesh: Builder) {
	const lies = slanting(over);
	const wide = 0.088;
	const steps = 44;
	const strips = [-0.5, -0.25, 0, 0.25, 0.5].map((k) =>
		lies(k * wide, k === 0 ? 0.0105 : 0.009),
	);
	const rows = Array.from({ length: steps + 1 }, (_, i) => {
		const own = strips.map((at) => at((i / steps) * 360));
		const edge = (k: number) =>
			own[k]!.at.clone().addScaledVector(own[k]!.out, -0.01);
		return [edge(0), ...own.map(({ at }) => at), edge(4)];
	});
	mesh.loft(rows, {
		uv: (i, k) => [Math.min(1, Math.max(0, (k - 1) / 4)), (i / steps) * 4],
		bind: (p) => over.bind(p, 0.2),
	});
	const end = lies(0, 0)(0).at;
	const round = (Math.atan2(end.x, end.z - over.depth) * 180) / Math.PI - 14;
	knot(over, mesh, round, end.y + 0.02, 0.021, 0.26);
}

/** What hangs from the shoulders of who carries it. */
export function carried(
	over: Over,
	kind: string,
	colour: string,
	metal: string,
): Piece[] {
	const mesh = builder();
	if (kind === "sash") {
		sash(over, mesh);
		return [over.piece(mesh, "slung", sashArt(colour), true)];
	}
	if (kind === "shoulderBag") shoulderBag(over, mesh);
	else if (kind === "rucksack") rucksack(over, mesh);
	else return [];
	return [over.piece(mesh, "slung", bagArt(colour, metal, kind), true)];
}
