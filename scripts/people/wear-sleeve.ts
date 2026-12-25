/** Sleeves: rings that start as the armhole and go on round the arm to the wrist. */
import {
	add,
	clamp,
	dot,
	type Fit,
	type Points,
	mix,
	reach,
	section,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { TopCut } from "./wear-kind";
import { charts, type Cloth } from "./wear-mesh";

/** Upper arm and forearm of the middling body. */
const upper = 0.257;
const fore = 0.254;
/** How wide the picture of a sleeve is, all round. */
export const round = 0.36;

/** Where a sleeve ends, in metres from the shoulder along the middling arm. */
export const sleeveEnd = (sleeve: number) =>
	sleeve <= 1 ? upper * sleeve : upper + fore * (sleeve - 1) - 0.006;

/** Round the arm from its upper side: the middle of what hangs from a kimono's sleeve. */
const behind = -Math.PI / 2 - 0.2;

interface Ring {
	/** Along the middling arm. */
	s: number;
	/** Wider than the sleeve would be there, or so wide whatever it would be. */
	more?: number;
	tight?: number;
}
/** Where the rings stand, and what the cuff makes of the last ones. */
function stations(cut: TopCut): Ring[] {
	const end = sleeveEnd(cut.sleeve);
	const before = {
		plain: 0.012,
		rib: 0.046,
		shirt: 0.062,
		roll: 0.062,
		bell: 0.07,
		hanging: 0.012,
	}[cut.cuff ?? "plain"];
	// A short sleeve ends where the upper arm is thickest, and has a ring more there.
	const near =
		cut.sleeve < 1 ? 0.006 : /rib|roll/.test(cut.cuff!) ? 0.046 : 0.018;
	const out: Ring[] = [
		0.098, 0.12, 0.14, 0.19, 0.23, 0.258, 0.29, 0.335, 0.39, 0.44,
	]
		.filter((s) => s < end - before - near && (cut.sleeve < 1 || s !== 0.12))
		.map((s) => ({ s }));
	const last = end - before;
	if (cut.cuff === "rib") {
		// Loose cloth bags over the band.
		const bag = 0.004 + 0.012 * clamp((cut.sleeveEase! - 0.012) / 0.018);
		out.push(
			{ s: last - 0.03, more: bag * 0.6 },
			{ s: last - 0.002, more: bag },
			{ s: last + 0.013, more: bag * 0.5 },
			{ s: last + 0.018, tight: 0.009 },
			{ s: end, tight: 0.008 },
		);
	} else if (cut.cuff === "shirt")
		out.push(
			{ s: last - 0.006 },
			{ s: last + 0.004, tight: 0.013 },
			{ s: end, tight: 0.012 },
		);
	else if (cut.cuff === "roll")
		out.push(
			{ s: last - 0.03, more: 0.004 },
			{ s: last, more: 0.01 },
			{ s: last + 0.006, more: 0.016 },
			{ s: (last + end) / 2 + 0.004, more: 0.012 },
			{ s: end - 0.006, more: 0.017 },
			{ s: end, more: 0.013 },
		);
	else if (cut.cuff === "bell")
		out.push({ s: last, more: 0.003 }, { s: end, more: 0.02 });
	else out.push({ s: last }, { s: end });
	return out;
}

interface Arm {
	at: (s: number) => V3;
	/** The way along, and two ways across: up and out, and ahead. */
	frame: (s: number) => [V3, V3, V3];
	cloud: Points;
	/** A length along the middling arm, on this one. */
	here: (s: number) => number;
}
function armOf(fit: Fit, g: 1 | -1): Arm {
	const side = g > 0 ? "left" : "right";
	const [a, b, c] = ["arm", "elbow", "hand"].map((n) =>
		fit.joint(`${side}_${n}`),
	) as [V3, V3, V3];
	const long = [Math.hypot(...sub(b, a)), Math.hypot(...sub(c, b))] as const;
	const ways = [unit(sub(b, a)), unit(sub(c, b))] as const;
	const here = (s: number) =>
		s <= upper
			? (s / upper) * long[0]
			: long[0] + ((s - upper) / fore) * long[1];
	const at = (s: number) => {
		const d = here(s);
		return d <= long[0] ? add(a, ways[0], d) : add(b, ways[1], d - long[0]);
	};
	const frame = (s: number): [V3, V3, V3] => {
		const way = unit(mix(ways[0], ways[1], clamp((s - upper + 0.05) / 0.1)));
		const up = unit(add([0, 1, 0], way, -way[1]));
		const flat = add([0, 0, 1], way, -way[2]);
		return [way, up, unit(add(flat, up, -dot(flat, up)))];
	};
	return { at, frame, cloud: g > 0 ? fit.cloud.armL : fit.cloud.armR, here };
}

/** Round an armhole from under the arm, as angles round the upper arm that only grow. */
function turns(cloth: Cloth, arm: Arm, hole: number[]) {
	const centre = arm.at(0);
	const [, up, ahead] = arm.frame(0);
	const raw = hole.map((v) => {
		const d = sub(cloth.point(v), centre);
		return Math.atan2(dot(d, ahead), dot(d, up));
	});
	let low = 0;
	raw.forEach((a, i) => {
		if (Math.abs(a) > Math.abs(raw[low]!)) low = i;
	});
	const order = hole.map((_, i) => (low + i) % hole.length);
	let last = raw[low]! > 0 ? raw[low]! - 2 * Math.PI : raw[low]!;
	const out = order.map((i, n) => {
		let a = raw[i]!;
		while (a < last - Math.PI) a += 2 * Math.PI;
		while (a > last + Math.PI) a -= 2 * Math.PI;
		last = n ? Math.max(a, last + 0.06) : last;
		return last;
	});
	const span = out.at(-1)! - out[0]! + 0.12;
	const fit = Math.min(1, (2 * Math.PI) / span);
	return {
		ring: order.map((i) => hole[i]!),
		angle: out.map((a) => out[0]! + (a - out[0]!) * fit),
	};
}

export function sleeve(
	cloth: Cloth,
	fit: Fit,
	cut: TopCut,
	hole: number[],
	g: 1 | -1,
) {
	const arm = armOf(fit, g);
	const part = g > 0 ? "armL" : "armR";
	const { ring, angle } = turns(cloth, arm, hole);
	const n = ring.length;
	const even = angle.map((_, i) => angle[0]! + (i * 2 * Math.PI) / n);
	const c = even.map((_, i) => -round / 2 + (i * round) / n);
	const ease = cut.sleeveEase!;
	/** A tailored shoulder has its corner where the sleeve is set in; other sleeves fall round. */
	const set = cut.padded !== undefined;
	const sectionAt = (s: number) => {
		const [way, up, ahead] = arm.frame(s);
		return section(arm.cloud, arm.at(s), way, up, ahead, 0.022);
	};
	const thinnest = (s: number) => {
		const poly = sectionAt(s);
		return angle.map((a) => reach(poly, Math.cos(a), Math.sin(a)));
	};
	const around = (s: number, a: number, r: number) => {
		const [, up, ahead] = arm.frame(s);
		return add(add(arm.at(s), up, Math.cos(a) * r), ahead, Math.sin(a) * r);
	};
	// Cloth narrows toward the wrist: the more slowly the looser it is.
	const keep = set ? 0.86 : 0.86 + 0.09 * cut.loose;
	// What is not cut close hangs straight from the shoulder, and shows little of the arm in it.
	const hangs = clamp((ease - 0.008) / 0.012);
	const falls = (s: number) => 1 - (set ? 0.62 : 0.3) * (s - 0.14);
	// What hangs from the forearm of a kimono hangs behind it while the arm is down, and below it once it is bent.
	const wrist = sleeveEnd(cut.sleeve);
	const hung = (s: number, a: number) => {
		const down = clamp((s - 0.1) / (wrist - 0.16));
		const off = Math.atan2(Math.sin(a - behind), Math.cos(a - behind));
		return (
			(cut.pouch ?? 0) *
			down *
			down *
			(3 - 2 * down) *
			Math.exp(-((off / 0.55) ** 2))
		);
	};
	let above: number[] | undefined;
	let wide: number[] | undefined;
	const rings = stations(cut).map(({ s, more, tight }) => {
		const bare = thinnest(Math.min(s, upper + fore - 0.02));
		const turn = clamp(s / 0.24);
		let radius = bare.map((r, i) =>
			Math.max(
				r +
					ease *
						(1 - 0.35 * clamp((s - 0.12) / 0.3)) *
						(1 - 0.5 * hangs * clamp((0.2 - s) / 0.1)),
				above ? above[i]! * keep : 0,
				wide ? wide[i]! * falls(s) * hangs : 0,
			),
		);
		radius = radius.map(
			(r, i) => (r * 2 + radius[(i + 1) % n]! + radius.at(i - 1)!) / 4,
		);
		above = radius;
		if (s >= 0.13) wide ??= radius;
		const worn = radius.map((r, i) =>
			tight === undefined ? r + (more ?? 0) : bare[i]! + tight,
		);
		const angles = angle.map((a, i) => a + (even[i]! - a) * turn);
		return {
			s,
			points: angles.map((a, i) => around(s, a, worn[i]! + hung(s, a))),
		};
	});

	const closed = (points: V3[], v: number) => {
		const row = points.map((p, i) =>
			cloth.add(p, charts.sleeve, c[i]!, v, part),
		);
		row.push(cloth.again(row[0]!, charts.sleeve, round / 2, v));
		return row;
	};
	const first = ring.map((v, i) => cloth.again(v, charts.sleeve, c[i]!, 0));
	first.push(cloth.again(ring[0]!, charts.sleeve, round / 2, 0));
	// Between the armhole and the first round ring: the cap, bent round over the shoulder.
	const target = rings[0]!.points;
	const bent = ring.map((v, i) => {
		const from = cloth.point(v);
		const to = target[i]!;
		const corner: V3 = [to[0], from[1], (from[2] + to[2]) / 2];
		const top = Math.max(0, Math.cos(angle[i]!)) * (set ? 0.55 : 0.3);
		return { from, to, by: mix(mix(from, to, 0.5), corner, top) };
	});
	const cap = (
		[
			[0.26, 0.026],
			[0.5, 0.048],
			[0.76, 0.074],
		] as const
	).map(([t, s]) => {
		const least = thinnest(s);
		const [, up, ahead] = arm.frame(s);
		return {
			s,
			points: bent.map(({ from, to, by }, i) => {
				const p = mix(mix(from, by, t), mix(by, to, t), t);
				const d = sub(p, arm.at(s));
				const [x, y] = [dot(d, up), dot(d, ahead)];
				const long = Math.hypot(x, y) || 1;
				const out =
					Math.max(0, least[i]! + ease * (0.7 - 0.35 * hangs) - long) / long;
				return add(add(p, up, x * out), ahead, y * out);
			}),
		};
	});
	const all = [...cap, ...rings];
	// Rounded where it comes over the shoulder: an arm let down makes a corner of it else.
	for (let pass = 0; pass < (set ? 1 : 2); pass++)
		for (let k = 0; k <= cap.length; k++) {
			const before = k ? all[k - 1]!.points : ring.map((v) => cloth.point(v));
			const after = all[k + 1]!.points;
			all[k]!.points = all[k]!.points.map((p, i) => {
				const much = 0.5 * clamp(0.3 + Math.cos(angle[i]!));
				return mix(p, mix(before[i]!, after[i]!, 0.5), much);
			});
		}
	let last = first;
	for (const [k, { s, points }] of all.entries()) {
		const row = closed(points, -s);
		// The cap moves with the body where it starts and with the arm where it ends.
		if (!k) for (const v of row) cloth.part[v] = g > 0 ? "capL" : "capR";
		cloth.band(last, row, arm.at(s - 0.018));
		last = row;
	}
	const end = rings.at(-1)!.s;
	const [way] = arm.frame(end);
	const rim = cloth.hemmed(
		last,
		() => arm.at(end),
		[-way[0], -way[1], -way[2]],
		0.007,
	);
	const deep = Math.min(0.035, end * 0.35);
	const innerS = end - deep;
	const innerAt = arm.at(innerS);
	const [, innerUp, innerAhead] = arm.frame(innerS);
	const endAt = arm.at(end);
	const before = all.findLast((it) => it.s <= innerS) ?? all[0]!;
	const after = all.find((it) => it.s >= innerS) ?? all.at(-1)!;
	const blend =
		after.s > before.s ? (innerS - before.s) / (after.s - before.s) : 0;
	const lining = cloth.fold(
		rim,
		(p, i) => {
			const k = i % n;
			const d = sub(p, endAt);
			const [u, w] = [dot(d, innerUp), dot(d, innerAhead)];
			const rimR = Math.hypot(u, w) || 1;
			const [du, dw] = [u / rimR, w / rimR];
			const dir = unit(add(add([0, 0, 0], innerUp, du), innerAhead, dw));
			const pOuter = mix(before.points[k]!, after.points[k]!, blend);
			const o = sub(pOuter, innerAt);
			const outerR = Math.hypot(dot(o, innerUp), dot(o, innerAhead));
			const r = Math.max(0.01, Math.min(rimR, outerR - 0.004));
			return add(innerAt, dir, r);
		},
		(p) => unit(sub(p, endAt)),
	);
	for (const v of lining) cloth.line[v] = 0;
	return last;
}
