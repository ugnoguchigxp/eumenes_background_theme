/**
 * The body of a top, coat or dress: rings from the lower edge up to the armpits, then a front and a
 * back panel to the neckline and the shoulder seams, which leaves the armholes open between them.
 */
import { add, along, clamp, type Fit, type V3 } from "./wear-body";
import { type TopCut, wrapped } from "./wear-kind";
import { charts, type Cloth, KNEE, type Part } from "./wear-mesh";
import { panels, parted, type Upper } from "./wear-panels";
import {
	backNeck,
	type Column,
	columns,
	half,
	necks,
	panel,
	type Row,
	rings,
	sideNeck,
} from "./wear-rings";

export interface Torso {
	/** Round the neck from the middle of the front, past the left, the back and the right. */
	neck: number[];
	/** Round each armhole: under the arm from front to back, up the back and down the front. */
	holes: [left: number[], right: number[]];
	hem: number[];
	/** The edges of an opening from the neck down, left and right. */
	edges: [number[], number[]] | undefined;
	/** A place on the front or on the back, so far out of it. */
	front: (x: number, y: number, out?: number) => V3;
	back: (x: number, y: number, out?: number) => V3;
	/** How high the cloth comes over a place on the chest, shoulder or back, if it does. */
	above: (x: number, z: number) => number | undefined;
	/** The same round the whole body below the armpits: `turn` 0 ahead, half round at the back. */
	at: (turn: number, y: number, out?: number) => V3;
}

