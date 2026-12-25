/** Trousers and skirts: rings round the hips, and below them one tube a leg or one for both. */
import {
	add,
	along,
	clamp,
	type Fit,
	reach,
	section,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { BottomCut } from "./wear-kind";
import { type Chart, charts, type Cloth, KNEE, type Patch } from "./wear-mesh";

/** Where on the middling body the two legs part. */
export const split = 0.815;
const around = 48;
/** How wide the pictures are, all round the hips and round a leg. */
export const hipsRound = 0.96;
export const legRound = 0.56;

/** The body cut level at a height of the middling body: its outline and the middle of it. */
function level(fit: Fit, rest: number) {
	const y = fit.y(rest);
	const poly = section(
		fit.cloud.torso,
		[0, y, 0],
		[0, 1, 0],
		[1, 0, 0],
		[0, 0, 1],
		0.022,
	);
	const zs = poly.map((p) => p[1]);
	const zc = (Math.min(...zs) + Math.max(...zs)) / 2;
	return {
		rest,
		y,
		zc,
		poly: poly.map(([x, z]) => [x, z - zc] as [number, number]),
	};
}
const stepped = (from: number, to: number, step: number) => {
	const count = Math.max(1, Math.ceil((from - to) / step));
	return Array.from(
		{ length: count + 1 },
		(_, i) => from + ((to - from) * i) / count,
	);
};

interface Hips {
	/** The top ring, from the middle of the back round the right, the front and the left. */
	waist: number[];
	/** The garment's surface round the hips: `turn` 0 ahead, half round at the back. */
	at: (turn: number, y: number, out?: number) => V3;
}
/** Rings of one height after another, hanging from the widest above, made into a surface. */
function ringed(
	cloth: Cloth,
	fit: Fit,
	heights: number[],
	columns: number,
	chart: Chart,
	radius: (r: number, i: number, k: number) => number,
	part: "torso" | "skirt" | "short",
): Hips & { rows: number[][] } {
	const cuts = heights.map((rest) => level(fit, rest));
	const turn = (i: number) => -Math.PI + (i * 2 * Math.PI) / columns;
	const radii = cuts.map((cut, k) =>
		Array.from({ length: columns }, (_, i) =>
			radius(reach(cut.poly, Math.sin(turn(i)), Math.cos(turn(i))), i, k),
		),
	);
	const rows = cuts.map((cut, k) => {
		const row = radii[k]!.map((r, i) =>
			cloth.add(
				[r * Math.sin(turn(i)), cut.y, cut.zc + r * Math.cos(turn(i))],
				chart,
				(turn(i) / (2 * Math.PI)) * hipsRound,
				cut.rest,
				part,
			),
		);
		row.push(cloth.again(row[0]!, chart, hipsRound / 2, cut.rest));
		return row;
	});
	for (let k = 0; k + 1 < rows.length; k++)
		cloth.band(rows[k]!, rows[k + 1]!, [0, cuts[k]!.y, cuts[k]!.zc]);
	const at = (angle: number, rest: number, out = 0): V3 => {
		let k = 0;
		while (k < cuts.length - 2 && cuts[k + 1]!.rest > rest) k++;
		const [a, b] = [cuts[k]!, cuts[k + 1]!];
		const t = clamp((a.rest - rest) / (a.rest - b.rest));
		const spot =
			((Math.atan2(Math.sin(angle), Math.cos(angle)) + Math.PI) /
				(2 * Math.PI)) *
			columns;
		const i = Math.floor(spot) % columns;
		const f = spot - Math.floor(spot);
		const of = (row: number[]) =>
			row[i]! + (row[(i + 1) % columns]! - row[i]!) * f;
		const r = of(radii[k]!) * (1 - t) + of(radii[k + 1]!) * t + out;
		const zc = a.zc + (b.zc - a.zc) * t;
		return [
			r * Math.sin(angle),
			a.y + (b.y - a.y) * t,
			zc + r * Math.cos(angle),
		];
	};
	return { rows, waist: rows[0]!, at };
}

export function skirt(cloth: Cloth, fit: Fit, cut: BottomCut): Hips {
	const columns = cut.pleats ? cut.pleats * 4 : around;
	const heights = [cut.top, cut.top - 0.035, ...stepped(0.97, cut.hem, 0.052)];
	let above: number[] = [];
	let last = cut.top;
	const out = ringed(
		cloth,
		fit,
		heights,
		columns,
		charts.body,
		(r, i, k) => {
			const rest = heights[k]!;
			const eased = r + cut.ease + 0.012 * clamp((cut.top - rest) / 0.2);
			const hung = k
				? Math.max(eased, above[i]! + (cut.flare ?? 0) * (last - rest))
				: eased;
			above[i] = hung;
			if (i === columns - 1) last = rest;
			if (!cut.pleats) return hung;
			const deep = 0.02 * clamp((cut.top - 0.03 - rest) / 0.22);
			return hung + deep * ([0, 0.45, 1, 0.1][i % 4]! - 0.3);
		},
		cut.hem > KNEE ? "short" : "skirt",
	);
	above = [];
	const hem = out.rows.at(-1)!;
	cloth.hemmed(hem, (p) => [0, p[1], 0], [0, 1, 0]);
	return out;
}

interface Station {
	rest: number;
	/** Off the skin here. */
	ease: number;
	/** How far this ring takes on the straight line from knee to hem. */
	straight: number;
	/** So far off the ankle, whatever the leg does. */
	tight?: number;
	more?: number;
	/** The whole ring to the outside: cloth that slumps does not hang straight. */
	sway?: number;
}
/** Where the rings of a leg stand, and what its end makes of the last ones. */
function legStations(cut: BottomCut, ribbed: boolean, turned: boolean) {
	const eases: [number, number][] = [
		[0, cut.end!],
		[cut.hem, cut.end!],
		[KNEE, cut.knee!],
		[0.72, cut.ease],
		[1, cut.ease],
	];
	const easeAt = (rest: number) => along(eases, rest);
	// Long and wide enough, it lies on the shoe.
	const broken = !!cut.stacked;
	const heights = [0.765, 0.715, 0.655, 0.59, 0.53, 0.485, 0.445, 0.395]
		.concat([0.335, 0.265, 0.195, 0.14])
		.filter((y) => y > cut.hem + (ribbed || turned || broken ? 0.09 : 0.035));
	// Soft and wide cloth swings from side to side on its way down to the shoe.
	const soft = cut.hem < 0.12 && cut.end! < 0.07 ? clamp(cut.knee! / 0.04) : 0;
	const out: Station[] = heights.map((rest) => ({
		rest,
		ease: easeAt(rest),
		// A wide leg falls straight from the hip.
		straight:
			cut.end! > 0.075 && cut.hem < 0.4
				? clamp((split - rest) / 0.1)
				: clamp((KNEE + 0.04 - rest) / 0.08),
		...(rest < 0.5 ? { sway: soft * 0.007 * Math.sin(rest * 38) } : {}),
	}));
	const low = (rest: number, more?: Partial<Station>) =>
		out.push({ rest, ease: easeAt(rest), straight: 1, ...more });
	if (ribbed) {
		// The cloth sags over what holds it.
		low(cut.hem + 0.085, { more: 0.012, sway: -0.005 * soft });
		low(cut.hem + 0.046, { more: 0.022, sway: 0.006 * soft });
		low(cut.hem + 0.024, { more: 0.012, sway: 0.003 * soft });
		low(cut.hem + 0.02, { tight: 0.018 });
		low(cut.hem, { tight: 0.016 });
	} else if (turned) {
		low(cut.hem + 0.058);
		low(cut.hem + 0.05, { more: 0.008 });
		low(cut.hem, { more: 0.008 });
	} else if (broken) {
		// It sags and stacks there.
		low(cut.hem + 0.078, { more: 0.004, sway: -0.006 * soft });
		low(cut.hem + 0.052, { more: 0.014, sway: 0.004 * soft });
		low(cut.hem + 0.032, { more: 0.003, sway: 0.007 * soft });
		low(cut.hem + 0.014, { more: 0.012, sway: -0.003 * soft });
		low(cut.hem, { more: 0.006, sway: -0.004 * soft });
	} else {
		low(cut.hem + 0.022);
		low(cut.hem);
	}
	return cut.booted ? out.filter(({ rest }) => rest > 0.33) : out;
}

/** How far ahead an outline comes there, 0 where it does not reach. */
function foremost(poly: [number, number][], x: number) {
	let far = 0;
	for (const [i, [bx, bz]] of poly.entries()) {
		const [ax, az] = poly.at(i - 1)!;
		if ((ax - x) * (bx - x) > 0 || ax === bx) continue;
		far = Math.max(far, az + ((bz - az) * (x - ax)) / (bx - ax));
	}
	return far;
}

/** Where the middle of a leg is at a height. */
function legAxis(fit: Fit, g: 1 | -1) {
	const side = g > 0 ? "left" : "right";
	const points = ["foot", "knee", "leg"].map((n) =>
		fit.joint(`${side}_${n}`),
	) as V3[];
	const xs = points.map((p): [number, number] => [p[1], p[0]]);
	const zs = points.map((p): [number, number] => [p[1], p[2]]);
	return (y: number): V3 => [along(xs, y), y, along(zs, y)];
}

/** One leg below the parting: from half the last ring round the hips and the crotch. */
function leg(
	cloth: Cloth,
	fit: Fit,
	cut: BottomCut,
	top: number[],
	g: 1 | -1,
	stations: Station[],
	/** Whether both legs have the same side of the picture ahead. */
	alike: boolean,
) {
	const axis = legAxis(fit, g);
	const part = g > 0 ? "legL" : "legR";
	const n = top.length;
	const startY = fit.y(split);
	const centre = axis(startY);
	const raw = top.map((v) => {
		const p = cloth.point(v);
		return Math.atan2(g * (p[0] - centre[0]), p[2] - centre[2]);
	});
	let last = -Math.PI;
	const angle = raw.map((a, i) => {
		let to = a;
		while (to < last - Math.PI / 2) to += 2 * Math.PI;
		while (to > last + Math.PI * 1.5) to -= 2 * Math.PI;
		last = i ? Math.max(to, last + 0.05) : to;
		return last;
	});
	const even = angle.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / n);
	const turned = g < 0 && !alike ? -1 : 1;
	const c = even.map(
		(a) => (turned * ((a - Math.PI / 2) * legRound)) / (2 * Math.PI),
	);
	const cloud = fit.cloud.torso;
	const outline = (rest: number) => {
		const y = fit.y(rest);
		const o = axis(y);
		const poly = section(
			cloud,
			o,
			[0, 1, 0],
			[1, 0, 0],
			[0, 0, 1],
			0.022,
			(x) => x * g > 0.004,
		);
		return {
			o,
			bare: even.map((a) => reach(poly, g * Math.sin(a), Math.cos(a))),
			poly,
		};
	};
	const [knee, ankle] = [outline(0.465), outline(0.1)];
	const shorts = cut.hem > 0.3;
	const thigh = outline(0.7);
	/** Short legs hang from the thickest of the thigh, and stand off the leg below. */
	const hung: number[] = [];
	const radius = (st: Station) => {
		const own = outline(st.rest);
		// Short legs stand off strong thighs, which would else press through where they meet.
		const mean = own.bare.reduce((a, b) => a + b, 0) / n;
		const strong = shorts ? 0.006 * clamp((mean - 0.08) / 0.03) : 0;
		return own.bare.map((bare, i) => {
			if (st.tight !== undefined) return ankle.bare[i]! + st.tight;
			if (cut.booted && st.rest < 0.42) return bare + 0.002;
			// Below the ankle the body is the foot, which the leg stands over.
			let r =
				(st.rest < 0.09 ? Math.min(bare, ankle.bare[i]!) : bare) +
				st.ease +
				strong;
			if (!shorts) {
				const atKnee = Math.max(
					knee.bare[i]! + cut.knee!,
					cut.knee! > 0.02 ? (thigh.bare[i]! + cut.ease) * 0.84 : 0,
				);
				const atEnd = ankle.bare[i]! + cut.end!;
				const t = clamp((0.465 - st.rest) / (0.465 - cut.hem));
				const line =
					st.rest > 0.465
						? atKnee +
							(thigh.bare[i]! + cut.ease - atKnee) *
								clamp((st.rest - 0.465) / 0.235)
						: atKnee + (atEnd - atKnee) * t;
				r = Math.max(
					(st.rest < 0.09 ? 0 : bare) + Math.min(st.ease, 0.005),
					r + (line - r) * st.straight,
				);
				if (st.rest < 0.2) r = Math.max(r, ankle.bare[i]! + 0.017);
			}
			if (shorts) {
				r = Math.max(r, (hung[i] ?? 0) * 0.965);
				hung[i] = r;
			}
			return r + (st.more ?? 0);
		});
	};
	const ring = (st: Station, depth: number, lift: number) => {
		const radii = radius(st);
		const own = outline(st.rest);
		const { o } = own;
		const turn = clamp(depth / 0.22);
		// A leg wider than there is room for beside the other stands out to its own side.
		const widest = radii.reduce((a, b) => a + b, 0) / n;
		const aside =
			Math.max(0, widest - Math.abs(o[0]) - 0.004) *
			0.75 *
			clamp((0.78 - st.rest) / 0.26);
		// The first of the ring is its inner side: short legs reach as far there as the thigh does.
		// The legs of a wide pair lap over each other in the middle, but only over the knee: from there
		// down a gap opens, or the two would be taken for a skirt.
		const wide = cut.end! > 0.075;
		const lap =
			-0.016 +
			0.026 * clamp((0.78 - st.rest) / 0.2) +
			0.012 * clamp((0.56 - st.rest) / (0.56 - cut.hem)) +
			// So far the legs come together from the stance that it is cut on to where people stand.
			0.1 * (1 - st.rest / 0.84);
		const room = shorts || wide ? Math.max(0.097, radii[0]!) : 0.097;
		// Next to the fork they lap over each other, or it would open there when they stand apart.
		const shut =
			0.013 * clamp((0.805 - st.rest) / 0.03) * clamp((st.rest - 0.58) / 0.14);
		const inner =
			Math.max(wide ? lap : shorts ? -0.004 : 0.0005, Math.abs(o[0]) - room) -
			shut * (wide ? 1.8 : 1);
		// Loose cloth goes straight across from one leg to the other: before and behind it is flat as far
		// as the middle, and does not follow the round of the thigh in between them.
		// Of a wide pair that is so all the way down.
		const flat = Math.max(
			clamp((st.rest - 0.52) / 0.2) * clamp((cut.ease - 0.004) / 0.012),
			cut.end! > 0.075 ? 1 : 0,
		);
		const points = angle.map((a, i): V3 => {
			const at = a + (even[i]! - a) * turn;
			const [sin, cos] = [Math.sin(at), Math.cos(at)];
			const x = o[0] + g * (aside + (st.sway ?? 0) + radii[i]! * sin);
			const deep =
				sin < 0
					? cos + (Math.sign(cos) * Math.abs(cos) ** 0.35 * 0.96 - cos) * flat
					: cos;
			const across = g * Math.max(inner, g * x);
			// Thighs that press on short legs from within bulge out before them where the two meet.
			const thick =
				shorts && sin < 0.3 && cos > 0
					? foremost(own.poly, across - o[0]) + st.ease
					: -1;
			return [
				across,
				o[1] + lift * cos,
				o[2] + Math.max(radii[i]! * deep, thick),
			];
		});
		const row = points.map((p, i) =>
			cloth.add(p, charts.leg, c[i]!, st.rest, part),
		);
		angle.forEach((a, i) => {
			const at = a + (even[i]! - a) * turn;
			if (Math.sin(at) < 0 && Math.cos(at) > -0.05 && flat > 0)
				cloth.lit.set(row[i]!, [[0, 0, 1], 0.9 * flat]);
		});
		row.push(
			cloth.again(row[0]!, charts.leg, c[0]! + turned * legRound, st.rest),
		);
		return row;
	};
	const first = top.map((v, i) => cloth.again(v, charts.leg, c[i]!, split));
	first.push(
		cloth.again(top[0]!, charts.leg, c[0]! + turned * legRound, split),
	);
	let above = first;
	for (const st of stations) {
		// A long hem stands up over the shoe in front.
		const lift = shorts ? 0 : 0.013 * clamp(1 - (st.rest - cut.hem) / 0.07);
		const row = ring(st, split - st.rest, lift);
		cloth.band(above, row, axis(fit.y(st.rest) + 0.02));
		above = row;
	}
	const o = axis(fit.y(stations.at(-1)!.rest));
	cloth.hemmed(above, (p) => [o[0], p[1], o[2]], [0, 1, 0]);
}

