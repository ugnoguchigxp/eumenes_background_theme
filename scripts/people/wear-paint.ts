/** A pen that draws on a garment's picture in metres. */
import { clothTone, paleness, paleTone } from "./toon";
import { type Chart, patchAt, type Patch, ppm, sheet } from "./wear-mesh";

export type On = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Spot = [c: number, v: number];

/** `much` below 0 toward a warm dark, above 0 toward white. */
export function shade(colour: string, much: number) {
	const to = much < 0 ? [26, 12, 22] : [255, 250, 240];
	const t = Math.abs(much);
	const rgb = [1, 3, 5].map((i, k) =>
		Math.round(
			Number.parseInt(colour.slice(i, i + 2), 16) * (1 - t) + to[k]! * t,
		),
	);
	return `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}
/** A colour as the side of the cloth that is turned from the light shows it. */
export function toned(colour: string) {
	const own = [0, 1, 2].map(
		(k) => Number.parseInt(colour.slice(1 + k * 2, 3 + k * 2), 16) / 255,
	);
	const pale = paleness(own.map((n) => n ** 2.2));
	const rgb = own.map((n, k) => {
		const much = clothTone[k]! + (paleTone[k]! - clothTone[k]!) * pale;
		return Math.round(n * much ** (1 / 2.2) * 255);
	});
	return `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}
/** How light a colour is, 0 to 1. */
export const lightness = (colour: string) =>
	[1, 3, 5].reduce(
		(s, i, k) =>
			s +
			(Number.parseInt(colour.slice(i, i + 2), 16) / 255) * [0.3, 0.6, 0.1][k]!,
		0,
	);

/** Drawn lines are to be read from across a street: so much broader than what is sewn. */
const bold = 1.75;

