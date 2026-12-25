/**
 * The patterns of cloth, in three ways of making: bands that come again at every step, threads woven in and
 * out, and shapes that are strewn. Each is one entry of a table, and all but what is woven can be had larger
 * or smaller and bolder or finer.
 */
import { chance, lightness, type Pen, shade, type Spot } from "./wear-paint";
import { ppm } from "./wear-mesh";

/** How a piece of cloth is to look. */
export interface Woven {
	/** One of the names below. */
	pattern: string;
	colour: string;
	/** The second colour. */
	second: string;
	/** Times as large as usual. */
	size: number;
	/** How broad what is drawn is within its step: 0 fine, 0.5 as usual, 1 bold. */
	bold: number;
}
/** All that a pattern is drawn with. */
interface Loom {
	own: Pen;
	woven: Woven;
	/** The piece of cloth, in metres of the pattern. */
	left: number;
	right: number;
	top: number;
	bottom: number;
	/** Broader or finer than usual: 1 as usual. */
	much: number;
	/** The lower edge of the garment here. */
	hem: number;
}
type Maker = (loom: Loom) => void;

const faded = (hex: string, alpha: number) =>
	`${hex}${Math.round(alpha * 255)
		.toString(16)
		.padStart(2, "0")}`;

/** Bands across, their lower edges at every step. */
function across(
	{ own, left, right, top, bottom }: Loom,
	step: number,
	wide: number,
	fill: string,
	off = 0,
) {
	const { on, x, y } = own;
	on.fillStyle = fill;
	for (let v = Math.ceil(bottom / step) * step; v < top; v += step)
		on.fillRect(x(left), y(v + wide + off), (right - left) * ppm, wide * ppm);
}
/** Bands up and down, their middles at every step. */
function upright(
	{ own, left, right, top, bottom }: Loom,
	step: number,
	wide: number,
	fill: string,
	off = 0,
) {
	const { on, x, y } = own;
	on.fillStyle = fill;
	for (let c = Math.ceil(left / step) * step; c < right; c += step)
		on.fillRect(
			x(c - wide / 2 + off),
			y(top),
			wide * ppm,
			(top - bottom) * ppm,
		);
}
/** Something at about every step, each row set off against the one below, with `loose` of its own way. */
function strewn(
	{ left, right, top, bottom }: Loom,
	step: number,
	draw: (c: number, v: number, i: number, j: number) => void,
	loose = 0.35,
) {
	for (let j = Math.floor(bottom / step); j <= top / step; j++)
		for (let i = Math.floor(left / step); i <= right / step; i++)
			draw(
				(i + (j % 2 ? 0.5 : 0) + (chance(i, j) - 0.5) * loose) * step,
				(j + (chance(i, j, 1) - 0.5) * loose) * step,
				i,
				j,
			);
}
/** The same with no way of its own: `wide` by `high`, every other row half a step on. */
function laid(
	{ left, right, top, bottom }: Loom,
	[wide, high]: Spot,
	draw: (c: number, v: number, i: number, j: number) => void,
) {
	for (let j = Math.floor(bottom / high); j <= Math.ceil(top / high); j++)
		for (let i = Math.floor(left / wide) - 1; i <= Math.ceil(right / wide); i++)
			draw((i + (j % 2 ? 0.5 : 0)) * wide, j * high, i, j);
}
function leaf(
	own: Pen,
	[c, v]: Spot,
	turn: number,
	long: number,
	fill: string,
) {
	const [dc, dv] = [Math.cos(turn) * long, Math.sin(turn) * long];
	own.fold([c - dc / 2, v - dv / 2], [c + dc / 2, v + dv / 2], 0, fill);
	own.area(
		[
			[c - dc / 2, v - dv / 2],
			[c - dv * 0.22, v + dc * 0.22],
			[c + dc / 2, v + dv / 2],
			[c + dv * 0.22, v - dc * 0.22],
		],
		fill,
	);
}
function flower(
	own: Pen,
	second: string,
	[c, v]: Spot,
	[i, j]: Spot,
	much: number,
) {
	leaf(
		own,
		[c + 0.016 * much, v - 0.012 * much],
		-0.6,
		0.02 * much,
		faded("#66785a", 0.9),
	);
	leaf(
		own,
		[c - 0.017 * much, v + 0.011 * much],
		0.9,
		0.016 * much,
		faded(second, 0.55),
	);
	const petal = chance(i, j, 2) > 0.4 ? second : "#c98a6a";
	for (let k = 0; k < 5; k++) {
		const a = (k / 5) * 2 * Math.PI + chance(i, j, 3) * 3;
		own.dot(
			c + Math.cos(a) * 0.0075 * much,
			v + Math.sin(a) * 0.0075 * much,
			0.0068 * much,
			petal,
		);
	}
	own.dot(c, v, 0.0045 * much, "#b98f45");
}
/** A sprig: a stem with a leaf at its tip and two pairs along it. */
function sprig(
	own: Pen,
	second: string,
	[c, v]: Spot,
	[i, j]: Spot,
	much: number,
) {
	own.dot(
		c + 0.0282 * much,
		v + 0.0064 * much,
		0.0026 * much,
		faded(second, 0.7),
	);
	const turn = 0.75 + chance(i, j, 2) * 0.8 + ((i + j) % 2 ? 0.9 : 0);
	const on_ = (far: number, aside: number): Spot => [
		c + (Math.cos(turn) * far - Math.sin(turn) * aside) * much,
		v + (Math.sin(turn) * far + Math.cos(turn) * aside) * much,
	];
	const two = [second, shade(second, -0.22)] as const;
	own.line([on_(-0.0269, 0), on_(0.0128, 0)], two[1], 0.0017 * much);
	for (const [far, side] of [
		[-0.0141, 1],
		[-0.0141, -1],
		[0.0026, 1],
		[0.0026, -1],
	] as const)
		leaf(
			own,
			on_(far + 0.0077, side * 0.0102),
			turn + side * 0.85,
			0.0218 * much,
			two[side > 0 ? 0 : 1],
		);
	leaf(own, on_(0.0218, 0), turn, 0.023 * much, two[0]);
}
/** A drop with its tip bent over, one within the other. */
function drop(
	own: Pen,
	[c, v]: Spot,
	turn: number,
	long: number,
	[outer, inner]: [string, string],
) {
	const shape = (much: number): Spot[] =>
		(
			[
				[-0.5, 0],
				[-0.38, 0.24],
				[-0.12, 0.33],
				[0.14, 0.27],
				[0.34, 0.17],
				[0.5, 0.26],
				[0.56, 0.14],
				[0.44, -0.02],
				[0.14, -0.2],
				[-0.14, -0.3],
				[-0.38, -0.22],
			] as Spot[]
		).map(([a, b]) => {
			const [p, q] = [(a + 0.1) * long * much - 0.1 * long, b * long * much];
			return [
				c + Math.cos(turn) * p - Math.sin(turn) * q,
				v + Math.sin(turn) * p + Math.cos(turn) * q,
			];
		});
	own.area(shape(1), outer);
	own.area(shape(0.66), inner);
	own.area(shape(0.3), outer);
}

