/** Hats and coverings for the head: a beanie, a flat cap, a turban, a hijab and a tenugui. */
import type { Hairdo } from "./hair";
import { blend } from "./hair-art";
import { bound, cotton, headband, kerchief, kerchiefs } from "./hair-cloths";
import { COLUMNS, dome, sheet } from "./hair-dome";
import {
	type Around,
	brimOf,
	hatStuff,
	isShaped,
	type Shaped,
	shaped,
	shapes,
} from "./hat-shapes";
import { hijab, veil, veiled } from "./hair-veils";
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
type Brim = Around;
const brims: Record<string, Brim> = {
	beanie: [59, 84, 106],
	flatCap: [61, 77, 98],
	kerchief: kerchiefs,
};
const brimAt = ([front, side, back]: Brim, round: number) => {
	const a = Math.abs(round);
	return a < 90
		? mix(front, side, smooth(30, 80, a))
		: mix(side, back, smooth(90, 150, a));
};

/** How far hair may stand off the skin with this hat on, by how far down and round it is. */
function roomUnder(hat: string) {
	const flat = 0.002;
	const free = Infinity;
	if (hat === "headband")
		return (down: number, round: number) => (bound(down, round) ? flat : free);
	if (hat === "veil")
		return (down: number, round: number) => (veiled(down, round) ? flat : free);
	const brim = brims[hat];
	if (brim)
		return (down: number, round: number) =>
			down < brimAt(brim, round) + 2 ? flat : free;
	if (!isShaped(hat)) return;
	const shape = shapes[hat];
	return (down: number, round: number) => {
		const below = down - brimAt(shape.sits, round);
		// Within a crown it stands up a little; below a band it swells again little by little.
		if (hat === "crown" && below < -9) return 0.012;
		return below < 2 ? flat : flat + 0.0009 * (below - 2);
	};
}
/**
 * Where a place of the hair has to go for the hat: within the crown close to the head, and below the
 * band under the brim, or down along a slope where there is none.
 */
function keptUnder(skull: Skull, hat: string): Skull["kept"] {
	const sits = brims[hat] ?? (isShaped(hat) ? shapes[hat].sits : undefined);
	if (!sits || hat === "crown") return;
	const brim = isShaped(hat) ? brimOf(hat) : undefined;
	const [cx, , cz] = skull.c;
	return (p) => {
		const rel = sub(p, skull.c);
		const d = unit(rel);
		const round = roundOf(d);
		const line = brimAt(sits, round);
		if (downOf(d) < line) {
			const most = skull.radius(d) + (brim ? 0.004 : 0.009);
			return Math.hypot(...rel) > most ? add(skull.c, d, most) : p;
		}
		const band = skull.at(dirOf(line, round), 0.008);
		const out =
			Math.hypot(p[0] - cx, p[2] - cz) - Math.hypot(band[0] - cx, band[2] - cz);
		if (out <= 0) return p;
		const { wide, fall } = brim?.(round) ?? { wide: 0, fall: 0 };
		const under =
			band[1] -
			0.01 -
			Math.min(out, wide) * Math.max(fall, 0.1) -
			Math.max(0, out - wide) * 1.1;
		return p[1] > under ? [p[0], under, p[2]] : p;
	};
}
/** The head with the hair pressed flat wherever the hat sits on it. */
export function pressed(skull: Skull, hat: string): Skull {
	const room = roomUnder(hat);
	if (!room) return skull;
	const most = (d: P) => room(downOf(d), roundOf(d));
	const under = (d: P) => most(d) <= 0.002;
	return {
		...skull,
		hidden: under,
		kept: keptUnder(skull, hat),
		at: (d, lift) => skull.at(d, Math.min(lift, most(d))),
		front: (x, y, lift) => {
			const p = skull.front(x, y, lift);
			const d = unit(sub(p, skull.c));
			const room = most(d);
			return room < lift ? skull.front(x, y, Math.max(0.003, room)) : p;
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

const makers = {
	beanie,
	flatCap,
	turban,
	hijab,
	kerchief: (all: Solids, skull: Skull) =>
		kerchief(all, skull, (round) => brimAt(kerchiefs, round)),
	headband,
	hood: (all: Solids, skull: Skull) => hijab(all, skull, true),
	veil,
	...Object.fromEntries(
		(Object.keys(shapes) as Shaped[]).map((name) => [
			name,
			(all: Solids, skull: Skull) => shaped(all, skull, name),
		]),
	),
};
/** Nothing of the hair is seen. */
export const covers = (hat: string) => /^(hijab|turban|hood)$/.test(hat);
/** Which hair is pinned up under it: it would come through the cloth or the brim behind. */
export const tucks = (hat: string, kind: string) =>
	(hat === "kerchief" && /[tT]ails?$|^braid$/.test(kind)) ||
	(hat === "veil" &&
		/[tT]ails?$|^braid$|[bB]ob$|^long|Curls$|^shoulder$|^fluffy$|^afro$|^mediumWaves$|^curtain$/.test(
			kind,
		));

export function hatted(skull: Skull, how: Hairdo): Piece[] {
	const make = (makers as Record<string, (all: Solids, skull: Skull) => void>)[
		how.hat
	];
	if (!make) return [];
	const all = solids(skull);
	make(all, skull);
	if (how.hat === "kerchief" || how.hat === "headband")
		return all.piece("hat", cotton(how.hatColour));
	if (isShaped(how.hat))
		return all.piece("hat", hatStuff(how.hatColour, how.hat));
	const weave =
		how.hat === "beanie"
			? "rib"
			: how.hat === "flatCap"
				? "panel"
				: how.hat === "turban"
					? "fold"
					: "draped";
	return all.piece("hat", cloth(how.hatColour, weave));
}