export function torso(cloth: Cloth, fit: Fit, cut: TopCut): Torso {
	const neck = necks[cut.neck];
	const open = !!cut.open;
	const cols = columns(neck.half, open);
	const nw = neck.half * fit.neck;
	const xs = cols.map((col) => {
		const far = Math.abs(col.x);
		const to =
			far <= neck.half
				? far * fit.neck
				: nw +
					((far - neck.half) / (half - neck.half)) *
						(half * fit.broad + (cut.padded ?? 0) - nw);
		return Math.sign(col.x) * to;
	});
	const armpit = cut.armpit ?? (cut.sleeve ? 1.275 : 1.255);
	const rows = rings(fit, cut, cols, xs, armpit);
	const ring = rows.at(-1)!;
	const { front, back } = panels(fit, cut, cols, xs, ring);
	const corner = Math.max(...front.cols.map((i) => Math.abs(ring.at[i]![0])));
	// An arm let down holds the cloth in under it: from the armhole it widens on its way down only.
	for (const row of rows) {
		// (In their own height: on somebody short the same way out would be a ledge.)
		const down = Math.max(0, ring.y - row.y) / 0.14;
		// (Without sleeves it goes over what has some.)
		const over = 0.35 * cut.ease + (cut.sleeve ? 0 : 0.01);
		const most = corner + over + 0.06 * down ** 1.7;
		row.at = row.at.map(([x, y, z]) => [
			Math.sign(x) * Math.min(Math.abs(x), most),
			y,
			z,
		]);
	}
	// Without sleeves the armhole is cut in, and its foot is round: right under the arm it is lowest and goes furthest out.
	if (!cut.sleeve)
		for (const row of rows) {
			const down = ring.y - row.y;
			const high = clamp(1 - down / 0.1);
			if (!high) continue;
			row.at = row.at.map(([x, y, z], i) => {
				const { face } = cols[i]!;
				const most = corner + (face ? 0.003 : 0.012) + down / 4;
				const near = clamp((Math.abs(x) / corner - 0.6) / 0.4) ** 2;
				// (Before and behind the arm it stands off: an arm let down pushes the skin there out.)
				const off = 0.018 * clamp(1 - down / 0.075);
				return [
					Math.sign(x) * Math.min(Math.abs(x), most),
					face ? y : y - 0.03 * high,
					z + face * off * near,
				];
			});
		}
	const gapAt = (y: number) => (cut.open ? along(cut.open, y) : 0);
	const topRest = (col: Column) => {
		const t = Math.abs(col.x) / neck.half;
		if (t > 0.999) return sideNeck - (Math.abs(col.x) - neck.half) * 0.3;
		return col.face > 0
			? neck.front + (sideNeck - neck.front) * neck.shape(t)
			: backNeck;
	};
	const long = cut.hem < 0.78;
	const hangs = wrapped(cut)
		? "wrap"
		: cut.hem > KNEE && !cut.open && !cut.along
			? "short"
			: "skirt";
	const partOf = (rest: number): Part =>
		!long || rest >= 0.95 ? "torso" : hangs;

	const frontCols = front.cols;
	const frontOf = (k: number) =>
		rows.map(({ at, rest }) => {
			if (!cut.open) return at;
			const moved = parted(
				frontCols.map((i) => at[i]!),
				frontCols.map(() => rest),
				cols,
				frontCols,
				gapAt(rest),
				neck.half,
			);
			const out = at.slice();
			frontCols.forEach((i, n) => (out[i] = moved[n]!.p));
			return out;
		})[k]!;
	const low = rows.map((row, k) => {
		const at = frontOf(k);
		return at.map((p, i) =>
			cloth.add(p, charts.body, cols[i]!.c, row.rest, partOf(row.rest)),
		);
	});
	const restAt = (col: Column, j: number) =>
		armpit + (topRest(col) - armpit) * (j / panel);
	/** Drawn at the height it has, so that what is level in the picture is level on the body. */
	const drawnAt = (own: Upper, k: number, j: number) => {
		const [low, here, top] = [0, j, panel].map((n) => own.at[n]![k]![1]);
		return (
			armpit +
			(topRest(cols[own.cols[k]!]!) - armpit) *
				clamp((here! - low!) / (top! - low! || 1))
		);
	};
	const grid = (own: Upper) => {
		const out = [own.cols.map((i) => low.at(-1)![i]!)];
		for (let j = 1; j <= panel; j++) {
			let row = own.at[j]!.map((p, k) => ({ p, drawn: drawnAt(own, k, j) }));
			if (cut.open && own === front)
				row = parted(
					own.at[j]!,
					row.map(({ drawn }) => drawn),
					cols,
					own.cols,
					gapAt(restAt(cols[own.cols[0]!]!, j)),
					neck.half,
				);
			out.push(
				own.cols.map((i, k) =>
					cloth.add(row[k]!.p, charts.body, cols[i]!.c, row[k]!.drawn, "torso"),
				),
			);
		}
		return out;
	};
	const fg = grid(front);
	const bg = grid(back);

	const centre = frontCols.findIndex((i) => cols[i]!.x === 0);
	const gapHere = (i: number) =>
		open && cols[i]!.face === 1 && !cols[i]!.x && !cols[i + 1]!.x;
	for (let k = 0; k + 1 < low.length; k++)
		cloth.band(low[k]!, low[k + 1]!, [0, rows[k]!.y, rows[k]!.zc], gapHere);
	const inside: V3 = [0, ring.y - 0.02, ring.zc];
	for (let j = 0; j < panel; j++) {
		cloth.band(
			fg[j]!,
			fg[j + 1]!,
			inside,
			open ? (k) => k === centre : undefined,
		);
		// The back comes in two halves, one at each end of the ring.
		cloth.band(
			bg[j]!,
			bg[j + 1]!,
			inside,
			(k) => cols[back.cols[k]!]!.sign !== cols[back.cols[k + 1]!]!.sign,
		);
	}
	cloth.hemmed(
		low[0]!,
		(p) => [0, p[1], rows[0]!.zc],
		[0, 1, 0],
		undefined,
		gapHere,
	);

	const pick = (own: Upper, sign: number, way: 1 | -1) =>
		own.cols
			.map((i, k) => ({ i, v: (own === front ? fg : bg)[panel]![k]! }))
			.filter(
				({ i }) =>
					cols[i]!.sign === sign && Math.abs(cols[i]!.x) <= neck.half + 1e-6,
			)
			.sort((a, b) => (xs[a.i]! - xs[b.i]!) * way)
			.map(({ v }) => v);
	const loop = [
		// Front and back share the corner at each shoulder, and the halves of the back their middle.
		...pick(front, 1, 1),
		...pick(back, 1, -1).slice(1),
		...pick(back, -1, -1).slice(1, -1),
		...pick(front, -1, 1),
	];
	// Closed in front, the loop ends where it began.
	if (!open) loop.push(loop[0]!);

	const hole = (sign: 1 | -1) => {
		const k = (own: Upper) =>
			own.cols.findIndex(
				(i) => cols[i]!.sign === sign && Math.abs(cols[i]!.x) === half,
			);
		const sides = cols.flatMap((col, i) =>
			!col.face && col.sign === sign ? [low.at(-1)![i]!] : [],
		);
		if (sign < 0) sides.reverse();
		const [f, b] = [k(front), k(back)];
		return [
			fg[0]![f]!,
			...sides,
			bg[0]![b]!,
			...bg.slice(1).map((row) => row[b]!),
			...fg
				.slice(1, panel)
				.map((row) => row[f]!)
				.reverse(),
		];
	};

	const edge = (sign: 1 | -1) => {
		const k = frontCols.findIndex((i) => cols[i]!.sign === sign && !cols[i]!.x);
		return [
			...fg
				.slice(1)
				.map((row) => row[k]!)
				.reverse(),
			...low.map((row) => row[frontCols[k]!]!).reverse(),
		];
	};
	const edges: Torso["edges"] = open ? [edge(1), edge(-1)] : undefined;
	edges?.forEach((list, side) => {
		const sign = side ? -1 : 1;
		cloth.fold(
			list,
			(p) => add(p, [sign * 0.002, 0, -0.009]),
			() => [sign, 0, 0],
		);
	});

	return {
		neck: loop,
		holes: [hole(1), hole(-1)],
		hem: low[0]!,
		edges,
		...surface(cloth, rows, { front: fg, back: bg }, cols, {
			front: frontCols,
			back: back.cols,
		}),
	};
}

