/** Things sewn or tied on: bibs and straps, ties and their ends, and bulging pockets. */
import {
	add,
	bibHalf,
	clamp,
	cross,
	dot,
	type Fit,
	reach,
	section,
	sub,
	unit,
	type V3,
} from "./wear-body";
import { charts, type Cloth, type Patch } from "./wear-mesh";
import type { Torso } from "./wear-torso";

/** How far forward or back what is worn so far reaches, at a height and a distance aside. */
function depth(fit: Fit, x: number, y: number, face: 1 | -1) {
	const poly = section(
		fit.cloud.torso,
		[0, y, 0],
		[0, 1, 0],
		[1, 0, 0],
		[0, 0, 1],
		0.024,
	);
	let z = face > 0 ? -9 : 9;
	poly.forEach((a, i) => {
		const b = poly[(i + 1) % poly.length]!;
		if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return;
		const at = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
		z = face > 0 ? Math.max(z, at) : Math.min(z, at);
	});
	return Math.abs(z) > 1 ? 0.09 * face : z;
}
/** What a strap drawn tight over the shoulder lies on, from the front to the back, and which way each place faces. */
function overShoulder(fit: Fit, x: number) {
	const y = fit.y(1.36);
	const z = (depth(fit, x, y, 1) + depth(fit, x, y, -1)) / 2;
	const { torso, armL, armR } = fit.cloud;
	const outlines = [torso, armL, armR]
		.map((cloud) =>
			section(cloud, [x, y, z], [1, 0, 0], [0, 0, 1], [0, 1, 0], 0.011),
		)
		.filter((outline) => outline.length > 2);
	return Array.from({ length: 11 }, (_, i): { at: V3; face: V3 } => {
		const a = ((6 + i * 16.8) * Math.PI) / 180;
		const [ahead, up] = [Math.cos(a), Math.sin(a)];
		const far =
			0.012 + Math.max(...outlines.map((outline) => reach(outline, ahead, up)));
		return {
			at: [x, y + far * up, z + far * ahead],
			face: unit([Math.sign(x) * 0.4 * up, up, ahead]),
		};
	});
}

/** A flat ribbon along a path, `wide` across, lying on what is under it. */
function ribbon(
	cloth: Cloth,
	path: V3[],
	wide: number,
	faces: V3 | V3[],
	more: { patch?: Patch; c?: number; edged?: boolean },
) {
	const facing = (i: number) =>
		(Array.isArray(faces[0]) ? faces[i]! : faces) as V3;
	const rows = [-0.5, 0.5].map((side) =>
		path.map((p, i) => {
			const face = facing(i);
			const way = unit(sub(path[i + 1] ?? p, path[i - 1] ?? p));
			const aside = unit([
				way[1] * face[2] - way[2] * face[1],
				way[2] * face[0] - way[0] * face[2],
				way[0] * face[1] - way[1] * face[0],
			]);
			const at = add(p, aside, side * wide);
			if (more.edged)
				return cloth.strip(
					at,
					"sash",
					side + 0.5,
					i / (path.length - 1),
					"torso",
				);
			return more.patch
				? cloth.plain(at, more.patch, "torso")
				: cloth.add(
						at,
						charts.body,
						(more.c ?? 0) + side * wide,
						// Over the shoulders of tall people it would leave the picture.
						Math.min(p[1], 1.5),
						"torso",
					);
		}),
	);
	cloth.band(rows[0]!, rows[1]!, (i) => add(path[i]!, facing(i), -0.05));
	rows.forEach((row, side) => {
		cloth.fold(
			row,
			(p, i) => add(p, facing(i), -0.005),
			(_, i) =>
				unit(sub(cloth.point(rows[1 - side]![i]!), cloth.point(row[i]!))),
		);
	});
}