/** The second colour if it is told from the cloth at a glance, or else a paler or a darker one of the cloth. */
export const pickOf = (cloth: string, second: string) =>
	Math.abs(lightness(cloth) - lightness(second)) > 0.16
		? second
		: shade(cloth, lightness(cloth) > 0.45 ? -0.5 : 0.62);

/** What is woven or knitted has the size of its threads, whatever is asked for. */
const threads: Record<string, Maker> = {
	pinstripe: (it) =>
		upright(
			it,
			0.021,
			0.0026,
			faded(lightness(it.woven.colour) > 0.6 ? "#55555f" : "#e4e0d8", 0.34),
		),
	tweed: ({ own, woven, right, left, top, bottom }) =>
		herringbone(own, [right - left, top - bottom], woven.colour),
	denim({ own, woven, left, right, top, bottom }) {
		const height = top - bottom;
		for (let c = left - height; c < right; c += 0.011)
			own.line(
				[
					[c, bottom],
					[c + height, top],
				],
				faded(shade(woven.colour, 0.45), 0.08),
				0.0022,
			);
	},
	cable: ({ own, woven, right, left, top, bottom }) =>
		cables(own, [right - left, top - bottom], woven.colour),
	splashed: ({ own, woven, right, left, top, bottom }) =>
		splashed(own, [right - left, top - bottom], woven.colour),
	houndstooth({ own, woven, left, right, top, bottom }) {
		const { on, x, y } = own;
		// Drawn once, four threads by four of either colour, and laid over it all.
		const n = 16;
		const tile = new OffscreenCanvas(n, n);
		const dots = tile.getContext("2d")!;
		dots.fillStyle = faded(
			lightness(woven.colour) > 0.5 ? "#3c3634" : "#d9d3c6",
			0.72,
		);
		for (let i = 0; i < n; i++)
			for (let j = 0; j < n; j++) {
				const [warp, weft] = [i < n / 2, j < n / 2];
				const twill = (i + j) % (n / 2) < n / 4;
				if (warp && weft ? true : warp || weft ? twill : false)
					dots.fillRect(i, j, 1, 1);
			}
		on.fillStyle = on.createPattern(tile, "repeat")!;
		on.fillRect(x(left), y(top), (right - left) * ppm, (top - bottom) * ppm);
	},
};
/** What is printed, dyed or worked in with other thread: as large and as bold as one likes. */
const prints: Record<string, Maker> = {
	stripes(it) {
		const { second, colour } = it.woven;
		across(it, 0.062, 0.022 * it.much, second);
		across(it, 0.062, 0.007 * it.much, faded(shade(colour, -0.5), 0.55));
	},
	uprights(it) {
		const { colour } = it.woven;
		const fill = faded(
			shade(colour, lightness(colour) > 0.6 ? -0.42 : 0.42),
			0.6,
		);
		upright(it, 0.034, 0.0085 * it.much, fill);
		upright(it, 0.034, 0.0026 * it.much, fill, 0.0105);
	},
	diagonal({ own, woven, left, right, top, bottom, much }) {
		const height = top - bottom;
		const step = 0.068;
		for (
			let c = Math.floor((left - height) / step) * step;
			c < right;
			c += step
		)
			for (const [off, wide, fill] of [
				[0, 0.0092, woven.second],
				[0.0225, 0.0022, faded(woven.second, 0.7)],
			] as const)
				own.line(
					[
						[c + off, top + 0.01],
						[c + off + height, bottom - 0.01],
					],
					fill,
					wide * much,
				);
	},
	plaid(it) {
		const { colour, second } = it.woven;
		const dark = faded(shade(colour, -0.6), 0.5);
		upright(it, 0.06, 0.024 * it.much, dark);
		across(it, 0.06, 0.024 * it.much, dark);
		upright(it, 0.06, 0.0046 * it.much, faded(second, 0.85));
		across(it, 0.06, 0.0046 * it.much, faded(second, 0.85));
		upright(it, 0.06, 0.0026 * it.much, faded(second, 0.5), 0.03);
		across(it, 0.06, 0.0026 * it.much, faded(second, 0.5), -0.03);
	},
	gingham(it) {
		const fill = faded(it.woven.second, 0.5);
		upright(it, 0.032, 0.016 * it.much, fill);
		across(it, 0.032, 0.016 * it.much, fill);
	},
	checks(it) {
		const step = 0.05;
		const half = (step / 4) * it.much;
		laid(it, [step, step / 2], (c, v) =>
			it.own.area(
				[
					[c - half, v - half],
					[c + half, v - half],
					[c + half, v + half],
					[c - half, v + half],
				],
				it.woven.second,
			),
		);
	},
	argyle(it) {
		const { own, woven, much } = it;
		const [wide, high] = [0.074, 0.056] as const;
		const [a, b] = [(wide / 2) * much, high * much];
		laid(it, [wide, high], (c, v, _i, j) => {
			// Rows of one colour, and between them the cloth's own, a little darker.
			own.area(
				[
					[c - a, v],
					[c, v - b],
					[c + a, v],
					[c, v + b],
				],
				j % 2 ? faded(shade(woven.colour, -0.4), 0.42) : woven.second,
			);
		});
		const thread = faded(
			shade(woven.colour, lightness(woven.colour) > 0.5 ? -0.5 : 0.6),
			0.75,
		);
		laid(it, [wide, high], (c, v) => {
			for (const way of [-1, 1])
				own.line(
					[
						[c - wide / 4, v - (way * high) / 2],
						[c + wide / 4, v + (way * high) / 2],
					],
					thread,
					0.0014,
				);
		});
	},
	bands(it) {
		const { own, woven, much } = it;
		const step = 0.17;
		const pale = shade(woven.second, 0.5);
		across(it, step, 0.05, woven.second, 0.02);
		for (const off of [0.004, 0.08]) across(it, step, 0.005, pale, off);
		across(it, step, 0.012 * much, shade(woven.colour, -0.3), 0.108);
		const wide = 0.034;
		for (
			let v = Math.ceil(it.bottom / step) * step - step;
			v < it.top;
			v += step
		)
			for (let c = Math.floor(it.left / wide) * wide; c < it.right; c += wide) {
				const [middle, high] = [v + 0.045, 0.017 * much];
				own.area(
					[
						[c, middle],
						[c + wide / 2, middle - high],
						[c + wide, middle],
						[c + wide / 2, middle + high],
					],
					woven.colour,
				);
				own.dot(c + wide / 2, middle, 0.0036 * much, pale);
			}
	},
	dots: (it) =>
		strewn(it, 0.042, (c, v) =>
			it.own.dot(c, v, 0.0075 * it.much, it.woven.second),
		),
	flowers: (it) =>
		strewn(it, 0.047, (c, v, i, j) =>
			flower(it.own, it.woven.second, [c, v], [i, j], it.much),
		),
	leaves: (it) =>
		strewn(it, 0.0563, (c, v, i, j) =>
			sprig(it.own, it.woven.second, [c, v], [i, j], it.much),
		),
	paisley: (it) =>
		strewn(
			it,
			0.066,
			(c, v, i, j) => {
				const { own, woven, much } = it;
				const turn = 0.9 + ((i + j) % 2 ? Math.PI : 0) + chance(i, j, 2) * 0.5;
				drop(own, [c, v], turn, 0.044 * much, [
					woven.second,
					shade(woven.colour, -0.25),
				]);
				for (const k of [0, 1, 2])
					own.dot(
						c + 0.033 + Math.cos(k * 2.1) * 0.005,
						v + Math.sin(k * 2.1) * 0.005,
						0.0024 * much,
						faded(woven.second, 0.8),
					);
			},
			0.12,
		),
	tieDye: (it) =>
		strewn(
			it,
			0.17,
			(c, v, i, j) => {
				const { own, woven, much } = it;
				// Where the thread was wound round, the dye ran in between: rings of short rays.
				for (const [k, far] of [0.016, 0.036, 0.061].entries()) {
					const rays = 11 + k * 8;
					for (let n = 0; n < rays; n++) {
						const roll = chance(i * 7 + k, j * 5 + n, 6);
						const a = ((n + roll * 0.5) / rays) * 2 * Math.PI;
						const long = 0.012 + 0.009 * roll;
						own.line(
							[far, far + long].map((r): Spot => [
								c + Math.cos(a) * r,
								v + Math.sin(a) * r,
							]),
							faded(woven.second, 0.72 - k * 0.16),
							(0.0034 + k * 0.0009) * much,
						);
					}
				}
				own.dot(c, v, 0.0075 * much, faded(woven.second, 0.8));
			},
			0.2,
		),
	/** Flowers along the lower edge, fewer and smaller the higher up. */
	hemmed: (it) =>
		strewn(it, 0.036, (c, v, i, j) => {
			const up = (v - it.hem) / 0.3;
			if (up > 1 || chance(i, j, 5) < up * 1.15) return;
			flower(
				it.own,
				it.woven.second,
				[c, v],
				[i, j],
				it.much * (1.25 - 0.55 * Math.max(0, up)),
			);
		}),
};
/** Patterns that shade over them would tear apart. */
export const busy = (pattern: string) =>
	pattern === "splashed" ||
	pattern === "houndstooth" ||
	(pattern in prints && pattern !== "uprights" && pattern !== "hemmed");

