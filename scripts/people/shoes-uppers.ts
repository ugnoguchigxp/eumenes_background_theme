/** What is drawn on the upper of each kind, and the pen it is drawn with. */
import { mixed, type Point } from "./extras-mesh";

/** Stations from the back of the heel to the tip: the picture's width. */
export const STATIONS = 20;
const SIZE = 512;
export type Paint =
	CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Brush {
	/** A line or a filled shape, in station along and share of the picture down. */
	line: (
		points: Point[],
		colour: string,
		wide?: number,
		dash?: number[],
	) => void;
	fill: (points: Point[], colour: string) => void;
	/** The same on both sides of the shoe: station along, and 0 the sole's edge to 1 the ridge. */
	both: (
		points: Point[],
		colour: string,
		wide?: number,
		dash?: number[],
	) => void;
	sides: (points: Point[], colour: string) => void;
}

export function brush(on: Paint): Brush {
	const x = (i: number) => (i / (STATIONS - 1)) * SIZE;
	const path = (points: Point[]) => {
		on.beginPath();
		points.forEach(([i, v], k) => {
			on[k ? "lineTo" : "moveTo"](x(i), v * SIZE);
		});
	};
	const line: Brush["line"] = (points, colour, wide = 2.4, dash = []) => {
		path(points);
		on.strokeStyle = colour;
		on.lineWidth = wide;
		on.setLineDash(dash);
		on.stroke();
	};
	const fill: Brush["fill"] = (points, colour) => {
		path(points);
		on.closePath();
		on.fillStyle = colour;
		on.fill();
	};
	const mirrored = (points: Point[]) => [
		points.map(([i, d]): Point => [i, 0.3 * d]),
		points.map(([i, d]): Point => [i, 0.6 - 0.3 * d]),
	];
	return {
		line,
		fill,
		both: (points, colour, wide, dash) => {
			for (const own of mirrored(points)) line(own, colour, wide, dash);
		},
		sides: (points, colour) => {
			for (const own of mirrored(points)) fill(own, colour);
		},
	};
}

export interface Colours {
	main: string;
	trim: string;
	/** The drawn lines, on the upper and on the sole. */
	ink: string;
	soleInk: string;
	/** Where the leather catches the light. */
	shine: string;
}

/** What the laces of a kind are dyed. */
export const laceOf = (kind: string, { main, trim }: Colours) =>
	kind === "workBoots"
		? mixed(main, "#d8c9a4", 0.75)
		: kind === "leather"
			? mixed(main, "#120c0a", 0.45)
			: mixed(trim, "#ffffff", 0.4);

/** Light on a rounded toe. */
const gleam = (b: Brush, c: Colours, at: number, wide = 8) => {
	b.both(
		[
			[at - 0.9, 0.86],
			[at, 0.8],
			[at + 0.7, 0.68],
		],
		c.shine,
		wide,
	);
	b.both(
		[
			[2.6, 0.62],
			[4.4, 0.52],
		],
		c.shine,
		wide * 0.7,
	);
};

/** Crossed laces over the ridge, between two stations, in a lace stay. */
function laces(b: Brush, c: Colours, from: number, to: number, colour: string) {
	b.sides(
		[
			[from - 0.6, 1.02],
			[from - 0.3, 0.7],
			[to, 0.74],
			[to + 0.4, 1.02],
		],
		mixed(c.main, "#20140f", 0.2),
	);
	b.both(
		[
			[from - 0.6, 1],
			[from - 0.3, 0.7],
			[to, 0.74],
			[to + 0.4, 1],
		],
		c.ink,
		2,
	);
	const step = (to - from) / 3;
	for (let n = 0; n < 3; n++) {
		const at = from + step * (n + 0.25);
		for (const [a, z] of [
			[0, 0.7],
			[0.7, 0],
		] as const) {
			const cross: Point[] = [
				[at + step * a, 0.226],
				[at + step * z, 0.374],
			];
			b.line(cross, "#241a18", 13);
			b.line(cross, colour, 8);
		}
	}
}