/** The front of a pair of overalls up to the chest, and the straps over the shoulders. */
export function bib(cloth: Cloth, fit: Fit, waist: number) {
	const heights = [waist - 0.03, 1.105, 1.135, 1.17, 1.215, 1.28];
	const half = (y: number) => bibHalf(y) * fit.broad;
	const rows = heights.map((rest) => {
		const y = fit.y(rest);
		const zs = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((s) => {
			const x = s * half(rest);
			return [x, depth(fit, x, y, 1) + 0.012] as [number, number];
		});
		for (let pass = 0; pass < 4; pass++)
			for (let i = 1; i < zs.length - 1; i++)
				zs[i]![1] = Math.max(zs[i]![1], (zs[i - 1]![1] + zs[i + 1]![1]) / 2);
		return zs.map(([x, z]) =>
			cloth.add([x, y, z], charts.body, x / fit.broad, rest, "torso"),
		);
	});
	for (let k = 0; k + 1 < rows.length; k++)
		cloth.band(rows[k]!, rows[k + 1]!, [0, fit.y(1.15), -0.1]);
	const back: V3 = [0, 0, -0.008];
	cloth.fold(
		rows.at(-1)!,
		(p) => add(p, back),
		() => [0, -1, 0],
	);
	for (const [i, way] of [
		[0, 1],
		[6, -1],
	] as const)
		cloth.fold(
			rows.map((row) => row[i]!),
			(p) => add(p, back),
			() => [way, 0, 0],
		);
	for (const g of [1, -1]) {
		const x = g * half(1.27) * 0.8;
		const over = g * 0.098 * fit.broad;
		const up = (y: number, t: number, face: 1 | -1): V3 => {
			const at = x + (over - x) * t;
			return [at, fit.y(y), depth(fit, at, fit.y(y), face) + face * 0.017];
		};
		const [front, back]: V3[] = [
			[0, 0, 1],
			[0, 0, -1],
		];
		const strap = [
			{ at: up(1.265, 0, 1), face: front! },
			{ at: up(1.315, 0.5, 1), face: front! },
			...overShoulder(fit, over),
			{ at: up(1.32, 0.5, -1), face: back! },
			{ at: up(1.27, 0, -1), face: back! },
			{
				at: [0, fit.y(1.17), depth(fit, 0, fit.y(1.17), -1) - 0.012] as V3,
				face: back!,
			},
			{
				at: [
					-x * 0.5,
					fit.y(waist),
					depth(fit, x * 0.5, fit.y(waist), -1) - 0.008,
				] as V3,
				face: back!,
			},
		];
		ribbon(
			cloth,
			strap.map(({ at }) => at),
			0.047,
			strap.map(({ face }) => face),
			{ edged: true },
		);
		// The buckle: a bar over the strap, and the button it hooks onto.
		const buckle = up(1.262, 0, 1);
		for (const [low, high, wide] of [
			[0.012, 0.026, 0.058],
			[-0.016, 0.004, 0.026],
		] as const)
			ribbon(
				cloth,
				[add(buckle, [0, low, 0.006]), add(buckle, [0, high, 0.006])],
				wide,
				[0, 0, 1],
				{ patch: "metal" },
			);
	}
}

/** What a belt is shut with: a frame, its tongue; and the loops that hold it, of the trousers' own cloth. */
export function buckled(
	cloth: Cloth,
	at: (turn: number, y: number, out?: number) => V3,
	waist: number,
	loops: boolean,
) {
	const middle = waist - 0.015;
	const plate = (
		[from, to]: [number, number],
		half: number,
		out: number,
		patch: Patch,
	) => {
		const rows = [from, to].map((turn) =>
			[middle + half, middle - half].map((rest) =>
				cloth.plain(at(turn, rest, out), patch, "torso"),
			),
		);
		cloth.band(rows[0]!, rows[1]!, [0, at(0, middle)[1], 0]);
	};
	plate([-0.19, 0.19], 0.023, 0.009, "metal");
	plate([-0.125, 0.125], 0.0145, 0.0105, "dark");
	plate([-0.15, 0.02], 0.0032, 0.012, "metal");
	if (!loops) return;
	for (const turn of [-1.5, -0.62, 0.62, 1.5, Math.PI])
		plate([turn - 0.05, turn + 0.05], 0.026, 0.0085, "main");
}

/** How far a coat's belt begins above the waist, and how deep it is. */
export const sash = { up: 0.024, deep: 0.044 };
/** The knot and the two hanging ends of a tied belt or sash. */
export function tie(
	cloth: Cloth,
	at: (turn: number, y: number, out?: number) => V3,
	waist: number,
	more: { turn: number; long: number },
) {
	const { turn, long } = more;
	const face: V3 = [Math.sin(turn), 0, Math.cos(turn)];
	const aside: V3 = [Math.cos(turn), 0, -Math.sin(turn)];
	const knot = at(turn, waist, 0.018);
	for (const side of [-1, 1]) {
		const end = long * (side > 0 ? 1 : 0.82);
		const path = [0, 0.33, 0.66, 1].map((t): V3 => {
			const rest = waist - 0.012 - end * t;
			const p = at(turn + side * (0.09 + 0.2 * t), rest, 0.016);
			return [p[0], p[1], p[2]];
		});
		// The ends fall straight: they do not follow a waist back in.
		for (let i = 1; i < path.length; i++)
			path[i]![2] = Math.max(path[i]![2], path[i - 1]![2] - 0.006);
		ribbon(cloth, path, 0.05, face, { edged: true });
		// The loop on this side: out from the knot, down by its weight.
		const [far, low] = side > 0 ? [0.082, 0.03] : [0.07, 0.022];
		ribbon(
			cloth,
			[
				add(knot, face, 0.004),
				add(add(knot, aside, side * far * 0.55), face, 0.012),
				add(add(add(knot, aside, side * far), [0, -low, 0]), face, 0.002),
			],
			0.046,
			face,
			{ edged: true },
		);
	}
	ribbon(
		cloth,
		[
			add(add(knot, [0, 0.025, 0]), face, 0.01),
			add(add(knot, [0, 0, 0]), face, 0.02),
			add(add(knot, [0, -0.027, 0]), face, 0.01),
		],
		0.04,
		face,
		{ edged: true },
	);
}