export function trousers(
	cloth: Cloth,
	fit: Fit,
	cut: BottomCut,
	more: { ribbed: boolean; turned: boolean; striped: boolean },
): Hips {
	const heights = stepped(cut.top, split, 0.035);
	const above: number[] = [];
	const hips = ringed(
		cloth,
		fit,
		heights,
		around,
		charts.hips,
		(r, i, k) => {
			const waist = clamp((cut.top - heights[k]!) / 0.11);
			const eased = r + 0.006 + (cut.ease - 0.006) * waist;
			above[i] = k ? Math.max(eased, above[i]!) : eased;
			return eased + (above[i]! - eased) * 0.7;
		},
		"torso",
	);
	const ring = hips.rows.at(-1)!;
	// Over the parting the cloth curves in under the body: drawn, it goes straight down.
	for (const [k, row] of hips.rows.slice(-3).entries())
		for (const i of [-2, -1, 0, 1, 2]) {
			cloth.lit.set(row[around / 2 + i]!, [[i * 0.12, 0, 1], 0.4 + k * 0.25]);
			if (k) cloth.line[row[around / 2 + i]!] = 0;
		}
	const front = cloth.point(ring[around / 2]!);
	const back = cloth.point(ring[0]!);
	const low = fit.y(0.772) - 0.013;
	const under = [1, 2, 3, 4, 5].map((k) => {
		const t = k / 6;
		const y = front[1] + (low - front[1]) * Math.sin(Math.PI * t) ** 0.45;
		// In front it goes straight down, and only then through under the body.
		const through = t * t * (3 - 2 * t);
		const made = cloth.add(
			[0, y, front[2] + (back[2] - front[2]) * through],
			charts.hips,
			0,
			split,
			"torso",
		);
		// Between the legs it is no hollow: it is lit as the cloth before it is.
		if (k < 4) cloth.lit.set(made, [[0, 0, 1], 0.9]);
		// Nor is there an edge to draw.
		cloth.line[made] = 0;
		return made;
	});
	const stations = legStations(cut, more.ribbed, more.turned);
	const half = around / 2;
	// Front to back past the outside, then back to front under the body.
	const left = ring.slice(half, around).concat(ring[0]!, under.toReversed());
	const right = ring
		.slice(0, half + 1)
		.toReversed()
		.concat(under.toReversed());
	// The seam of a tube lies on its inner side.
	const turned = (list: number[]) => list.slice(-3).concat(list.slice(0, -3));
	leg(cloth, fit, cut, turned(left), 1, stations, more.striped);
	leg(cloth, fit, cut, turned(right), -1, stations, more.striped);
	return hips;
}

