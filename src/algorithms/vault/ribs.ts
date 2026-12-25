/** Stone mouldings drawn along an arch, and the stone in which they meet. */
import { add, scale, unit, type V } from "../vector";
import { archHeight, fallAt, lengths, stops } from "./arch";
import { between, corner, Part, type Shape } from "./shape";

/** A square band, or a roll between two hollows. */
export type Moulding = "plain" | "roll";
export type Rib = {
	/** Metres from side to side, and that it hangs under its line. */
	wide: number;
	deep: number;
	moulding: Moulding;
	/** Flat pieces that a roll is made of, and half as many a hollow. */
	round?: number;
};

type Point = readonly [number, number];
/** A line of points as one bent face: which way it looks at each (to the right of where the line goes), and metres along it, `from` on. */
function face(line: readonly Point[], from = 0) {
	const looks = line.slice(1).map(([x, y], i): V => {
		const [fromX, fromY] = line[i]!;
		return unit([y - fromY, fromX - x, 0]);
	});
	let along = from;
	return line.map(([x, y], i) => {
		const last = line[i - 1];
		if (last) along += Math.hypot(x - last[0], y - last[1]);
		const [nx, ny] = unit(
			add(looks[i - 1] ?? [0, 0, 0], looks[i] ?? [0, 0, 0]),
		);
		return { x, y, nx, ny, along };
	});
}
/** Several of them, that meet in edges. */
function faces(lines: readonly (readonly Point[])[]) {
	let from = 0;
	return lines.map((line) => {
		const made = face(line, from);
		from = made.at(-1)!.along;
		return made;
	});
}
const curve = (steps: number, of: (share: number) => Point) =>
	Array.from({ length: steps + 1 }, (_, k) => of(k / steps));

/** As fine as one needs it who stands under it. */
export const ROUND = 6;

/** A rib cut across: its faces from the back of the one side round to the other's, its line at the height 0. */
function section({ wide, deep, moulding, round = ROUND }: Rib, back: number) {
	const w = wide / 2;
	const mirrored = (line: readonly Point[]) =>
		line.map(([x, y]): Point => [-x, y]).toReversed();
	if (moulding === "plain") {
		const side: Point[] = [
			[-w, back],
			[-w, -deep],
		];
		const under: Point[] = [
			[-w, -deep],
			[w, -deep],
		];
		return faces([side, under, mirrored(side)]);
	}
	const edge = -0.3 * deep;
	const side: Point[] = [
		[-w, back],
		[-w, edge],
	];
	// The roll goes on round a little past its middle, up into the hollows.
	const PAST = 0.35;
	const r = Math.min(0.56 * w, 0.4 * deep);
	const roll = curve(round, (k): Point => {
		const turn = -PAST + (Math.PI + 2 * PAST) * k;
		return [-r * Math.cos(turn), r - deep - r * Math.sin(turn)];
	});
	const [neckX, neckY] = roll[0]!;
	const hollow = curve(Math.floor(round / 2), (k): Point => {
		const turn = (Math.PI / 2) * k;
		return [
			-w + (w + neckX) * Math.sin(turn),
			neckY + (edge - neckY) * Math.cos(turn),
		];
	});
	return faces([side, hollow, roll, mirrored(hollow), mirrored(side)]);
}

/** Draws a rib along an arch over the origin, that spans `span` metres in the level direction (`x`, `z`). */
export function drawn(
	out: Shape,
	[x, z]: Point,
	asked: Rib & {
		span: number;
		rise: number;
		steps: number;
		/** Metres that it goes on behind its line, into what it bears. */
		back: number;
		part: number;
	},
) {
	const { span, rise, steps, back, part } = asked;
	const cut = section(asked, back);
	const far = lengths(span, rise, steps);
	const across: V = [-z, 0, x];
	for (const side of [-1, 1]) {
		const away: V = [x * side, 0, z * side];
		const rings = stops(steps).map((stop, i) => {
			const off = (stop * span) / 2;
			const fall = fallAt(span, rise, off);
			// Straight out of the line: up at a level crown, sideways where it springs.
			const outward: V =
				fall === Infinity ? away : unit(add([0, 1, 0], away, fall));
			const middle = add([0, archHeight(span, rise, off), 0], away, off);
			// (Where two rounds meet in a point, each is cut off upright.)
			const up: V = i ? outward : [0, 1 / outward[1], 0];
			return cut.map((points) =>
				points.map((p) =>
					corner(
						out,
						add(add(middle, across, p.x), up, p.y),
						add(scale(across, p.nx), outward, p.ny),
						[p.along, far[steps]! + side * far[i]!],
						part,
					),
				),
			);
		});
		cut.forEach((_, k) =>
			between(
				out,
				rings.map((ring) => ring[k]!),
			),
		);
	}
}

/** The round stone in the middle, `r` metres from there to its edge: its face `deep` under `high`. */
export function boss(out: Shape, high: number, r: number, deep: number) {
	const SIDES = 14;
	const points = face([
		[0, -deep],
		[0.55 * r, -0.98 * deep],
		[0.86 * r, -0.82 * deep],
		[r, -0.55 * deep],
		[r, 0],
	]);
	between(
		out,
		points.map((p) =>
			Array.from({ length: SIDES + 1 }, (_, k) => {
				const turn = (2 * Math.PI * k) / SIDES;
				const round: V = [Math.cos(turn), 0, Math.sin(turn)];
				return corner(
					out,
					add([0, high + p.y, 0], round, p.x),
					// (Its middle is a point: what lies round it looks every way.)
					p.x ? add([0, p.ny, 0], round, p.nx) : [0, -1, 0],
					[turn * r, p.along],
					Part.boss,
				);
			}),
		),
	);
}