/** Places on a finished torso, for what is sewn onto it. */
function surface(
	cloth: Cloth,
	rows: Row[],
	panels: Record<"front" | "back", number[][]>,
	cols: Column[],
	of: Record<"front" | "back", number[]>,
) {
	const flat = (side: "front" | "back") => {
		/** Its columns, from the hem to the neck. */
		const up = of[side].map((i, k) => [
			...rows.slice(0, -1).map(({ at }) => at[i]!),
			...panels[side].map((row) => cloth.point(row[k]!)),
		]);
		const way = side === "front" ? 1 : -1;
		return (x: number, y: number, out = 0): V3 => {
			const here = up.map((line): [number, number] => {
				let j = 0;
				while (j < line.length - 2 && line[j + 1]![1] < y) j++;
				const [a, b] = [line[j]!, line[j + 1]!];
				const t = clamp((y - a[1]) / (b[1] - a[1] || 1));
				return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
			});
			here.sort((a, b) => a[0] - b[0]);
			return [x, y, along(here, x) + way * out];
		};
	};
	const at = (turn: number, y: number, out = 0): V3 => {
		let k = 0;
		while (k < rows.length - 2 && rows[k + 1]!.rest < y) k++;
		const [a, b] = [rows[k]!, rows[k + 1]!];
		const t = clamp((y - a.rest) / (b.rest - a.rest));
		const zc = a.zc + (b.zc - a.zc) * t;
		const radius = (row: Row) => {
			const knots = row.at
				.map((p, i): [number, number] => {
					let angle = Math.atan2(p[0], p[2] - row.zc);
					if (cols[i]!.face < 0 && !cols[i]!.x) angle = cols[i]!.sign * Math.PI;
					return [angle, Math.hypot(p[0], p[2] - row.zc)];
				})
				.sort((p, q) => p[0] - q[0]);
			return along(knots, Math.atan2(Math.sin(turn), Math.cos(turn)));
		};
		const r = radius(a) + (radius(b) - radius(a)) * t + out;
		return [r * Math.sin(turn), a.y + (b.y - a.y) * t, zc + r * Math.cos(turn)];
	};
	/** From the armpit up the chest, over the shoulder and down the back, cut at `x`: (z, y). */
	const over = (x: number) =>
		(["front", "back"] as const).flatMap((side) => {
			const path = panels[side].map((row): [number, number] => {
				const line = row.map((v) => cloth.point(v)).sort((a, b) => a[0] - b[0]);
				const of = (k: 1 | 2) =>
					along(
						line.map((p): [number, number] => [p[0], p[k]]),
						x,
					);
				return [of(2), of(1)];
			});
			return side === "front" ? path : path.reverse();
		});
	const above = (x: number, z: number) => {
		const path = over(x);
		let top: number | undefined;
		for (let i = 1; i < path.length; i++) {
			const [a, b] = [path[i - 1]!, path[i]!];
			// Between the panels there is cloth only where they meet, on the shoulder.
			if (i === panel + 1 && Math.abs(a[0] - b[0]) > 0.02) continue;
			if ((a[0] - z) * (b[0] - z) > 0) continue;
			const y = a[1] + (b[1] - a[1]) * clamp((z - a[0]) / (b[0] - a[0] || 1));
			top = Math.max(top ?? y, y);
		}
		return top;
	};
	return { front: flat("front"), back: flat("back"), above, at };
}
