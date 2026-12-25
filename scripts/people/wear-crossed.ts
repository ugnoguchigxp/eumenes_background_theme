/**
 * What makes a kimono of a top: the band round its neck that comes down in front, the left side over
 * the right, the white of what is worn under it, the sash with its knot behind, and the apron.
 */
import {
	add,
	clamp,
	cross,
	type Fit,
	mix,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { Kind, TopCut } from "./wear-kind";
import type { Cloth, Strip } from "./wear-mesh";
import { necks } from "./wear-rings";
import type { Torso } from "./wear-torso";

/** How broad the band is, and how much of what is under it is seen. */
const band = 0.047;
const under = 0.013;
/** So many places from the sash up to where the two sides meet. */
const steps = 7;
/** Where the outer side of the front ends at the sash: on the wearer's right. */
const aside = 0.112;

/** The strip of a jacket's lapels is free: down to here it is the white, and from there on the apron. */
export const parts = { under: 0.24, apron: 0.3 };

/** The sash of a top: its middle above the waist, and how deep it is. */
export const sashOf = (cut: TopCut) => ({
	middle: cut.waist! + 0.004,
	deep: cut.obi ?? 0.08,
});

interface Step {
	p: V3;
	/** Out of the body, and over the cloth away from the neck. */
	out: V3;
	over: V3;
	/** How far off what is under it the band lies here. */
	off: number;
	/** 1 at the nape. */
	behind: number;
	/** How broad the band is here: it is folded narrower round the neck than before the breast. */
	broad: number;
}
/**
 * The way of the band: up from the sash on the wearer's right, over the left shoulder, round behind
 * the neck and down again to where the other side covers it.
 */
function wayOf(cloth: Cloth, fit: Fit, cut: TopCut, torso: Torso): Step[] {
	const loop = torso.neck.map((v) => cloth.point(v));
	const zs = loop.map((p) => p[2]);
	const zc = (Math.min(...zs) + Math.max(...zs)) / 2;
	const { front } = necks[cut.neck];
	const { middle, deep } = sashOf(cut);
	const low = middle + deep / 2 - 0.012;
	const own = Array.from({ length: steps }, (_, i): V3 => {
		const t = i / steps;
		const y = low + (front - low) * t;
		const x = -aside * fit.broad * (1 - t) ** 1.12;
		return torso.front(x, fit.y(y), 0);
	});
	const [a, b] = [loop.at(-2)!, loop.at(-1)!];
	const hidden = [0.018, 0.036].map((far): V3 => {
		const on = add(b, unit(sub(b, a)), far);
		return torso.front(on[0], on[1], 0);
	});
	const all = [...own, ...loop, ...hidden].flatMap((p, i, list) =>
		i ? [mix(list[i - 1]!, p, 0.5), p] : [p],
	);
	const last = all.length - 1;
	const first = steps * 2;
	return all.map((p, i) => {
		const round = i - first;
		const long = (loop.length - 1) * 2;
		const inLoop = round >= 0 && round <= long;
		const way = unit(
			sub(all[Math.min(last, i + 1)]!, all[Math.max(0, i - 1)]!),
		);
		const far = Math.hypot(p[0], p[2] - zc) || 1;
		const ahead = inLoop ? (p[2] - zc) / far : 1;
		// Before and behind it looks out level, on the shoulder up.
		const rise = Math.sqrt(Math.max(0, 1 - Math.abs(ahead))) * 1.4;
		const out = unit([
			inLoop ? (p[0] / far) * 0.4 : 0,
			rise,
			Math.sign(ahead) * Math.abs(ahead) ** 0.5,
		]);
		const t = clamp(round / long);
		return {
			p,
			out,
			over: unit(cross(way, out)),
			// The outer side lies over the inner one, and over the sash's edge under it.
			off: 0.009 - 0.0055 * t,
			behind: inLoop ? clamp(-ahead) : 0,
			broad: inLoop ? 0.74 + 0.26 * clamp(ahead * 1.6 - 0.5) : 1,
		};
	});
}

/** Pushes a place out of what is sewn already, whichever way is the shorter: up, or level. */
function lifted(torso: Torso, p: V3, ahead: boolean, off: number): V3 {
	const top = torso.above(p[0], p[2]);
	const up = top === undefined ? 0 : top + off - p[1];
	const on = (ahead ? torso.front : torso.back)(p[0], p[1], off);
	const out = ahead ? on[2] - p[2] : p[2] - on[2];
	if (up <= 0 || out <= 0) return p;
	return up < out ? [p[0], p[1] + up, p[2]] : on;
}

/** A sheet along the way of the band, `rows` as [across its picture, away from the neck, off the cloth]. */
function sheet(
	cloth: Cloth,
	torso: Torso,
	way: Step[],
	strip: Strip,
	rows: [across: number, over: number, off: number][],
	/** How much of its picture's length it takes. */
	long = 1,
) {
	const last = way.length - 1;
	const made = rows.map(([across, over, more]) =>
		way.map((it, i) => {
			const off = it.off + more;
			// It stands up a little at the nape, clear of the neck.
			const stand = 0.011 * it.behind * clamp(1 - over / band);
			const at = add(add(it.p, it.over, over * it.broad), it.out, off);
			const p =
				over > 0.004
					? lifted(torso, at, it.out[2] > 0, off)
					: add(at, [0, stand, 0]);
			return cloth.strip(p, strip, across, (i / last) * long, "neck");
		}),
	);
	for (let r = 0; r + 1 < made.length; r++)
		cloth.band(made[r]!, made[r + 1]!, (i) =>
			add(
				mix(cloth.point(made[r]![i]!), cloth.point(made[r + 1]![i]!), 0.5),
				way[i]!.out,
				-0.05,
			),
		);
	return made;
}

function collarBand(cloth: Cloth, fit: Fit, cut: TopCut, torso: Torso) {
	const way = wayOf(cloth, fit, cut, torso);
	// What is under it shows from where the two sides meet on.
	const inner = way.slice(steps * 2, -4).map((it) => ({ ...it, off: 0 }));
	sheet(
		cloth,
		torso,
		inner,
		"lapel",
		[
			[0, -under - 0.002, -0.006],
			[0.15, -under, 0.0015],
			[1, 0.004, 0.003],
		],
		parts.under,
	);
	const wide = band * (0.9 + 0.1 * fit.broad);
	sheet(cloth, torso, way, "collar", [
		[0, 0, -0.007],
		[0, 0.001, 0],
		[0.33, wide * 0.33, 0.002],
		[0.67, wide * 0.67, 0.002],
		[1, wide, 0],
		[1, wide - 0.001, -0.009],
	]);
}

const around = 48;
/** The sash, and the knot behind. */
function sash(cloth: Cloth, cut: TopCut, torso: Torso) {
	const { middle, deep } = sashOf(cut);
	const out = 0.0105;
	const rows = [0.5, 0.17, -0.17, -0.5].map((up, r) =>
		Array.from({ length: around + 1 }, (_, i) => {
			const turn = -Math.PI + (i * 2 * Math.PI) / around;
			const bulge = r === 1 || r === 2 ? 0.0025 : 0;
			const p = torso.at(turn, middle + up * deep, out + bulge);
			return cloth.strip(p, "sash", 0.5 - up, i / around, "torso");
		}),
	);
	const inside = (row: number[]) => (i: number) => {
		const p = cloth.point(row[i]!);
		return [0, p[1], 0] as V3;
	};
	for (let r = 0; r + 1 < rows.length; r++)
		cloth.band(rows[r]!, rows[r + 1]!, inside(rows[r]!));
	const inward = (p: V3): V3 => add(p, unit(sub([0, p[1], 0], p)), 0.009);
	cloth.fold(rows[0]!, inward, () => [0, -1, 0]);
	cloth.fold(rows.at(-1)!, inward, () => [0, 1, 0]);
	knot(cloth, torso, middle, deep);
}

/** A flat knot: a short end that stands up aslant, a long one that lies across, and the turn between them. */
function knot(cloth: Cloth, torso: Torso, middle: number, deep: number) {
	const back = torso.at(Math.PI, middle, 0.012);
	const size = Math.min(1.25, Math.max(0.8, deep / 0.1));
	const leaves: [x: number, y: number, z: number, wide: number][][] = [
		[
			[-0.012, -0.004, -0.012, 0.03],
			[0.034, 0.03, -0.026, 0.04],
			[0.082, 0.062, -0.022, 0.05],
		],
		[
			[0.012, 0.006, -0.012, 0.03],
			[-0.036, -0.012, -0.028, 0.044],
			[-0.088, -0.036, -0.02, 0.056],
		],
		[
			[-0.004, 0.034, -0.02, 0.034],
			[0, 0, -0.036, 0.038],
			[0.004, -0.034, -0.02, 0.034],
		],
	];
	for (const leaf of leaves) {
		const spots = leaf.map(([x, y, z]) =>
			add(back, [x * size, y * size, z * size]),
		);
		const front = [-0.5, 0.5].map((side) =>
			spots.map((p, i) => {
				const way = unit(sub(spots[i + 1] ?? p, spots[i - 1] ?? p));
				const flat = unit([-way[1], way[0], 0]);
				const at = add(p, flat, side * leaf[i]![3] * size);
				return cloth.strip(at, "sash", side + 0.5, i / 8, "torso");
			}),
		);
		cloth.band(front[0]!, front[1]!, (i) => add(spots[i]!, [0, 0, 1], 0.05));
		// Thick enough to have an edge, and closed towards the back.
		const rear = front.map((row) =>
			row.map((v) =>
				cloth.strip(
					add(cloth.point(v), [0, 0, 0.007]),
					"sash",
					0.1,
					0.1,
					"torso",
				),
			),
		);
		cloth.band(rear[0]!, rear[1]!, (i) => add(spots[i]!, [0, 0, -1], 0.05));
		for (const s of [0, 1]) cloth.band(front[s]!, rear[s]!, (i) => spots[i]!);
		const end = [front[0]!.at(-1)!, front[1]!.at(-1)!];
		cloth.band(end, [rear[0]!.at(-1)!, rear[1]!.at(-1)!], spots[1]!);
	}
}

/** An apron, from under the sash down over the front. */
function apron(cloth: Cloth, cut: TopCut, torso: Torso) {
	const { middle } = sashOf(cut);
	const low = Math.max(cut.hem + 0.14, 0.44);
	// (As fine as the kimono under it, which would come through where a lap bends it.)
	const [steps, wide] = [20, 24];
	const rows = Array.from({ length: steps + 1 }, (_, k) => {
		const t = k / steps;
		const rest = middle + (low - middle) * t;
		return Array.from({ length: wide + 1 }, (_, i) => {
			const across = i / wide;
			const turn = (across * 2 - 1) * (1.02 - 0.1 * t);
			const wave = 0.004 * t * Math.sin(across * 28.8);
			const p = torso.at(turn, rest, 0.0125 + 0.007 * t + wave);
			return cloth.strip(
				p,
				"lapel",
				across,
				parts.apron + (1 - parts.apron) * t,
				// (As the kimono under it, or that would come out before it at each step.)
				rest < 0.95 ? "wrap" : "torso",
			);
		});
	});
	for (let k = 0; k < steps; k++)
		cloth.band(rows[k]!, rows[k + 1]!, (i) =>
			add(cloth.point(rows[k]![i]!), [0, 0, -0.1]),
		);
	const into = (p: V3): V3 => add(p, unit([p[0] * 2, 0, p[2]]), -0.005);
	cloth.fold(rows.at(-1)!, into, () => [0, 1, 0]);
	for (const [i, way] of [
		[0, 1],
		[wide, -1],
	] as const)
		cloth.fold(
			rows.map((row) => row[i]!),
			into,
			() => [way, 0, 0],
		);
}

/** Sews on what belongs to a kimono. Tucked into something, it has that round the waist instead of a sash. */
export function crossedOver(
	cloth: Cloth,
	fit: Fit,
	kind: Kind,
	cut: TopCut,
	torso: Torso,
) {
	collarBand(cloth, fit, cut, torso);
	if (cut.waist === undefined || cut.hem > cut.waist - 0.1) return;
	if (kind.details.includes("apron")) apron(cloth, cut, torso);
	sash(cloth, cut, torso);
}
