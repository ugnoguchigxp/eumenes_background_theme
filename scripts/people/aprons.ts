/** What is tied round the waist: aprons, and a jacket by its sleeves. */
import { Vector3 } from "three";
import { builder, lerp, mixed, smooth } from "./extras-mesh";
import { away, type Over } from "./over-body";
import type { Art, Piece } from "./piece";
import { knot, lies, onBand, strap, tight } from "./straps";
import type { Choice } from "./wear-kind";
import { lightness } from "./wear-paint";

export const waists: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "waistApron", label: "腰の前掛け" },
	{ name: "bibApron", label: "胸当て付きの前掛け" },
	{ name: "tiedJacket", label: "腰に巻いた上着" },
];

const SIZE = 256;
/** Cloth with a hem and a few folds; its left quarter is the band, and the pocket is drawn on the rest. */
function apronArt(colour: string, kind: string): Art {
	return {
		key: `waist ${kind} ${colour}`,
		width: SIZE * 2,
		height: SIZE * 2,
		draw(on) {
			on.scale(2, 2);
			const dark = mixed(
				colour,
				"#1c1210",
				lightness(colour) > 0.5 ? 0.36 : 0.5,
			);
			on.fillStyle = colour;
			on.fillRect(0, 0, SIZE, SIZE);
			on.fillStyle = mixed(
				colour,
				"#1c1210",
				kind === "tiedJacket" ? 0.3 : 0.16,
			);
			on.fillRect(0, 0, SIZE * 0.23, SIZE);
			on.strokeStyle = dark;
			on.fillStyle = dark;
			on.lineCap = "round";
			on.lineWidth = 1.3;
			const [left, wide] = [SIZE * 0.25, SIZE * 0.75];
			const line = (points: [number, number][]) => {
				on.beginPath();
				for (const [i, [x, y]] of points.entries())
					on[i ? "lineTo" : "moveTo"](left + x * wide, y * SIZE);
				on.stroke();
			};
			line([
				[0, 0.965],
				[1, 0.965],
			]);
			const jacket = kind === "tiedJacket";
			if (!jacket) {
				line([
					[0.03, 0],
					[0.03, 1],
				]);
				line([
					[0.97, 0],
					[0.97, 1],
				]);
				// One wide pocket, parted in two.
				const [top, low] = kind === "bibApron" ? [0.58, 0.76] : [0.24, 0.54];
				line([
					[0.3, top],
					[0.7, top],
					[0.7, low],
					[0.3, low],
					[0.3, top],
				]);
				line([
					[0.3, top + 0.025],
					[0.7, top + 0.025],
				]);
				line([
					[0.5, top],
					[0.5, low],
				]);
			} else
				line([
					[0.5, 0],
					[0.5, 1],
				]);
			for (const [x, from, to] of [
				[0.13, 0.12, 0.7],
				[0.24, 0.62, 0.93],
				[0.4, 0.08, 0.2],
				[0.62, 0.08, 0.18],
				[0.78, 0.6, 0.93],
				[0.88, 0.1, 0.66],
			] as const) {
				const [a, b] = [left + x * wide, SIZE];
				on.beginPath();
				on.moveTo(a, from * b);
				on.quadraticCurveTo(a + 2.2, lerp(from, to, 0.5) * b, a + 1, to * b);
				on.quadraticCurveTo(a - 0.6, lerp(from, to, 0.5) * b, a, from * b);
				on.fill();
			}
		},
	};
}

/** A band right round at the waist, so high. */
function band(
	over: Over,
	mesh: ReturnType<typeof builder>,
	y: number,
	high: number,
	/** What it ties fast: it lies on all of it that is behind it. */
	tied: Vector3[],
) {
	const on = lies(over, 0.004);
	const held = tied.map(
		(p) =>
			[
				(Math.atan2(p.x, p.z - over.depth) * 180) / Math.PI,
				Math.hypot(p.x, p.z - over.depth) - 0.001,
			] as const,
	);
	const steps = 36;
	const rows = Array.from({ length: steps + 1 }, (_, i) => {
		const round = (i / steps) * 360;
		const [low, top] = [on(round, y - high / 2), on(round, y + high / 2)];
		const out = low.clone().add(top).divideScalar(2);
		const way = out
			.clone()
			.sub(new Vector3(0, out.y, over.depth))
			.normalize();
		const far = Math.max(
			Math.hypot(low.x, low.z - over.depth),
			Math.hypot(top.x, top.z - over.depth),
			...held
				.filter(([at]) => Math.abs(((at - round + 540) % 360) - 180) < 9)
				.map(([, far]) => far),
		);
		const at = (rise: number, thick: number) =>
			new Vector3(0, y + rise * high, over.depth).addScaledVector(
				way,
				far + thick,
			);
		return [
			at(-0.5, -0.004),
			at(-0.5, 0.009),
			at(0, 0.012),
			at(0.5, 0.009),
			at(0.5, -0.004),
		];
	});
	mesh.loft(rows, { uv: onBand, bind: (p) => over.bind(p, 0), line: 0.8 });
}