/** How long the drape is, and half its width: its picture is on the legs' chart, which a dress leaves free. */
export const draped = { long: 1.04, half: 0.172 };
/** How far along `way` from `p` the last of the cloth sewn so far lies, if a line that way meets any. */
function covered(cloth: Cloth, p: V3, way: V3) {
	let far: number | undefined;
	for (let i = 0; i < cloth.index.length; i += 3) {
		const a = cloth.point(cloth.index[i]!);
		if (Math.abs(a[0] - p[0]) > 0.15 || Math.abs(a[1] - p[1]) > 0.15) continue;
		const ab = sub(cloth.point(cloth.index[i + 1]!), a);
		const ac = sub(cloth.point(cloth.index[i + 2]!), a);
		const n = cross(way, ac);
		const flat = dot(ab, n);
		if (Math.abs(flat) < 1e-9) continue;
		const from = sub(p, a);
		const u = dot(from, n) / flat;
		const q = cross(from, ab);
		const v = dot(way, q) / flat;
		if (u < 0 || v < 0 || u + v > 1) continue;
		const t = dot(ac, q) / flat;
		if (t < 0.12) far = Math.max(far ?? t, t);
	}
	return far;
}
/** The end of a sari: from the right hip across the chest, over the left shoulder and down behind. */
export function drape(cloth: Cloth, fit: Fit, body: Torso) {
	const across = [-1, -0.6, -0.2, 0.2, 0.6, 1];
	const front = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 1];
	const [from, to] = [
		[-0.165 * fit.broad, 0.95],
		[0.09 * fit.broad, 1.4],
	] as const;
	const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const side = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long] as const;
	const out = 0.012;
	const rows: V3[][] = front.map((t) => {
		// It narrows toward the shoulder, where it is gathered.
		const half = draped.half * (1 - 0.61 * t);
		return across.map((s): V3 => {
			// Its lower end goes round the hip.
			const x = Math.max(
				-0.168 * fit.broad,
				from[0] + (to[0] - from[0]) * t + side[0] * half * s,
			);
			const y = from[1] + (to[1] - from[1]) * t + side[1] * half * s;
			return body.front(x, fit.y(Math.min(y, 1.43)), out + 0.004 * (1 + s));
		});
	});
	const wide = draped.half * 0.39;
	const lane = (s: number) => to[0] + 0.02 - wide * s;
	const top = across.map((s): V3 => {
		const z = fit.joint("left_arm")[2] - 0.005;
		const x = lane(s);
		return [x, (body.above(x, z) ?? fit.y(1.45)) + out + 0.01, z];
	});
	rows.push(
		rows.at(-1)!.map((p, i) => add(p, sub(top[i]!, p), 0.55)),
		top,
	);
	// Past the shoulder it lies on the back, and falls straight from where that is fullest.
	let least = 9;
	for (const rest of [1.4, 1.3, 1.2, 1.08, 0.94, 0.78, 0.6, 0.42]) {
		const y = fit.y(rest);
		rows.push(
			across.map((s): V3 => {
				// Below the arm its end hangs out past the hip.
				const aside = clamp((1.3 - rest) / 0.5);
				const x = lane(s) + (0.12 + 0.02 * s) * aside;
				const at = body.at(Math.PI - Math.asin(clamp(x / 0.17)), rest, out);
				const z = rest > 1.25 ? body.back(x, y, out)[2] : at[2];
				return [x, y, z];
			}),
		);
		const row = rows.at(-1)!;
		least = Math.min(least, ...row.map((p) => p[2]));
		if (rest < 1.2) for (const p of row) p[2] = Math.min(p[2], least + 0.012);
	}
	// It lies over the sleeve too, which the body of the blouse knows nothing of.
	const shoulder = front.length + 1;
	rows.splice(
		shoulder + 1,
		0,
		top.map((p, i) => add(p, sub(rows[shoulder + 1]![i]!, p), 0.45)),
	);
	for (const [r, row] of rows.entries()) {
		if (r < front.length - 4 || r > shoulder + 4) continue;
		// Ahead before the shoulder, up on it and back behind it.
		const tilt = clamp((r - shoulder + 2) / 4) * 4 - 2;
		const way = unit([0, 2 - Math.abs(tilt), -tilt]);
		for (const [i, p] of row.entries()) {
			const t = covered(cloth, p, way);
			const by = Math.abs(tilt) < 2 ? out + 0.006 : out;
			if (t !== undefined && t > -by) row[i] = add(p, way, t + by);
		}
	}
	const count = rows.length - 1;
	const made = rows.map((row, r) =>
		row.map((p, i) =>
			cloth.add(
				p,
				charts.leg,
				across[i]! * draped.half,
				1.06 - (draped.long * r) / count,
				p[1] < fit.y(0.96) ? "skirt" : "torso",
			),
		),
	);
	for (let r = 0; r < count; r++)
		cloth.band(made[r]!, made[r + 1]!, () => {
			const y = (rows[r]![2]![1] + rows[r + 1]![2]![1]) / 2;
			return [0.05, y - 0.05, 0];
		});
	// Where its end hangs out past the hip the other side of the cloth is seen from before.
	const hanging = rows.flatMap((row, r) =>
		r >= rows.length - 5
			? [
					row.map((p, i) =>
						cloth.add(
							add(p, [0, 0, 0.003]),
							charts.leg,
							across[i]! * draped.half,
							1.06 - (draped.long * r) / count,
							p[1] < fit.y(0.96) ? "skirt" : "torso",
						),
					),
				]
			: [],
	);
	for (let r = 0; r + 1 < hanging.length; r++)
		cloth.band(hanging[r]!, hanging[r + 1]!, [0, fit.y(0.7), -2]);
	for (const [i, way] of [
		[0, 1],
		[across.length - 1, -1],
	] as const)
		cloth.fold(
			made.map((row) => row[i]!),
			(p) => add(p, unit(sub([0.05, p[1], 0], p)), 0.007),
			(_, r) => sub(rows[r]![i + way]!, rows[r]![i]!),
		);
	cloth.fold(
		made.at(-1)!,
		(p) => add(p, [0, 0, 0.007]),
		() => [0, 1, 0],
	);
}

