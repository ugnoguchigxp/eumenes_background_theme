/** Cloth that falls from the head: a hijab, a hood and a veil. */
import { COLUMNS, sheet } from "./hair-dome";
import { through } from "./hair-flow";
import { dirOf, mix, type P, type Skull, smooth, unit } from "./hair-head";
import type { Solids } from "./hair-mesh";

/**
 * A cloth round the head, open at the face, that falls over the neck and onto the shoulders: wound once
 * round the neck, or as a hood that stands off the face and comes to a point over the brow.
 */
export function hijab(all: Solids, skull: Skull, hood = false) {
	const [cx, cy, cz] = skull.c;
	const top = cy + skull.radius([0, 1, 0]) + 0.012;
	const brow = skull.brow + 0.038;
	const jaw = skull.chin - 0.004;
	/** How far from the upright axis the cloth over the head is at this height, the ears covered. */
	const headAt = (a: number, y: number) => {
		let far = 0.09;
		for (let turn = 0; turn < 4; turn++) {
			const d = unit([Math.sin(a) * far, y - cy, Math.cos(a) * far]);
			const r = skull.radius(d) + 0.012;
			far = Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
		}
		const ear =
			smooth(0.35, 0.95, Math.abs(Math.sin(a))) *
			smooth(skull.ear.high + 0.1, skull.ear.high - 0.005, y) *
			// Below the ears the cloth hangs from them.
			(0.84 + 0.16 * smooth(skull.ear.low - 0.09, skull.ear.low, y));
		// Low behind, the head's directions meet the back: the body is heeded there instead.
		const most = 0.108 + 0.025 * smooth(cy - 0.06, cy - 0.02, y);
		return Math.max(Math.min(far, most), (skull.ear.x + 0.006) * ear);
	};
	/** The same as cloth lies on it: it bridges what is hollow. */
	const eased = (a: number, y: number) => {
		let sum = 0;
		for (const [da, dy, much] of [
			[0, 0, 2],
			[0.22, 0, 1],
			[-0.22, 0, 1],
			[0, 0.022, 1.5],
			[0, -0.022, 1.5],
			[0, 0.044, 0.5],
			[0, -0.044, 0.5],
		] as const)
			sum += much * headAt(a + da, Math.min(top - 0.001, y + dy));
		// Near the top it closes, and no place over it can be asked.
		const own = headAt(a, y);
		// Of what stands out, an ear, it keeps the most: that does not come through.
		return Math.max(
			own - 0.007,
			mix(sum / 8, own, smooth(top - 0.05, top - 0.012, y)),
		);
	};
	const about = (a: number, far: number, y: number): P => [
		cx + Math.sin(a) * far,
		y,
		cz + Math.cos(a) * far,
	];
	// Heights down to the chin, then shares of the way from there to the lower edge.
	const heights = [
		// Even steps round the crown, so that its outline is a round one.
		...[0, 0.012, 0.05, 0.11, 0.19, 0.3, 0.42, 0.56, 0.71, 0.86].map((t) =>
			mix(top, brow + 0.004, t),
		),
		// Close together where the opening begins and ends: it is round there.
		...[0.008, 0.035, 0.085, 0.16, 0.27, 0.4, 0.54, 0.68, 0.8, 0.9, 0.965].map(
			(t) => mix(brow, jaw, t),
		),
		jaw,
	];
	const falls = [0.1, 0.22, 0.35, 0.48, 0.62, 0.76, 0.9, 1];
	/** Half as wide as the face is at this height. */
	const faceAt = (y: number) =>
		Math.max(
			...[0.7, 0.9, 1.1, 1.3, 1.5].map((a) => Math.sin(a) * headAt(a, y)),
		);
	/** Half the angle that is open for the face at this height: its edge is always covered. */
	const open = (y: number) => {
		const k = (y - (brow + jaw) / 2) / ((brow - jaw) / 2);
		const wide =
			Math.abs(k) < 1
				? Math.min(
						(hood ? 0.074 : 0.088) * (1 - k * k) ** 0.42,
						(hood ? 0.94 : 1) * faceAt(y),
					)
				: 0;
		return wide ? Math.asin(Math.min(0.92, wide / headAt(0.7, y))) : 0;
	};
	const covered = (y: number, share: number, inner: number): P => {
		const edge = open(y);
		const a = edge + (2 * Math.PI - 2 * edge) * share;
		// Behind and below the ears the neck and a collar are heeded as well.
		const low = y < skull.nose;
		const far = Math.max(
			eased(a, y),
			low ? 0.072 * smooth(skull.nose, jaw, y) : 0,
			low ? (bodyAt(a, y) + 0.012) * smooth(0.1, -0.5, Math.cos(a)) : 0,
		);
		// Its edge stands off the cheek, or that would come through.
		const beside =
			(hood ? 0.024 : 0.006) *
			smooth(hood ? 0.1 : 0.05, 0, Math.min(share, 1 - share));
		return about(a, Math.max(0, far + (edge ? beside : 0) - inner), y);
	};
	/** How far out the body and clothes reach that way at that height. */
	const bodyAt = (a: number, y: number) => {
		for (let far = 0.2; far > 0.05; far -= 0.006)
			if (skull.sunk(about(a, far, y)) > 0) return far;
		return 0;
	};
	// Below the chin it spreads: over the shoulders, to a point on the breast.
	let drape = Array.from({ length: COLUMNS }, (_, i) => {
		const a = (2 * Math.PI * i) / COLUMNS;
		const front = Math.max(0, Math.cos(a));
		const back = Math.max(0, -Math.cos(a));
		const side = Math.sin(a) ** 2;
		const low = skull.shoulder + 0.022 - 0.14 * front ** 2 - 0.09 * back ** 2;
		const from = Math.max(headAt(a, jaw), 0.072);
		let out = from;
		return falls.map((t) => {
			const y = mix(jaw, low, t);
			// A cone to the shoulders that also clears what it lies on.
			const far = mix(from, 0.085 + 0.08 * side, t);
			out = Math.max(out, far, bodyAt(a, y) + 0.01 + 0.012 * back);
			return [out * (1 + 0.035 * Math.sin(a * 9) * t), y] as const;
		});
	});
	// Eased all round and downward, never inward of what it lies on.
	for (let pass = 0; pass < 6; pass++)
		drape = drape.map((column, i) =>
			column.map(([own, y], j) => {
				const mean =
					(own * 2 +
						drape[(i + 1) % COLUMNS]![j]![0] +
						drape[(i + COLUMNS - 1) % COLUMNS]![j]![0] +
						column[Math.max(0, j - 1)]![0] +
						column[Math.min(column.length - 1, j + 1)]![0]) /
					6;
				return [Math.max(mean, own - 0.006), y] as const;
			}),
		);
	const ring = (place: (i: number, inner: number) => P) => [
		place(0, 0.01),
		...Array.from({ length: COLUMNS + 1 }, (_, i) => place(i, 0)),
		place(COLUMNS, 0.01),
	];
	const rows = [
		...heights.map((y) => ring((i, inner) => covered(y, i / COLUMNS, inner))),
		...falls.map((_, j) =>
			ring((i, inner) => {
				const [far, y] = drape[i % COLUMNS]![j]!;
				return about((2 * Math.PI * i) / COLUMNS, far - inner, y);
			}),
		),
	];
	sheet(
		all,
		rows,
		(j) => j / (rows.length - 1),
		() => 1,
	);
	if (hood) return;
	// Wound once round the neck: it hangs before it in broad folds, the one over the other.
	for (const [k, [aside, high, deep]] of (
		[
			[0.078, -0.026, 0.034],
			[0.1, -0.056, 0.058],
			[0.122, -0.088, 0.084],
		] as const
	).entries()) {
		const tilt = 0.014 + 0.006 * k;
		const loop = [
			[-aside, high + tilt, -0.02],
			[-aside * 0.8, high - deep * 0.42, 0.04],
			[-aside * 0.3, high - deep * 0.92, 0.07],
			[aside * 0.25, high - deep - tilt, 0.07],
			[aside * 0.78, high - deep * 0.5 - tilt, 0.04],
			[aside * 1.02, high - tilt * 1.4, -0.02],
		].map(([x, y, z]) =>
			skull.clear([x!, jaw + y!, cz + z!], true, 0.02 + 0.004 * k),
		);
		all.lock(through(skull, loop, 20), {
			wide: 0.056,
			thick: 0.02,
			root: 0.75,
			full: 6,
			line: 0.9,
			strip: k,
		});
	}
	// The end thrown across to one shoulder.
	const end = [
		skull.at(dirOf(96, -78), 0.016),
		skull.clear([-0.05, jaw - 0.02, cz + 0.05], true, 0.026),
		skull.clear([0.025, jaw - 0.04, cz + 0.05], true, 0.03),
		skull.clear([0.1, skull.shoulder, cz + 0.02], true, 0.028),
	];
	all.lock(through(skull, end, 18), {
		wide: 0.07,
		thick: 0.016,
		root: 0.5,
		full: 6,
		line: 0.9,
	});
}