/** Fills a chart with a pattern over the cloth's colour. `hem` is the garment's lower edge on it. */
export function patterned(
	own: Pen,
	woven: Woven,
	[width, height]: [number, number],
	hem = -9,
) {
	const { on, chart, x, y } = own;
	const print = prints[woven.pattern];
	const make = print ?? threads[woven.pattern];
	if (!make) return;
	const size = print ? woven.size : 1;
	own.within(() => {
		if (size !== 1) {
			// All of it grows from the middle of the front, at the floor or at the shoulder.
			on.translate(x(0), y(0));
			on.scale(size, size);
			on.translate(-x(0), -y(0));
		}
		make({
			own,
			woven,
			left: chart.left / size,
			right: (chart.left + width) / size,
			top: chart.top / size,
			bottom: (chart.top - height) / size,
			much: 0.4 + 1.2 * woven.bold,
			hem: hem / size,
		});
	});
}

/** Threads tied off before they were dyed: small pale crosses in even rows, soft at their ends. */
function splashed(own: Pen, [width, height]: [number, number], colour: string) {
	const { left, top } = own.chart;
	const pale = shade(colour, lightness(colour) > 0.6 ? -0.45 : 0.62);
	const step = 0.047;
	for (let j = 0; j * step * 0.5 < height + step; j++)
		for (let i = 0; i * step < width + step; i++) {
			const c = left + (i + (j % 2 ? 0.5 : 0)) * step;
			const v = top - j * step * 0.5;
			own.line(
				[
					[c - 0.0062, v],
					[c + 0.0062, v],
				],
				pale,
				0.0021,
			);
			own.line(
				[
					[c, v - 0.0062],
					[c, v + 0.0062],
				],
				pale,
				0.0021,
			);
		}
}