/** What is tied round the waist of who wears it. */
export function apron(over: Over, kind: string, colour: string): Piece[] {
	if (kind === "none" || !waists.some(({ name }) => name === kind)) return [];
	const { joint, middle, trunk } = over;
	const mesh = builder();
	const [hips, knee] = [joint("hips").y, joint("left_knee").y];
	const jacket = kind === "tiedJacket";
	const bib = kind === "bibApron";
	const waist = Math.min(
		lerp(hips, joint("spine_2").y, bib ? 0.6 : 0.45),
		// Room for the bib, on whoever is small or stoops.
		middle - (bib ? 0.15 : 0),
	);
	const low = lerp(hips, knee, jacket ? 0.62 : bib ? 0.78 : 0.66);
	const across = 24;
	const rows = 13;
	/** How far round it goes, and from which side it is seen. */
	const [half, centre] = jacket ? [104, 180] : [76, 0];
	let before: number[] = [];
	const falls = Array.from({ length: rows }, (_, j) => {
		const y = lerp(waist, low, j / (rows - 1));
		const own = Array.from({ length: across + 1 }, (_, i) => {
			const t = (i / across) * 2 - 1;
			const round =
				centre + t * half * (1 - 0.12 * (j / rows) * (jacket ? 1 : 0));
			const fold =
				0.005 *
				smooth(0, 0.6, j / rows) *
				Math.sin(t * Math.PI * (jacket ? 4 : 2.5));
			// Cloth hangs from where the body is fullest, and lies on both thighs, not between them.
			const sides = Math.max(
				...[-14, 0, 14].map(
					(by) => trunk.out(y, round + by) * Math.cos((by * Math.PI) / 180),
				),
			);
			const far =
				Math.max(sides + 0.009, (before[i] ?? 0) - 0.006) + fold * 0.4;
			return [round, far] as const;
		});
		before = own.map(([, far]) => far);
		return own.map(([round, far]) => away(over, round, far, y));
	});
	const cloth = (all: Vector3[][], [from, to]: [number, number]) =>
		mesh.loft(all, {
			uv: (i, k) => [
				0.255 + (0.74 * k) / (all[0]!.length - 1),
				lerp(from, to, i / (all.length - 1)),
			],
			bind: (p) => over.bind(p, 0),
			line: 1,
			toward: new Vector3(0, 0, jacket ? -1 : 1),
		});
	const high = jacket ? 0.045 : 0.03;
	/** What the band goes over. */
	const tied = falls.flat();
	cloth(falls, [bib ? 0.42 : 0, 0.995]);
	if (bib) {
		const top = middle - 0.005;
		/** How far forward the body is, so far to a side at a height. */
		const front = (x: number, y: number) => {
			let round = Math.atan2(x, 0.12);
			for (let turn = 0; turn < 4; turn++) {
				const side = x / trunk.out(y, (round * 180) / Math.PI);
				round = Math.asin(Math.max(-0.95, Math.min(0.95, side)));
			}
			return trunk.out(y, (round * 180) / Math.PI) * Math.cos(round);
		};
		let last: number[] = [];
		const breast = Array.from({ length: 9 }, (_, j) => {
			const t = j / 8;
			const y = lerp(top, waist, t);
			const wide = lerp(0.105, 0.15, t ** 1.6);
			// It is flat across the breast, and falls from there.
			const deep = Math.max(
				...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((s) => front(s * wide, y)),
			);
			const own = Array.from({ length: 13 }, (_, i) => {
				const x = ((i / 12) * 2 - 1) * wide;
				const far = Math.max(
					front(x, y),
					deep - 1.1 * x * x - 0.004,
					(last[i] ?? 0) - 0.006,
				);
				return [x, far] as const;
			});
			last = own.map(([, far]) => far);
			return own.map(([x, far]) => new Vector3(x, y, over.depth + far + 0.01));
		});
		cloth(breast, [0, 0.42]);
		tied.push(...breast.flat());
		// Each strap goes from the bib over the shoulder and straight down the back to the band.
		for (const g of [1, -1]) {
			const from = breast[0]![g > 0 ? 11 : 1]!;
			const on = tight(
				over,
				new Vector3(from.x, over.shoulder.y, 0),
				new Vector3(from.x * 0.86, waist, 0),
				over.shoulder.y - waist,
			)(0, 0.004);
			const path: Vector3[] = [];
			const outs: Vector3[] = [];
			for (let turn = 20; turn < 340; turn += 9) {
				const { at, out } = on(turn);
				if (turn < 180 ? at.y < top - 0.012 : at.y < waist - 0.005) continue;
				path.push(at);
				outs.push(out);
			}
			strap(mesh, path, outs, 0.02, {
				uv: onBand,
				bind: (p) => over.bind(p, 0.2),
				thick: 0.004,
			});
		}
	}
	band(
		over,
		mesh,
		waist,
		high,
		tied.filter(({ y }) => Math.abs(y - waist) < high / 2 + 0.03),
	);
	if (jacket) knot(over, mesh, 0, waist - 0.004, 0.026, 0.24);
	else knot(over, mesh, 180, waist, 0.014, 0.2);
	return [over.piece(mesh, "waist", apronArt(colour, kind), true)];
}