/** A pocket that stands off the side of each leg. */
export function legPockets(cloth: Cloth, fit: Fit) {
	for (const g of [1, -1] as const) {
		const side = g > 0 ? "left" : "right";
		const [hip, knee] = [`${side}_leg`, `${side}_knee`].map((n) =>
			fit.joint(n),
		) as [V3, V3];
		const rows = [0.68, 0.64, 0.585, 0.53].map((rest, k) => {
			const y = fit.y(rest);
			const t = clamp((hip[1] - y) / (hip[1] - knee[1]));
			const o: V3 = [
				hip[0] + (knee[0] - hip[0]) * t,
				y,
				hip[2] + (knee[2] - hip[2]) * t,
			];
			const poly = section(
				fit.cloud.torso,
				o,
				[0, 1, 0],
				[1, 0, 0],
				[0, 0, 1],
				0.022,
				(x) => x * g > 0.004,
			);
			return [-0.75, -0.6, 0, 0.6, 0.75].map((a, i) => {
				// Somewhat to the front, where it is seen.
				const turn = 0.76 + a;
				const [dx, dz] = [g * Math.sin(turn), Math.cos(turn)];
				const flat = i === 0 || i === 4 || k === 3;
				const out = flat ? 0.001 : k === 0 ? 0.013 : 0.02;
				const skin = reach(poly, dx, dz);
				// The leg may stand far off the thigh there.
				const leg = covered(
					cloth,
					[o[0] + skin * dx, y, o[2] + skin * dz],
					[dx, 0, dz],
				);
				const r = skin + (leg ?? 0.01) + out;
				return cloth.add(
					[o[0] + r * dx, y, o[2] + r * dz],
					charts.pocket,
					-0.04 + a * 0.085,
					rest,
					g > 0 ? "legL" : "legR",
				);
			});
		});
		for (let k = 0; k + 1 < rows.length; k++)
			cloth.band(rows[k]!, rows[k + 1]!, [hip[0], fit.y(0.6), hip[2]]);
		cloth.fold(
			rows[0]!,
			(p) => add(p, unit(sub([hip[0], p[1], hip[2]], p)), 0.012),
			() => [0, -1, 0],
		);
	}
}