export const uppers: Record<string, (b: Brush, c: Colours) => void> = {
	sneakers: (b, c) => {
		b.line(
			[
				[16.2, 0],
				[15.4, 0.3],
				[16.2, 0.6],
			],
			c.ink,
		);
		b.fill(
			[
				[16.2, 0],
				[15.4, 0.3],
				[16.2, 0.6],
				[19, 0.6],
				[19, 0],
			],
			c.trim,
		);
		b.line(
			[
				[16.2, 0],
				[15.4, 0.3],
				[16.2, 0.6],
			],
			c.ink,
		);
		const tab: Point[] = [
			[0, 0.5],
			[1.5, 0.56],
			[1.6, 1],
			[0, 1],
		];
		b.sides(tab, c.trim);
		b.both(tab.slice(0, 3), c.ink, 2);
		b.both(
			[
				[3.5, 0.08],
				[6, 0.36],
				[9, 0.46],
				[13.6, 0.72],
			],
			c.ink,
			2,
		);
		b.both(
			[
				[5.2, 0.08],
				[9, 0.3],
				[13.6, 0.72],
			],
			c.ink,
			2,
		);
		laces(b, c, 9.3, 13.4, laceOf("sneakers", c));
	},
	runners: (b, c) => {
		const dark = mixed(c.main, "#26222a", 0.35);
		b.sides(
			[
				[14.2, 0],
				[15.6, 0.42],
				[19, 0.5],
				[19, 0],
			],
			dark,
		);
		b.both(
			[
				[14.2, 0],
				[15.6, 0.42],
				[19, 0.5],
			],
			c.ink,
			2,
		);
		const counter: Point[] = [
			[4.4, 0],
			[3.4, 0.4],
			[2, 0.55],
			[0, 0.55],
		];
		b.sides([[0, 0], ...counter], dark);
		b.both(counter, c.ink, 2);
		const stripe: Point[] = [
			[4.4, 0.62],
			[7.5, 0.2],
			[13.8, 0.14],
			[9, 0.4],
			[6, 0.7],
		];
		b.sides(stripe, c.trim);
		b.both([...stripe, stripe[0]!], c.ink, 2);
		b.both(
			[
				[13.8, 0.5],
				[16.4, 0.72],
				[16.8, 1],
			],
			c.ink,
			2,
		);
		laces(b, c, 9.3, 13.6, laceOf("runners", c));
	},
	leather: (b, c) => {
		b.both(
			[
				[15.6, 0],
				[15, 0.6],
				[14.7, 1],
			],
			c.ink,
			2.6,
		);
		b.both(
			[
				[5, 0.06],
				[8, 0.45],
				[12.6, 0.8],
				[13, 1],
			],
			c.ink,
			2.2,
		);
		b.both(
			[
				[2.6, 0.08],
				[2, 0.95],
			],
			c.ink,
			2,
		);
		laces(b, c, 9.3, 12.4, laceOf("leather", c));
		gleam(b, c, 16.8, 10);
	},
	loafers: (b, c) => {
		gleam(b, c, 17.4);
		b.both(
			[
				[9, 0.66],
				[14, 0.68],
				[16.2, 0.76],
				[16.9, 1],
			],
			c.ink,
			2.6,
		);
		const band: Point[] = [
			[10.6, 0.04],
			[10.9, 1],
			[12.4, 1],
			[12.2, 0.04],
		];
		b.sides(band, mixed(c.main, "#20140f", 0.18));
		b.both([...band, band[0]!], c.ink, 2.2);
		b.line(
			[
				[11.6, 0.25],
				[11.6, 0.35],
			],
			c.ink,
			6,
		);
		b.both(
			[
				[2.4, 0.08],
				[2, 0.95],
			],
			c.ink,
			2,
		);
	},
	ankleBoots: (b, c) => {
		gleam(b, c, 16.2, 10);
		b.both(
			[
				[14.8, 0],
				[14.2, 0.6],
				[14, 1],
			],
			c.ink,
			2.2,
		);
		b.both(
			[
				[3, 0.05],
				[4.5, 0.55],
				[9, 0.8],
			],
			c.ink,
			2,
		);
	},
	workBoots: (b, c) => {
		b.both(
			[
				[15.2, 0],
				[14.6, 0.6],
				[14.4, 1],
			],
			c.ink,
			2.8,
		);
		b.both(
			[
				[15.7, 0],
				[15.1, 0.6],
				[14.9, 1],
			],
			c.ink,
			1.6,
			[6, 4],
		);
		b.both(
			[
				[0, 0.55],
				[4, 0.5],
				[5.5, 0.05],
			],
			c.ink,
			2.2,
		);
		b.both(
			[
				[6.5, 0.1],
				[9, 0.55],
				[12.8, 0.7],
				[13.2, 1],
			],
			c.ink,
			2.2,
		);
		gleam(b, c, 16.6);
		laces(b, c, 9.2, 12.8, laceOf("workBoots", c));
	},
	tallBoots: (b, c) => {
		gleam(b, c, 16.2, 10);
		b.both(
			[
				[14.6, 0],
				[14, 0.6],
				[13.8, 1],
			],
			c.ink,
			2,
		);
		b.both(
			[
				[9.2, 0.82],
				[11.4, 0.96],
			],
			c.ink,
			1.6,
		);
	},
	flats: (b, c) => {
		b.both(
			[
				[2, 0.93],
				[9, 0.93],
			],
			c.ink,
			2,
		);
		b.both(
			[
				[16, 0.7],
				[17.5, 0.62],
			],
			c.shine,
			9,
		);
		const bow: Point[] = [
			[9.6, 0.24],
			[10.6, 0.3],
			[9.6, 0.36],
			[9.6, 0.24],
		];
		b.line(bow, c.ink, 2.4);
		b.line(
			[
				[11.6, 0.24],
				[10.6, 0.3],
				[11.6, 0.36],
				[11.6, 0.24],
			],
			c.ink,
			2.4,
		);
	},
	slipOns: (b, c) => {
		const gore: Point[] = [
			[8.6, 0.55],
			[10.8, 0.62],
			[11.4, 0.92],
			[8.9, 0.94],
		];
		b.sides(gore, mixed(c.main, "#20140f", 0.35));
		b.both([...gore, gore[0]!], c.ink, 2);
		b.both(
			[
				[11.4, 0.92],
				[14.4, 0.7],
				[15.6, 1],
			],
			c.ink,
			2.2,
		);
		b.both(
			[
				[3, 0.05],
				[2.4, 0.95],
			],
			c.ink,
			2,
		);
		b.sides(
			[
				[0, 0.5],
				[1.4, 0.55],
				[1.4, 1],
				[0, 1],
			],
			c.trim,
		);
	},
	sandals: (b, c) => {
		for (const v of [0.075, 0.225])
			b.line(
				[
					[0, v],
					[19, v],
				],
				c.ink,
				2,
				[7, 5],
			);
	},
};
