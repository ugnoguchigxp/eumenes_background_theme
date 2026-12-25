/** What stands or lies round the neck and down the front: collars, lapels and hoods. */
import {
	add,
	along,
	clamp,
	type Fit,
	mix,
	reach,
	section,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { Collar, TopCut } from "./wear-kind";
import { hasLapels, lapelled } from "./wear-lapel";
import type { Cloth, Strip } from "./wear-mesh";
import type { Torso } from "./wear-torso";

/** The neck loop as places, and the upright line the neck goes round. */
function neckOf(cloth: Cloth, torso: Torso, fine = false) {
	const own = torso.neck.map((v) => cloth.point(v));
	const loop = fine
		? own.flatMap((p, i) =>
				i + 1 < own.length ? [p, mix(p, own[i + 1]!, 0.5)] : [p],
			)
		: own;
	const n = loop.length;
	const zs = loop.map((p) => p[2]);
	const zc = (Math.min(...zs) + Math.max(...zs)) / 2;
	const around = loop.map((p, i) => ({
		p,
		/** 1 ahead, -1 behind. */
		ahead: (p[2] - zc) / (Math.hypot(p[0], p[2] - zc) || 1),
		/** 0 in the middle of the front, 1 in the middle of the back. */
		far: Math.min(i, n - 1 - i) / ((n - 1) / 2),
		side: i < n / 2 ? 1 : -1,
	}));
	const out = (p: V3, much: number, up: number): V3 => {
		const way = unit([p[0], 0, p[2] - zc]);
		return [p[0] + way[0] * much, p[1] + up, p[2] + way[2] * much];
	};
	return { around, zc, out, low: Math.max(...loop.map((p) => p[1])) };
}
/**
 * Pushes a line round the neck out to where it is `by` off what the cloud holds within `wide` of the
 * middle: its corners lie at many heights, so the cloud is cut at some between the lowest and the highest.
 */
function off(
	fit: Fit,
	zc: number,
	line: V3[],
	by: number,
	wide: number,
	/** Pulls in as well what stands further off: the neck leans, and a knitted collar with it. */
	near = false,
) {
	const ys = line.map((p) => p[1]);
	const [from, to] = [Math.min(...ys), Math.max(...ys)];
	const steps = 6;
	const cuts = Array.from({ length: steps + 1 }, (_, i) =>
		section(
			fit.cloud.torso,
			[0, from + ((to - from) * i) / steps, zc],
			[0, 1, 0],
			[1, 0, 0],
			[0, 0, 1],
			0.01,
			(x) => Math.abs(x) < wide,
		),
	);
	return line.map((p): V3 => {
		const [dx, dz] = [p[0], p[2] - zc];
		const far = Math.hypot(dx, dz) || 1;
		const at = ((p[1] - from) / (to - from || 1)) * steps;
		const least = Math.max(
			...[Math.floor(at), Math.ceil(at)].map((i) =>
				reach(cuts[i]!, dx / far, dz / far),
			),
		);
		const more = Math.max(near && least > 0.03 ? 0 : 1, (least + by) / far);
		return [dx * more, p[1], zc + dz * more];
	});
}
/** A place pushed sideways, more the nearer the middle of the front it is. */
const parted = (p: V3, side: number, much: number): V3 => [
	p[0] + side * much,
	p[1],
	p[2],
];

/**
 * Rows of places from the neckline on, each sewn to the one before and mapped across a strip,
 * with an underside, for what is seen from below or past the neck.
 */
function sewn(
	cloth: Cloth,
	rows: [across: number, places: V3[]][],
	inside: V3,
	strip: Strip,
) {
	const side = (under: boolean) => {
		const made = rows.map(([across, places]) =>
			places.map((p, i) => {
				const at = under ? add(p, unit(sub(inside, p)), 0.0009) : p;
				const v = cloth.strip(
					at,
					strip,
					across,
					i / (places.length - 1),
					"neck",
				);
				// The line round the upper side does for both.
				if (under) cloth.line[v] = 0;
				return v;
			}),
		);
		for (let r = 0; r + 1 < made.length; r++)
			cloth.band(
				made[r]!,
				made[r + 1]!,
				under
					? (i) =>
							sub(
								add(cloth.point(made[r]![i]!), cloth.point(made[r]![i]!)),
								inside,
							)
					: inside,
			);
		return made;
	};
	side(true);
	return side(false);
}

interface Flaps {
	/** How high it stands behind, and how broad it lies over the shoulders and the back. */
	stand: number;
	broad: number;
	/** Half the opening between its two ends. */
	gap: number;
	/** Where its points come to on the chest: aside, and the height, both in metres. */
	tip: [x: number, y: number];
	/** How far off the chest the flaps lie. */
	off: number;
	/** Kept inside the opening of what is worn over it. */
	close: boolean;
	/** How far from the middle of the front it begins, of the way to the middle of the back. */
	from: number;
}
/**
 * A collar that stands behind, turns over, and lies on the chest in two points. Cut across, it goes
 * from the neckline up its inner side, over the crest, down to its edge and back under: it is closed
 * at its ends, so that nobody looks into it.
 */
function turnedOver(cloth: Cloth, torso: Torso, more: Flaps) {
	const { stand, broad, gap, tip, off, close, from } = more;
	const { around: whole, zc, out } = neckOf(cloth, torso, true);
	const last = whole.length - 1;
	/** The neckline from where the collar begins on it, in as many places. */
	const around = whole.map((own, i) => {
		const near = Math.min(i, last - i);
		const to = from * (1 - near / (last / 2)) ** 2 * (last / 2) + near;
		const k = Math.floor(to);
		const [a, b] = [k, k + 1].map(
			(n) => whole[i <= last / 2 ? n : last - n] ?? own,
		) as [typeof own, typeof own];
		const p = mix(a.p, b.p, to - k);
		return {
			p,
			ahead: (p[2] - zc) / (Math.hypot(p[0], p[2] - zc) || 1),
			far: near / (last / 2),
			side: own.side,
		};
	});
	/** The place beside the neck, where the shoulder begins. */
	const end = around.reduce((a, b) => (b.p[0] > a.p[0] + 1e-4 ? b : a));
	const laid = (p: V3, over: number): V3 => {
		const top = torso.above(p[0], p[2]);
		return top === undefined ? p : [p[0], Math.max(p[1], top + over), p[2]];
	};
	// What is worn over a shirt stands off its chest, but hardly off its shoulders.
	const over = close ? 0.002 : Math.min(off - 0.001, 0.019);
	/** How far out it lies on the shoulders: under a jacket it keeps to the neck. */
	const reach = close ? 0.6 : 0.85;
	/** 0 at the points, 1 from the shoulders on. */
	const t = (far: number) => clamp(far / end.far);
	/** Where the edge is at a place round the neck: on the chest it runs straight from its point up. */
	const edgeAt = (i: number): V3 => {
		const { p, ahead, far, side } = around[i]!;
		const flat = laid(
			out(p, broad * reach * (1 - 0.35 * clamp(-ahead)), -broad * 0.9),
			over,
		);
		const s = t(far);
		if (s >= 1) {
			if (ahead > -0.3) return flat;
			const back = torso.back(flat[0], flat[1], over);
			return [flat[0], flat[1], Math.min(flat[2], back[2])];
		}
		const beyond = laid(out(end.p, broad * reach, -broad * 0.9), over);
		const x = tip[0] + (Math.abs(beyond[0]) - tip[0]) * s;
		const y = tip[1] + (beyond[1] - tip[1]) * s;
		const on = torso.front(side * x, y, off);
		return mix(on, flat, clamp((s - 0.7) / 0.3) ** 2);
	};
	const places = around.map(({ p, far, side, ahead }, i) => {
		const front = clamp((ahead + 0.25) / 0.85);
		const apart = gap * clamp(1 - far * 5);
		const root = parted(out(p, -0.001, -0.004), side, apart);
		// What is worn over a shirt stands outside of its collar.
		const wide = torso.edges ? 0.007 : 0.002;
		const crest = parted(out(p, wide, stand * (1 - 0.7 * front)), side, apart);
		// Beside an open front the cloth stands further out than the neckline itself.
		if (torso.edges && t(far) < 1)
			crest[2] = Math.max(crest[2], torso.front(crest[0], crest[1], off)[2]);
		const edge = edgeAt(i);
		/** On its upper side, on the way from the crest to the edge. */
		const between = (way: number): V3 => {
			const at = mix(crest, edge, way);
			if (t(far) >= 1) return laid(out(at, 0.002, 0.004), over + 0.003);
			const on = torso.front(at[0], at[1], off + 0.003);
			return [at[0], at[1], Math.max(at[2], on[2])];
		};
		return [
			root,
			crest,
			between(0.1),
			between(0.25),
			between(0.6),
			edge,
			mix(edge, root, 0.35),
		];
	});
	const across = [0, 0.12, 0.2, 0.35, 0.65, 1, 1];
	const rows = across.map((_, r) => places.map((cut) => cut[r]!));
	/** Which way the upper side looks at a place round the neck: ahead, up or back. */
	const outward = (i: number): V3 => {
		const { ahead, side } = around[i]!;
		const aside = 1 - Math.abs(ahead);
		return unit([side * 0.4 * aside, 0.3 + aside, ahead]);
	};
	const made = rows.map((row, r) =>
		row.map((p, i) =>
			cloth.strip(p, "collar", across[r]!, i / (row.length - 1), "neck"),
		),
	);
	const behind = (r: number, i: number, way: V3, much: number) =>
		add(cloth.point(made[r]![i]!), way, much);
	// Its inner side looks at the neck, the rest away from the body, and the underside onto it.
	cloth.band(made[0]!, made[1]!, (i) => {
		const [x, , z] = rows[0]![i]!;
		return behind(0, i, unit([x, 0, z - zc]), 1);
	});
	for (const r of [1, 2, 3, 4])
		cloth.band(made[r]!, made[r + 1]!, (i) => behind(r, i, outward(i), -1));
	cloth.band(made[5]!, made[6]!, (i) => behind(5, i, outward(i), 1));
	for (const [end, next] of [
		[0, 1],
		[last, last - 1],
	] as const) {
		const [root, crest, near, upper, half, edge, under] = made.map(
			(row) => row[end]!,
		) as [number, number, number, number, number, number, number];
		cloth.band(
			[root, crest, near, upper, half],
			[under, under, under, under, edge],
			() => mix(rows[1]![next]!, rows[5]![next]!, 0.5),
		);
	}
}

/** A band standing round the neck: a ribbed edge, a stand collar or a high knitted one. */
function standing(
	cloth: Cloth,
	fit: Fit,
	torso: Torso,
	high: number,
	more: {
		out?: number;
		over?: number;
		gap?: number;
		drop?: number;
		/** Of the strip's breadth: a narrow band shows its edge only, or its lines would be hairs. */
		much?: number;
	},
) {
	const { around, zc, out, low } = neckOf(cloth, torso, high > 0.02);
	const apart = (p: V3, side: number, far: number) =>
		parted(p, side, (more.gap ?? 0) * clamp(1 - far * 5));
	// A high collar stands round the throat, not on the neckline's lower dip.
	const throat = low - (more.drop ?? 0.012);
	const top = around.map(({ p, ahead, far, side }): V3 => {
		const lifted = out(p, -(more.out ?? 0.004), high);
		if (high > 0.02)
			lifted[1] = Math.max(
				lifted[1],
				throat + high - 0.012 * Math.max(0, ahead),
			);
		if (more.over) {
			const [chin, nape] = fit.hides as [number, number];
			const t = clamp((ahead - 0.35) / 0.6);
			lifted[1] = Math.max(
				lifted[1],
				0.009 + nape + (chin - nape) * t * t * (3 - 2 * t),
			);
		}
		return apart(lifted, side, far);
	});
	const root = around.map(({ p, far, side }) =>
		apart(out(p, 0.0015, -0.002), side, far),
	);
	/** Between its neighbours, without the ends, that nothing on the way round makes a corner. */
	const even = (line: V3[]) =>
		line.map((p, i) => {
			const [a, b] = [line[i - 1], line[i + 1]];
			return a && b ? mix(p, mix(a, b, 0.5), 0.6) : p;
		});
	const clear = (line: V3[]) =>
		off(fit, zc, line, high > 0.02 ? 0.004 : 0.003, 0.09);
	const round = more.over
		? clear(even(even(off(fit, zc, even(even(top)), 0.005, 0.075, true))))
		: clear(top);
	const middle = clear(root.map((p, i) => mix(p, round[i]!, 0.5)));
	const rows: [number, V3[]][] = [
		[0, root],
		[0.3, middle],
		[0.6, round],
	];
	if (more.over) {
		rows.push([0.75, round.map((p) => out(p, 0.007, 0.001))]);
		// What is turned over ends on the outside of what stands.
		const edge = round.map((p, i) => {
			const t = clamp(1 - more.over! / Math.max(1e-3, p[1] - root[i]![1])) * 2;
			const on =
				t > 1 ? mix(middle[i]!, p, t - 1) : mix(root[i]!, middle[i]!, t);
			return out(on, 0.01, 0);
		});
		rows.push([1, edge]);
	} else rows.push([1, round.map((p) => out(p, -0.003, -0.004))]);
	const { much = 1 } = more;
	sewn(
		cloth,
		rows.map(([across, line]) => [1 - (1 - across) * much, line]),
		[0, low, zc],
		"collar",
	);
}

/** A line with its corners eased, its ends where they were. */
function softened(line: V3[]) {
	let out = line;
	for (let pass = 0; pass < 3; pass++)
		out = out.map((p, i) =>
			i && i < out.length - 1
				? mix(p, mix(out[i - 1]!, out[i + 1]!, 0.5), 0.6)
				: p,
		);
	return out;
}

/**
 * A hood let down: a soft roll from the neck onto the chest, and its bag on the back. Under a jacket
 * it comes out over that one's collar.
 */
function hood(cloth: Cloth, fit: Fit, torso: Torso, under: boolean) {
	const past = under ? 0.024 : 0;
	const { around, zc, out, low } = neckOf(cloth, torso, true);
	const places = around.map(({ p, ahead, far, side }) => {
		// Narrow on the whole front, where the two sides meet, or it reads as a shirt's collar;
		// broadest on the shoulders.
		const t = clamp((far - 0.2) / 0.32);
		const wide = 0.017 + 0.123 * t * t * (3 - 2 * t);
		const front = clamp((ahead + 0.3) / 0.9);
		const root = parted(
			out(p, 0.001, 0.004 * far),
			side,
			0.0008 * clamp(1 - far * 6),
		);
		// Seen from the front its edge sweeps from under the point of the V up onto the shoulder.
		const s = clamp(far / 0.44);
		const onChest = torso.front(
			side * 0.142 * s ** 0.8 * fit.broad,
			fit.collar(1.362 + 0.07 * s ** 1.7),
			0.008 + past * 1.2,
		);
		const behind = out(p, wide * 0.9 + past, -wide * 0.45 + past * 0.8);
		const edge = mix(behind, onChest, front);
		// A thick soft roll, standing highest beside and behind the neck.
		const rises = clamp((far - 0.12) / 0.6);
		const high = 0.014 + 0.092 * rises * rises * (3 - 2 * rises);
		const crest = out(
			mix(root, edge, 0.34),
			0.026 + 0.012 * clamp(far * 2) + past * 0.6,
			high + past * 0.4,
		);
		if (front > 0.5) crest[2] += 0.008;
		// Round in section: it rises from the neck and rolls over onto the shoulder.
		const rise = out(mix(root, crest, 0.55), -0.002, high * 0.22);
		const fall = out(
			mix(crest, edge, 0.45),
			0.012 + past * 0.5,
			0.012 * (1 - front * 0.4) + past * 0.4,
		);
		return { root, rise, crest, fall, edge };
	});
	const row = (name: "root" | "rise" | "crest" | "fall" | "edge") =>
		softened(places.map((q) => q[name]));
	const edge = row("edge");
	sewn(
		cloth,
		[
			[0, row("root")],
			[0.25, row("rise")],
			[0.45, row("crest")],
			[0.7, row("fall")],
			[1, edge],
			[1, edge.map((p) => mix(p, [0, p[1], zc], 0.07))],
		],
		[0, low - 0.08, zc - 0.02],
		"collar",
	);
	// The bag behind, from the back half of the neckline down.
	// By their place in the row: as many for every body.
	const back = around.filter(({ far }) => far > 0.54).map(({ p }) => p);
	const rest = [1.45, 1.4, 1.33, 1.26, 1.215];
	const bulge = [0.05, 0.072, 0.068, 0.046, 0.008];
	const widen = [1.2, 1.8, 1.75, 1.3, 0.5];
	const rows = rest.map((y, r) =>
		back.map((p, k): V3 => {
			const s = (k / (back.length - 1)) * 2 - 1;
			const centre = 1 - s * s;
			const x = p[0] * widen[r]!;
			const height = fit.y(y - 0.045 * centre * clamp((r - 1) / 3));
			const surface = r ? torso.at(Math.PI - x / 0.13, y, 0)[2] : p[2];
			const z = surface - (bulge[r]! + past) * (0.55 + 0.45 * centre);
			return [x, height, r ? z : p[2] - 0.045];
		}),
	);
	rows.unshift(back.map((p) => out(p, 0.008, 0.015)));
	const made = sewn(
		cloth,
		rows.map((row, r) => [r / (rows.length - 1), row]),
		[0, fit.y(1.35), zc + 0.1],
		"collar",
	);
	for (const side of [0, back.length - 1]) {
		const edge = made.map((line) => line[side]!);
		cloth.fold(
			edge,
			(p) => add(p, unit(sub([0, p[1], zc], p)), 0.02),
			() => [side ? -1 : 1, 0, 0],
		);
	}
}

/** `under`: something is worn over it, and it lies flat under that, or `out` over what has no collar. */
export function collar(
	cloth: Cloth,
	fit: Fit,
	cut: TopCut,
	torso: Torso,
	under: boolean | "out",
) {
	const kind: Collar = cut.collar;
	const out = under === "out" && kind === "shirt";
	const close = !!under && !out;
	const off = close ? 0.003 : out ? 0.042 : 0.01;
	const short = close ? 0.62 : 1;
	const flaps = (
		stand: number,
		broad: number,
		gap: number,
		x: number,
		rest: number,
		from = 0,
	) =>
		turnedOver(cloth, torso, {
			stand,
			broad: broad * short,
			gap,
			tip: [
				(x * short + (cut.open ? along(cut.open, rest) : 0)) * fit.broad,
				fit.collar(close ? rest + 0.02 : rest),
			],
			off,
			close,
			from,
		});
	if (kind === "shirt" && cut.open) flaps(0.018, 0.038, 0.004, 0.068, 1.385);
	if (kind === "shirt" && !cut.open)
		if (cut.neck === "unbuttoned")
			flaps(0.021, 0.034, 0.002, 0.068, 1.405, 0.2);
		else flaps(0.024, 0.038, 0.006, 0.05, 1.375);
	if (kind === "open") flaps(0.014, 0.04, 0.02, 0.058, 1.33);
	if (kind === "band")
		standing(cloth, fit, torso, 0.026, { gap: 0.007, out: 0.003 });
	if (kind === "stand")
		standing(cloth, fit, torso, 0.046, { gap: 0.006, out: 0.002 });
	if (kind === "turtle")
		standing(cloth, fit, torso, 0.064, { over: 0.028, out: 0.006, drop: 0.02 });
	if (kind === "rib")
		standing(cloth, fit, torso, 0.009, { out: 0.006, much: 0.3 });
	if (kind === "hood") hood(cloth, fit, torso, close);
	if (hasLapels(cut)) lapelled(cloth, fit, cut, torso);
}