/**
 * A band round the waist with some thickness. It takes its colour from a patch, or else carries on
 * in the picture from where it lies.
 */
export function belt(
	cloth: Cloth,
	at: Hips["at"],
	top: number,
	more: { chart: Chart; patch?: Patch; deep?: number; out?: number },
) {
	const { chart, patch, deep = 0.034, out = 0.0055 } = more;
	const rows = [top + 0.004, top - deep].map((rest) => {
		const row = Array.from({ length: around }, (_, i) => {
			const turn = -Math.PI + (i * 2 * Math.PI) / around;
			const p = at(turn, rest, out);
			return patch
				? cloth.plain(p, patch, "torso")
				: cloth.add(
						p,
						chart,
						(turn / (2 * Math.PI)) * hipsRound,
						rest,
						"torso",
					);
		});
		row.push(row[0]!);
		return row;
	});
	cloth.band(rows[0]!, rows[1]!, (i) => {
		const p = cloth.point(rows[0]![i]!);
		return [0, p[1] - 0.015, 0];
	});
	const inward = (p: V3): V3 => add(p, unit(sub([0, p[1], 0], p)), 0.007);
	cloth.fold(rows[0]!, inward, () => [0, -1, 0]);
	cloth.fold(rows[1]!, inward, () => [0, 1, 0]);
}
