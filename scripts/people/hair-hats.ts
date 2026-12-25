/** Hats and coverings for the head: a beanie, a flat cap, a turban and a hijab. */
import type { Hairdo } from "./hair";
import { blend } from "./hair-art";
import { through } from "./hair-flow";
import {
	add,
	dirOf,
	downOf,
	mix,
	type P,
	roundOf,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { type Solids, solids } from "./hair-mesh";
import type { Art, Piece } from "./piece";

/** How far down from the top a covering comes: in front, at the sides, behind. */
type Brim = [front: number, side: number, back: number];
const brims: Record<string, Brim> = {
	beanie: [59, 84, 106],
	flatCap: [61, 77, 98],
};
const brimAt = ([front, side, back]: Brim, round: number) => {
	const a = Math.abs(round);
	return a < 90
		? mix(front, side, smooth(30, 80, a))
		: mix(side, back, smooth(90, 150, a));
};

/** The head with the hair pressed flat wherever the hat sits on it. */
export function pressed(skull: Skull, hat: string): Skull {
	const brim = brims[hat];
	if (!brim) return skull;
	const under = (d: P) => downOf(d) < brimAt(brim, roundOf(d)) + 2;
	const flat = (d: P, lift: number) =>
		under(d) ? Math.min(lift, 0.002) : lift;
	return {
		...skull,
		hidden: under,
		at: (d, lift) => skull.at(d, flat(d, lift)),
		front: (x, y, lift) => {
			const p = skull.front(x, y, lift);
			const d = unit(sub(p, skull.c));
			return under(d) ? skull.front(x, y, Math.min(lift, 0.003)) : p;
		},
	};
}

const SIZE = 256;
/** The folds of a drape on one side: from where round the head and how far down, to where. */
const drapes = [
	[0.02, 0.2, 0.1, 0.62],
	[0.05, 0.14, 0.19, 0.58],
	[0.03, 0.42, 0.17, 0.6],
	[0.05, 0.56, 0.24, 0.72],
	[0.09, 0.32, 0.3, 0.55],
	[0.07, 0.74, 0.12, 0.98],
	[0.2, 0.72, 0.23, 0.99],
	[0.36, 0.66, 0.34, 0.97],
] as const;
/** A line that is thickest a third of the way along and ends in nothing. */
function crease(
	on: Parameters<Art["draw"]>[0],
	[x, y]: [number, number],
	[x2, y2]: [number, number],
) {
	const [mx, my] = [mix(x, x2, 0.4), mix(y, y2, 0.62)];
	on.fillStyle = on.strokeStyle;
	on.beginPath();
	on.moveTo(x, y);
	on.quadraticCurveTo(mx, my + 2.1, x2, y2);
	on.quadraticCurveTo(mx, my - 2.1, x, y);
	on.fill();
}
/** A hat's cloth: its colour with darker lines, ribbed, folded or woven. */
function cloth(
	colour: string,
	weave: "rib" | "fold" | "panel" | "draped",
): Art {
	return {
		key: `hat ${colour} ${weave}`,
		width: SIZE * 2,
		height: SIZE * 2,
		draw(on) {
			on.scale(2, 2);
			on.fillStyle = colour;
			on.fillRect(0, 0, SIZE, SIZE);
			on.strokeStyle = blend(colour, "#15100e", weave === "panel" ? 0.5 : 0.4);
			on.lineWidth = 1.6;
			const line = (x: number, y: number, x2: number, y2: number) => {
				on.beginPath();
				on.moveTo(x, y);
				on.quadraticCurveTo((x + x2) / 2 + 5, (y + y2) / 2, x2, y2);
				on.stroke();
			};
			if (weave === "rib") {
				for (let x = 4; x < SIZE; x += 9) {
					line(x, 30, x, SIZE * 0.72);
					line(x + 3, SIZE * 0.76, x + 3, SIZE);
				}
				on.lineWidth = 3;
				line(0, SIZE * 0.74, SIZE, SIZE * 0.74);
			} else if (weave === "fold" || weave === "draped") {
				// Wound cloth is creased all round. A drape is smooth over the crown: its folds come from
				// beside the face and from under the chin, and run back and down in thin tapering lines.
				if (weave === "fold")
					for (let k = 0; k < 9; k++) {
						const x = 14 + k * 28;
						line(x, 40 + (k % 3) * 30, x + 16, 150 + (k % 4) * 22);
					}
				else
					for (const [from, high, to, low] of drapes)
						for (const side of [1, -1]) {
							// The picture goes round from the face to the face, past its first quarter.
							const at = (share: number) =>
								SIZE * (0.25 + 0.75 * (side > 0 ? share : 1 - share));
							crease(on, [at(from), SIZE * high], [at(to), SIZE * low]);
						}
				// A band wound round has its lower side in shade, a line at either edge, and a crease.
				for (let k = 0; k < 4; k++) {
					const [from, span] = [(0.005 + k * 0.06) * SIZE, 0.056 * SIZE];
					on.fillStyle = colour;
					on.fillRect(from - 0.5, 0, span + 1, SIZE);
					on.fillStyle = blend(colour, "#15100e", 0.3);
					on.fillRect(from, 0, span * 0.26, SIZE);
					on.fillStyle = blend(colour, "#15100e", 0.62);
					on.fillRect(from, 0, 0.9, SIZE);
					on.fillRect(from + span - 0.7, 0, 0.7, SIZE);
					on.fillRect(from + span * 0.56, SIZE * 0.16, 0.6, SIZE * 0.5);
				}
			} else {
				// The seams of eight panels, and a fleck in the tweed.
				for (let x = SIZE / 16; x < SIZE; x += SIZE / 8)
					line(x - 5, 0, x, SIZE);
				on.lineWidth = 1;
				on.strokeStyle = blend(colour, "#f4ede0", 0.16);
				for (let k = 0; k < 150; k++) {
					const x = (k * 97) % SIZE;
					const y = (k * 53) % SIZE;
					line(x - 3, y, x, y + 2);
				}
			}
		},
	};
}

/** A grid of places all round the head, its last column on its first; `v` is its height in the picture. */
function sheet(
	all: Solids,
	rows: P[][],
	v: (j: number) => number,
	lines: (j: number) => number,
) {
	const wide = rows[0]!.length;
	const points = rows.flat();
	const faces: number[] = [];
	for (let j = 0; j + 1 < rows.length; j++)
		for (let i = 0; i + 1 < wide; i++) {
			const a = j * wide + i;
			faces.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
		}
	all.plain(
		points,
		faces,
		points.flatMap((_, n) => [
			// The first quarter of the picture is that of the bands.
			0.25 + (0.75 * (n % wide)) / (wide - 1),
			v(Math.floor(n / wide)),
		]),
		points.map((_, n) => lines(Math.floor(n / wide))),
	);
}

const COLUMNS = 64;
/** A dome from the top of the head to a brim, `lift` metres off it, turned under at the edge. */
function dome(
	all: Solids,
	skull: Skull,
	brim: (round: number) => number,
	lift: (down: number, round: number, share: number) => number,
) {
	const shares = [
		0, 0.14, 0.28, 0.42, 0.55, 0.66, 0.74, 0.745, 0.88, 0.97, 1, 0.99,
	];
	const rows = shares.map((share, j) =>
		Array.from({ length: COLUMNS + 1 }, (_, i) => {
			const round = (i / COLUMNS) * 360 - 180;
			const down = share * brim(round);
			const off = j === shares.length - 1 ? 0.001 : lift(down, round, share);
			return skull.at(dirOf(down, round), off);
		}),
	);
	sheet(
		all,
		rows,
		(j) => shares[j]!,
		(j) => (j === shares.length - 1 ? 0 : 1),
	);
}

function beanie(all: Solids, skull: Skull) {
	dome(
		all,
		skull,
		(round) => brimAt(brims.beanie!, round),
		(down, round, share) => {
			const back = smooth(60, 160, Math.abs(round));
			const slouch = 0.034 * back * Math.exp(-(((down - 48) / 30) ** 2));
			// Knitted loose, it stands up round over the head.
			const crown = 0.016 * Math.exp(-((down / 45) ** 2));
			return 0.015 + slouch + crown + (share > 0.742 ? 0.007 : 0.002);
		},
	);
}

/**
 * A flat wide crown that stands out past the head, leans forward over a short stiff peak and is
 * sewn in panels to a button.
 */
function flatCap(all: Solids, skull: Skull) {
	const [cx, cy, cz] = skull.c;
	const top = cy + skull.radius([0, 1, 0]);
	const button: P = [cx, top + 0.019, cz + 0.022];
	const brim = (round: number) => brimAt(brims.flatCap!, round);
	/** Kept outside the head, whatever the cut of the cap asks. */
	const over = (p: P): P => {
		const rel = sub(p, skull.c);
		const d = unit(rel);
		const need = skull.radius(d) + 0.013;
		return Math.hypot(...rel) < need ? add(skull.c, d, need) : p;
	};
	const columns = Array.from({ length: COLUMNS + 1 }, (_, i) => {
		const round = (i / COLUMNS) * 360 - 180;
		const a = (round * Math.PI) / 180;
		const front = smooth(120, 0, Math.abs(round));
		const back = smooth(90, 180, Math.abs(round));
		const down = brim(round);
		const band = skull.at(dirOf(down, round), 0.009);
		const far = Math.hypot(band[0] - cx, band[2] - cz);
		const wide = far + 0.027 + 0.014 * front - 0.012 * back;
		// Soft cloth: it swells out over the band to its widest, and goes over the head in one round curve.
		const middle = mix(band[1], top, 0.36 + 0.12 * back) - 0.006 * front;
		const ring = (angle: number): P => {
			const b = (angle * Math.PI) / 180;
			const r =
				angle < 0
					? far + (wide - far) * Math.cos(b)
					: wide * Math.cos(b) ** 0.86;
			const y =
				angle < 0
					? middle + (middle - band[1]) * Math.sin(b)
					: middle + (button[1] - middle) * Math.sin(b);
			const x = cx + Math.sin(a) * r;
			// Worn a little to one side.
			return over([
				x,
				y + 0.07 * (x - cx),
				cz + Math.cos(a) * r + 0.01 * Math.sin(b),
			]);
		};
		return [
			skull.at(dirOf(down - 2, round), 0.002),
			band,
			...[-58, -28, 0, 16, 32, 48, 64, 78].map(ring),
			button,
		];
	});
	// From the button down, as the other coverings are wound.
	const rows = columns[0]!
		.map((_, j) => columns.map((column) => column[j]!))
		.reverse();
	sheet(
		all,
		rows,
		(j) => j / (rows.length - 1),
		(j) => (j === rows.length - 1 ? 0 : 1),
	);
	all.lock(
		[-0.008, 0, 0.008].map((x) => add(button, [x, 0.001, 0])),
		{ wide: 0.018, thick: 0.012, root: 0.8, full: 4, line: 1 },
	);
	// The peak: a short slab from under the front of the crown, a little down.
	const across = 17;
	const reach = [0, 0.5, 1, 1, 0.5, 0];
	const peak = reach.map((far, j) =>
		Array.from({ length: across }, (_, i) => {
			const round = (i / (across - 1)) * 110 - 55;
			const from = skull.at(dirOf(brim(round) - 3, round), 0.014);
			const out = 0.046 * Math.cos((round / 62) * (Math.PI / 2)) * far;
			const thick = j < 3 ? 0.004 : -0.002;
			return add(from, [from[0] * out * 3, -out * 0.3 + thick, out]);
		}),
	);
	sheet(
		all,
		peak,
		(j) => 0.5 + 0.04 * j,
		() => 1,
	);
}

/** Wound cloth: a high dome with a point over the brow, and flat windings crossing on it. */
function turban(all: Solids, skull: Skull) {
	const brim = (round: number) => {
		const a = Math.abs(round);
		return a < 90
			? mix(52, 92, smooth(5, 80, a))
			: mix(90, 112, smooth(90, 150, a));
	};
	const lift = (down: number, round: number) => {
		const peak = smooth(100, 0, Math.abs(round));
		return (
			0.036 +
			0.034 * Math.exp(-(((down - 34) / 38) ** 2)) * (0.85 + 0.15 * peak)
		);
	};
	dome(all, skull, brim, (down, round, share) =>
		share > 0.99 ? 0.012 : lift(down, round),
	);
	for (const s of [1, -1])
		for (let k = 0; k < 4; k++) {
			const places = [
				[brim(180) - 14 - k * 15, s * 186],
				[brim(140) - 12 - k * 15, s * 140],
				[brim(90) - 10 - k * 14, s * 95],
				[brim(45) - 6 - k * 10, s * 48],
				[46 - k * 11, s * 6],
				[42 - k * 11, -s * 30],
			].map(([down, round]) =>
				skull.at(
					dirOf(Math.max(2, down!), round!),
					lift(down!, round!) + 0.001 + 0.0012 * k + (s > 0 ? 0.001 : 0),
				),
			);
			all.lock(through(skull, places, 18, 0.02), {
				wide: 0.04,
				thick: 0.006,
				root: 0.6,
				full: 5,
				line: 0.8,
				strip: k,
			});
		}
}

/** A cloth round the head, open at the face, that falls over the neck and onto the shoulders. */
function hijab(all: Solids, skull: Skull) {
	const [cx, cy, cz] = skull.c;
	const top = cy + skull.radius([0, 1, 0]) + 0.012;
	const brow = skull.brow + 0.033;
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
	/** Half the angle that is open for the face at this height. */
	const open = (y: number) => {
		const k = (y - (brow + jaw) / 2) / ((brow - jaw) / 2);
		const wide = Math.abs(k) < 1 ? 0.068 * (1 - k * k) ** 0.45 : 0;
		return wide ? Math.asin(Math.min(0.98, wide / headAt(0.7, y))) : 0;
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
		const beside = 0.006 * smooth(0.05, 0, Math.min(share, 1 - share));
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

const makers = { beanie, flatCap, turban, hijab };
export const covers = (hat: string) => hat === "hijab" || hat === "turban";

export function hatted(skull: Skull, how: Hairdo): Piece[] {
	const make = makers[how.hat as keyof typeof makers];
	if (!make) return [];
	const all = solids(skull);
	make(all, skull);
	const weave =
		how.hat === "beanie"
			? "rib"
			: how.hat === "flatCap"
				? "panel"
				: how.hat === "hijab"
					? "draped"
					: "fold";
	return all.piece("hat", cloth(how.hatColour, weave));
}