export type Pen = ReturnType<typeof pen>;
/** Draws on one chart of the picture; places are across and up, in metres. */
export function pen(
	on: On,
	chart: Chart,
	width: number,
	height: number,
	/** Which way of falling the cloth has: every one has its folds elsewhere, and fewer or more of them. */
	turn = 0,
) {
	let folds = 0;
	const x = (c: number) => chart.x + (c - chart.left) * ppm;
	const y = (v: number) => chart.y + (chart.top - v) * ppm;
	const trace = (spots: Spot[], closed: boolean) => {
		on.beginPath();
		spots.forEach(([c, v], i) =>
			i ? on.lineTo(x(c), y(v)) : on.moveTo(x(c), y(v)),
		);
		if (closed) on.closePath();
	};
	return {
		on,
		chart,
		x,
		y,
		/** Draws with nothing outside the chart. */
		within(draw: () => void) {
			on.save();
			on.beginPath();
			on.rect(chart.x, chart.y, width * ppm, height * ppm);
			on.clip();
			draw();
			on.restore();
		},
		line(spots: Spot[], colour: string, wide = 0.0034) {
			trace(spots, false);
			on.strokeStyle = colour;
			on.lineWidth = wide * bold * ppm;
			on.lineCap = "round";
			on.lineJoin = "round";
			on.stroke();
		},
		/** A line bent toward `by`. */
		bent(from: Spot, by: Spot, to: Spot, colour: string, wide = 0.0034) {
			on.beginPath();
			on.moveTo(x(from[0]), y(from[1]));
			on.quadraticCurveTo(x(by[0]), y(by[1]), x(to[0]), y(to[1]));
			on.strokeStyle = colour;
			on.lineWidth = wide * bold * ppm;
			on.lineCap = "round";
			on.stroke();
		},
		area(spots: Spot[], colour: string) {
			trace(spots, true);
			on.fillStyle = colour;
			on.fill();
		},
		dot(c: number, v: number, r: number, colour: string) {
			on.beginPath();
			on.arc(x(c), y(v), r * ppm, 0, 7);
			on.fillStyle = colour;
			on.fill();
		},
		/** A fold of the cloth: its shade, and the line of ink where it is deepest. */
		crease(start: Spot, end: Spot, deep: number, colour: string, bow = 0.2) {
			folds++;
			const roll = (k: number) => chance(turn + 1, folds, k);
			if (roll(0) < 0.24) return;
			const long = Math.hypot(end[0] - start[0], end[1] - start[1]);
			const off = (k: number) => (roll(k) - 0.5) * Math.min(0.045, long * 0.4);
			const from: Spot = [start[0] + off(1) * 0.5, start[1] + off(2)];
			const to: Spot = [end[0] + off(3), end[1] + off(4)];
			const across = deep * (0.6 + 0.6 * roll(5));
			this.fold(from, to, across * 1.2, colour, bow);
			if (across < 0.01) return;
			const [dc, dv] = [to[0] - from[0], to[1] - from[1]];
			const by = (t: number, off: number): Spot => [
				from[0] + dc * t - dv * off,
				from[1] + dv * t + dc * off,
			];
			this.bent(
				by(0, 0),
				by(0.3, bow * 0.8),
				by(0.62, bow * 0.5),
				shade(colour, -0.55),
				0.0024,
			);
		},
		/** A number from 0 to 1 that is the same whenever this cloth is drawn. */
		roll: (k: number, n: number) => chance(turn + 1, k, n),
		/**
		 * A stroke of the brush through some places, so far to both sides at each: it comes in and goes out
		 * where that is nothing. `ink` runs along one side of it, from `side` below 0 along the other.
		 */
		brush(way: Spot[], wide: number[], colour: string, ink?: string, side = 1) {
			const parts = way.length - 1;
			const steps = 7;
			const spots: Spot[] = [];
			const halves: number[] = [];
			const at = <T>(list: T[], i: number) =>
				list[Math.min(parts, Math.max(0, i))]!;
			for (let k = 0; k < parts; k++)
				for (let i = k ? 1 : 0; i <= steps; i++) {
					const t = i / steps;
					const of = (get: (j: number) => number) => {
						const [p, q, r, s] = [get(k - 1), get(k), get(k + 1), get(k + 2)];
						return (
							q +
							0.5 *
								t *
								(r -
									p +
									t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))
						);
					};
					spots.push([of((j) => at(way, j)[0]), of((j) => at(way, j)[1])]);
					halves.push(
						Math.max(
							0,
							of((j) => at(wide, j)),
						),
					);
				}
			const last = spots.length - 1;
			const edge = (off: number, more = 0) =>
				spots.map(([c, v], i): Spot => {
					const [p, q] = [
						spots[Math.max(0, i - 1)]!,
						spots[Math.min(last, i + 1)]!,
					];
					const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
					const w = off * (halves[i]! + more);
					return [
						c - ((q[1] - p[1]) / long) * w,
						v + ((q[0] - p[0]) / long) * w,
					];
				});
			this.area([...edge(1), ...edge(-1).reverse()], colour);
			if (!ink) return;
			// The line is drawn where the fold is held, and thins out along it.
			const out = edge(side).slice(0, Math.ceil(last * 0.72) + 1);
			const [i0, i1, i2] = [0, out.length >> 1, out.length - 1];
			this.brush([out[i0]!, out[i1]!, out[i2]!], [0.0008, 0.0021, 0], ink);
		},
		/** A shape pointed at both ends and broadest near `from`, bowed by `bow`. */
		fold(from: Spot, to: Spot, across: number, colour: string, bow = 0.2) {
			// Drawn as a painter of flat colours does: few and sharp.
			const [dc, dv] = [(to[0] - from[0]) * 1.12, (to[1] - from[1]) * 1.12];
			const start: Spot = [from[0] - dc * 0.05, from[1] - dv * 0.05];
			const long = Math.hypot(dc, dv) || 1;
			const [nc, nv] = [-dv / long, dc / long];
			/** So far along, bowed, and so much to one side. */
			const at = (t: number, side: number) => {
				const off = long * bow * 4 * t * (1 - t) * 0.5 + side * across * 1.4;
				return [
					x(start[0] + dc * t + nc * off),
					y(start[1] + dv * t + nv * off),
				] as const;
			};
			on.beginPath();
			on.moveTo(...at(0, 0));
			on.bezierCurveTo(...at(0.1, 0.72), ...at(0.52, 0.42), ...at(1, 0));
			on.bezierCurveTo(...at(0.52, -0.42), ...at(0.1, -0.72), ...at(0, 0));
			on.fillStyle = colour;
			on.fill();
		},
	};
}

/** The same scatter every time. */
export const chance = (i: number, j: number, k = 0) => {
	const t = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
	return t - Math.floor(t);
};

/** The whole picture in the cloth's colour, with the patches for small things in their places. */
export function primed(on: On, colour: string, trim: string) {
	on.fillStyle = colour;
	on.fillRect(0, 0, sheet, sheet);
	const patch = (name: Patch, fill: string) => {
		const [x, y] = patchAt(name);
		on.fillStyle = fill;
		on.fillRect(x - 24, y - 24, 48, 48);
	};
	patch("main", colour);
	patch("trim", trim);
	patch("dark", shade(colour, -0.45));
	patch("metal", "#b3a78c");
}