/** How far round from the front a veil begins, by how far down from the top of the head. */
const edgeOf = (down: number) => mix(34, 98, smooth(14, 74, down));
/** Whether hair is under it there. */
export const veiled = (down: number, round: number) =>
	Math.abs(round) > edgeOf(down) + 3;
/** Thin cloth laid over the back of the head, that hangs behind the shoulders to the middle of the back. */
export function veil(all: Solids, skull: Skull) {
	const downs = [0, 8, 16, 26, 36, 47, 58, 69, 80, 90];
	const [cx, cy, cz] = skull.c;
	const about = (a: number, far: number, y: number): P => [
		cx + Math.sin(a) * far,
		y,
		cz + Math.cos(a) * far,
	];
	const angle = (edge: number, i: number) =>
		((edge + ((360 - 2 * edge) * i) / COLUMNS) * Math.PI) / 180;
	const across = Array.from({ length: COLUMNS + 1 }, (_, i) => i);
	const rows = downs.map((down) =>
		across.map((i) => {
			const round = (angle(edgeOf(down), i) * 180) / Math.PI;
			const folds = 0.004 * smooth(30, 90, down) * Math.sin(i * 0.9);
			// Room for a knot of hair low behind.
			const nape =
				0.016 *
				smooth(30, 80, down) *
				smooth(110, 180, 180 - Math.abs(180 - round));
			return skull.at(dirOf(down, round), 0.014 + folds + nape);
		}),
	);
	/** How far out the body and clothes reach that way at that height. */
	const bodyAt = (a: number, y: number) => {
		for (let far = 0.24; far > 0.05; far -= 0.008)
			if (skull.sunk(about(a, far, y)) > 0) return far;
		return 0;
	};
	const low = mix(skull.chest, skull.waist, 0.55);
	const high = cy - 0.004;
	const falls = [0.08, 0.17, 0.27, 0.38, 0.5, 0.63, 0.76, 0.88, 1];
	const from = rows.at(-1)!.map((p) => Math.hypot(p[0] - cx, p[2] - cz));
	let far = from;
	for (const t of falls) {
		const y = mix(high, low, t);
		// Over the shoulders it draws together behind them.
		const edge = mix(98, 128, smooth(0.1, 0.5, t));
		const next = across.map((i) => {
			const a = angle(edge, i);
			const need = bodyAt(a, y) + 0.016;
			const hang = from[i]! * mix(1, 0.94, smooth(0, 0.3, t)) + 0.03 * t;
			return Math.max(need, hang, far[i]! - 0.014);
		});
		far = next.map((own, i) =>
			Math.max(
				own - 0.006,
				(own * 2 +
					next[Math.max(0, i - 1)]! +
					next[Math.min(COLUMNS, i + 1)]!) /
					4,
			),
		);
		rows.push(
			across.map((i) =>
				about(angle(edge, i), far[i]! + 0.007 * t * Math.sin(i * 0.9), y),
			),
		);
	}
	// Seen from before its inside shows: the same again, a little within.
	const inner = rows
		.map((places) =>
			places.map((p): P => {
				const out = unit([p[0] - cx, 0, p[2] - cz]);
				return [p[0] - out[0] * 0.004, p[1], p[2] - out[2] * 0.004];
			}),
		)
		.reverse();
	const whole = [...rows, ...inner.slice(0, -1)];
	sheet(
		all,
		whole,
		(j) => (j < rows.length ? j / (rows.length - 1) : 0.98),
		() => 1,
	);
}
