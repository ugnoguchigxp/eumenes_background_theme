/** Cloth over the shoulders: a cloak, a short cape and a shawl. */
import { Vector3 } from "three";
import { swatch } from "./extras-art";
import { builder, lerp, mixed, smooth } from "./extras-mesh";
import { away, type Drape, draped, type Over } from "./over-body";
import type { Art, Piece } from "./piece";
import type { Choice } from "./wear-kind";
import { lightness } from "./wear-paint";

export const shoulders: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "cloak", label: "マント" },
	{ name: "cape", label: "短いケープ" },
	{ name: "shawl", label: "ショール" },
];

const SIZE = 512;
/** Folds that fall from the shoulders, a border and, on a shawl, a fringe. */
function capeArt(colour: string, trim: string, kind: string): Art {
	return {
		key: `cape ${kind} ${colour} ${trim}`,
		width: SIZE,
		height: SIZE,
		draw(on) {
			const dark = mixed(
				colour,
				"#1c1210",
				lightness(colour) > 0.5 ? 0.36 : 0.5,
			);
			on.fillStyle = colour;
			on.fillRect(0, 0, SIZE, SIZE);
			const shawl = kind === "shawl";
			on.fillStyle = trim;
			if (shawl) {
				for (const [from, deep] of [
					[0.8, 0.022],
					[0.838, 0.008],
				] as const)
					on.fillRect(0, from * SIZE, SIZE, deep * SIZE);
			} else {
				on.fillRect(0, 0.955 * SIZE, SIZE, 0.02 * SIZE);
				for (const x of [0.012, 0.976])
					on.fillRect(x * SIZE, 0, 0.012 * SIZE, SIZE);
			}
			on.strokeStyle = dark;
			on.fillStyle = dark;
			on.lineCap = "round";
			// Each fold is a line that begins thin, swells and ends in a point.
			const folds = shawl ? 11 : 15;
			for (let k = 0; k < folds; k++) {
				const x = ((k + 0.5) / folds) * SIZE;
				const from = (0.16 + 0.1 * ((k * 7) % 4)) * SIZE;
				const to =
					(shawl ? 0.62 + 0.05 * (k % 3) : 0.8 + 0.05 * (k % 4)) * SIZE;
				const lean = ((k * 5) % 7) - 3;
				on.beginPath();
				on.moveTo(x, from);
				on.quadraticCurveTo(x + lean + 2.6, lerp(from, to, 0.6), x + lean, to);
				on.quadraticCurveTo(x + lean - 1.4, lerp(from, to, 0.6), x, from);
				on.fill();
			}
			on.lineWidth = 1.6;
			if (shawl)
				for (let x = 3; x < SIZE; x += 6) {
					on.beginPath();
					on.moveTo(x, 0.905 * SIZE);
					on.lineTo(x + (x % 4) - 1, SIZE);
					on.stroke();
				}
		},
	};
}

/** The cut of each, on this person: heights go with their joints. */
function cuts(over: Over, kind: string): Drape {
	const { joint, middle } = over;
	const [hips, knee, foot] = ["hips", "left_knee", "left_foot"].map(
		(name) => joint(name).y,
	) as [number, number, number];
	const elbow = joint("left_elbow").y;
	if (kind === "shawl")
		return {
			edge: (down) => lerp(24, 15, smooth(0, 1.2, down)),
			// Its ends hang before, it covers the upper arms, and comes to a point behind.
			low: (round) => {
				const aside = Math.abs(180 - round);
				const front = smooth(118, 150, aside);
				const behind = smooth(70, 0, aside);
				return lerp(elbow + 0.05, hips + 0.09, Math.max(front, behind));
			},
			off: 0.012,
			flare: 0.05,
			folds: [0.006, 6],
			arms: 1,
			outside: true,
			columns: 46,
			rows: 9,
		};
	const long = kind === "cloak";
	const low = long ? lerp(foot, knee, 0.45) : hips - 0.09;
	return {
		// Thrown back: from the clasp over the front of the shoulder, and down behind the arm.
		edge: (down) =>
			down < 1
				? lerp(20, 82, smooth(0, 1, down) * down ** 0.5)
				: lerp(82, 127, smooth(1, 1.75, down)) -
					(long ? 16 * smooth(2.2, 3.2, down) : 0),
		low: () => Math.min(low, middle - 0.2),
		off: 0.018,
		flare: long ? 0.17 : 0.1,
		folds: long ? [0.016, 7] : [0.009, 6],
		arms: 1,
		outside: false,
		columns: 38,
		rows: long ? 12 : 9,
	};
}

/** What lies over the shoulders of who is dressed so. */
export function cape(
	over: Over,
	kind: string,
	colour: string,
	trim: string,
): Piece[] {
	if (kind === "none" || !shoulders.some(({ name }) => name === kind))
		return [];
	const { bind } = over;
	const mesh = builder();
	const how = cuts(over, kind);
	const places = draped(over, how);
	const middle = new Vector3(0, over.middle, over.depth);
	// Its upper edge is rolled, so that it has a thickness round the neck.
	const rolled = places[0]!.map((p) => {
		const out = p.clone().sub(middle).setY(0).normalize();
		return [
			p
				.clone()
				.addScaledVector(out, -0.013)
				.add(new Vector3(0, 0.002, 0)),
			p
				.clone()
				.addScaledVector(out, -0.004)
				.add(new Vector3(0, 0.014, 0)),
		] as const;
	});
	const rows = [
		rolled.map(([inner]) => inner),
		rolled.map(([, top]) => top),
		...places,
	];
	const count = rows.length - 1;
	mesh.loft(rows, {
		uv: (i, k) => [k / how.columns, i / count],
		bind: (p) => {
			// Behind the arms it stays with the back when they reach forward, and is not drawn into it.
			const behind =
				(Math.atan2(Math.abs(p.x), p.z - over.depth) * 180) / Math.PI;
			return bind(p, lerp(how.arms, 0.2, smooth(112, 146, behind)));
		},
		line: 1,
	});
	return [over.piece(mesh, "cape", capeArt(colour, trim, kind), true)];
}
/** What holds a cloak together under the throat: a cord between two buttons. */
export function clasp(over: Over, kind: string, metal: string): Piece[] {
	if (kind !== "cloak" && kind !== "cape") return [];
	const { bind, whole, middle } = over;
	const mesh = builder();
	const { art, at } = swatch([metal]);
	const rise = 45;
	const on = (round: number, off: number) => {
		const r = whole.over(rise, round) + off;
		const a = (rise * Math.PI) / 180;
		return away(over, round, r * Math.cos(a), middle + r * Math.sin(a));
	};
	const skin = {
		uv: () => at(0),
		bind: (p: Vector3) => bind(p, 0.05),
		line: 0.6,
	};
	const path = [-30, -20, -10, 0, 10, 20, 30].map((round) => on(round, 0.017));
	mesh.tube(path, 0.0032, 5, skin);
	for (const round of [-30, 30]) {
		const p = on(round, 0.024);
		const way = p
			.clone()
			.sub(new Vector3(0, middle, over.depth))
			.normalize();
		const side = new Vector3(0, 1, 0).cross(way).normalize();
		mesh.ball(
			p,
			[
				side.multiplyScalar(0.015),
				way.clone().cross(side).normalize().multiplyScalar(0.015),
				way.multiplyScalar(0.006),
			],
			6,
			10,
			skin,
		);
	}
	return [over.piece(mesh, "clasp", art)];
}