/** Slanting threads in upright rows, each row the other way: woven dot by dot, or they would blur. */
function herringbone(
	own: Pen,
	[width, height]: [number, number],
	colour: string,
) {
	const { on, chart, x, y } = own;
	const [dark, light] = [shade(colour, -0.42), shade(colour, 0.16)];
	const row = 7;
	const thread = 4;
	const tile = new OffscreenCanvas(row * 2, thread);
	const dots = tile.getContext("2d")!;
	for (let i = 0; i < row * 2; i++) {
		const along = i < row ? i : row * 2 - 1 - i;
		dots.fillStyle = dark;
		dots.fillRect(i, along % thread, 1, 1);
		dots.fillStyle = light;
		dots.fillRect(i, (along + 2) % thread, 1, 1);
	}
	on.fillStyle = on.createPattern(tile, "repeat")!;
	on.fillRect(x(chart.left), y(chart.top), width * ppm, height * ppm);
}

/** Knitted cords running down the cloth, and between them rows of stitches that slant to either side. */
export function cables(own: Pen, size: [number, number], colour: string) {
	const [width, height] = size;
	const { left, top } = own.chart;
	const dark = shade(colour, -0.34);
	const light = shade(colour, 0.12);
	const step = 0.026;
	for (let c = Math.ceil(left / 0.05) * 0.05; c < left + width; c += 0.05) {
		for (const side of [-0.011, 0.011])
			own.line(
				[
					[c + side, top],
					[c + side, top - height],
				],
				dark,
				0.0024,
			);
		for (let v = top; v > top - height; v -= step) {
			own.bent(
				[c - 0.008, v],
				[c + 0.012, v - 0.008],
				[c + 0.005, v - step],
				dark,
				0.003,
			);
			own.bent(
				[c + 0.007, v],
				[c + 0.003, v - 0.005],
				[c + 0.001, v - 0.009],
				light,
				0.0026,
			);
			for (const way of [-1, 1])
				own.line(
					[
						[c + 0.025, v],
						[c + 0.025 + way * 0.0095, v + 0.009],
					],
					dark,
					0.0022,
				);
		}
	}
}
