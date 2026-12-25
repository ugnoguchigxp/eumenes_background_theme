/** What each detail of a top or a coat puts on its front. */
import { sash } from "./wear-attach";
import { along } from "./wear-body";
import type { Detail, TopCut } from "./wear-kind";
import type { Inks } from "./wear-lines";
import { cables } from "./wear-cloth";
import { lightness, type Pen, shade, type Spot } from "./wear-paint";
import { necks, sideNeck } from "./wear-rings";

/** Zips, studs and buckles. */
export const steel = "#bdb8ae";

/** The height of the neckline at a distance from the middle. */
function necked(cut: TopCut, c: number) {
	const neck = necks[cut.neck];
	const t = Math.min(1, Math.abs(c) / neck.half);
	return neck.front + (sideNeck - neck.front) * neck.shape(t);
}
/** A line a little below the neckline. */
export function underNeck(cut: TopCut, deep: number): Spot[] {
	const half = necks[cut.neck].half + deep * 0.6;
	return Array.from({ length: 21 }, (_, i) => {
		const c = ((i - 10) / 10) * half;
		return [c, necked(cut, c * (necks[cut.neck].half / half)) - deep];
	});
}
/** Teeth or ridges across a band. */
export function ridges(
	pen: Pen,
	from: number,
	to: number,
	low: number,
	high: number,
	ink: string,
) {
	for (let c = from; c < to; c += 0.0125)
		pen.line(
			[
				[c, low + 0.004],
				[c, high - 0.004],
			],
			ink,
			0.0026,
		);
}
export const button = (
	pen: Pen,
	c: number,
	v: number,
	ink: Inks,
	r = 0.0072,
) => {
	pen.dot(c, v, r + 0.0022, ink.line);
	pen.dot(c, v, r, lightness(ink.colour) > 0.5 ? ink.light : ink.trim);
};
/** A flap over a pocket, its lower edge coming to a soft point. */
function flap(pen: Pen, c: number, v: number, wide: number, ink: Inks) {
	const shape: Spot[] = [
		[c - wide / 2, v],
		[c + wide / 2, v],
		[c + wide / 2, v - 0.022],
		[c, v - 0.033],
		[c - wide / 2, v - 0.022],
		[c - wide / 2, v],
	];
	pen.area(
		shape.map(([a, b]) => [a, b - 0.006]),
		ink.fold,
	);
	pen.area(shape, ink.colour);
	pen.line(shape, ink.line);
}
const pocket = (
	pen: Pen,
	c: number,
	top: number,
	wide: number,
	deep: number,
	ink: Inks,
) =>
	pen.line(
		[
			[c - wide / 2, top],
			[c - wide / 2, top - deep],
			[c, top - deep - 0.012],
			[c + wide / 2, top - deep],
			[c + wide / 2, top],
			[c - wide / 2, top],
		],
		ink.line,
		0.0032,
	);

/** Rows of seams with something soft between them: each swells over the next, and lies in shade below. */
export function quilted(
	pen: Pen,
	[left, right]: Spot,
	[from, to]: [number, number],
	ink: Inks,
) {
	const step = (to - from) / Math.round((to - from) / 0.068);
	for (let v = to; v > from + step / 2; v -= step) {
		pen.area(
			[
				[left, v],
				[right, v],
				[right, v + 0.017],
				[left, v + 0.017],
			],
			ink.fold,
		);
		pen.line(
			[
				[left, v],
				[right, v],
			],
			ink.line,
			0.0028,
		);
	}
}
/** A band of another colour along a lower edge. */
export function banded(
	pen: Pen,
	[left, right]: Spot,
	low: number,
	ink: Inks,
	deep = 0.03,
) {
	pen.area(
		[
			[left, low],
			[right, low],
			[right, low + deep],
			[left, low + deep],
		],
		ink.trim,
	);
	pen.line(
		[
			[left, low + deep],
			[right, low + deep],
		],
		ink.line,
		0.0026,
	);
}

type Drawn = (pen: Pen, cut: TopCut, ink: Inks) => void;
/** What each detail puts on the front; the back is the plain other half of the ring. */
export const onBody: Partial<Record<Detail, Drawn>> = {
	/** One of another colour over the shirt: the sleeves and what its V leaves free stay the shirt's. */
	waistcoat: (pen, cut, ink) => {
		const low = cut.hem - 0.01;
		const edge = shade(ink.trim, -0.45);
		for (const way of [-1, 1]) {
			const to = (spots: Spot[]) => spots.map(([c, v]): Spot => [way * c, v]);
			const opening = to([
				[0, 1.262],
				[0.038, 1.34],
				[0.07, 1.41],
				[0.084, 1.52],
			]);
			const armhole = to([
				[0.128, 1.52],
				[0.122, 1.4],
				[0.134, 1.32],
				[0.17, 1.265],
				[0.21, 1.265],
				[0.25, 1.32],
				[0.262, 1.4],
				[0.256, 1.52],
			]);
			const rest = to([
				[0.5, 1.52],
				[0.5, low],
				[0, low],
			]);
			pen.area([...opening, ...armhole, ...rest], ink.trim);
			pen.line(opening, edge, 0.005);
			pen.line(armhole, edge, 0.004);
			pen.line(
				to([
					[0.075, 1.085],
					[0.135, 1.095],
				]),
				edge,
				0.006,
			);
		}
		pen.line(
			[
				[-0.012, 1.25],
				[-0.012, low],
			],
			edge,
			0.0032,
		);
		for (let v = 1.236; v > cut.hem + 0.02; v -= 0.045)
			pen.dot(0, v, 0.0062, edge);
	},
	placket: (pen, cut, ink) => {
		for (const c of [-0.014, 0.014])
			pen.line(
				[
					[c, necked(cut, 0) - 0.008],
					[c, cut.hem],
				],
				ink.line,
				0.0027,
			);
	},
	buttons: (pen, cut, ink) => {
		if (cut.open && cut.collar === "lapel") {
			// Dark ones, as jackets have: light dots would read as holes.
			const own = { ...ink, trim: ink.line, light: ink.line };
			for (const v of [1.085, 1.0]) button(pen, 0.012, v, own, 0.0085);
			return;
		}
		const top = cut.neck === "v" && cut.open ? 1.14 : necked(cut, 0) - 0.045;
		const at = cut.open ? 0.015 : 0;
		for (let v = top; v > cut.hem + 0.06; v -= 0.088) button(pen, at, v, ink);
	},
	belted: (pen, cut, ink) => {
		if (cut.waist === undefined) return;
		// One side of the front lies over the other: its edge runs on from the lapel to the hem.
		const shuts = cut.open?.find(([, gap]) => gap >= 0)?.[0];
		if (shuts) {
			const edge: Spot[] = [
				[0, shuts],
				[0.034, cut.waist],
				[0.04, cut.hem],
			];
			pen.line(
				edge.map(([c, v]): Spot => [c + 0.007, v]),
				ink.fold,
				0.01,
			);
			pen.line(edge, ink.line, 0.005);
		}
		for (const v of [
			cut.waist + sash.up + 0.002,
			cut.waist + sash.up - sash.deep + 0.002,
		])
			pen.line(
				[
					[-0.5, v],
					[0.5, v],
				],
				ink.line,
				0.0026,
			);
	},
	buttonsDouble: (pen, _cut, ink) => {
		for (const v of [1.26, 1.17, 0.99])
			for (const c of [-0.05, 0.05]) button(pen, c, v, ink, 0.0095);
	},
	zip: (pen, cut, ink) => {
		// Of what is left open above, only the closed part has it.
		const top =
			cut.open?.findLast(([, gap]) => gap <= 0)?.[0] ?? necked(cut, 0);
		pen.line(
			[
				[0, top],
				[0, cut.hem],
			],
			ink.line,
			0.009,
		);
		for (let v = cut.hem + 0.008; v < top; v += 0.011)
			pen.line(
				[
					[-0.0022, v],
					[0.0022, v],
				],
				"#b3a78c",
				0.0036,
			);
		pen.dot(0, top - 0.035, 0.0065, "#b3a78c");
	},
	zipAside: (pen, cut, ink) => {
		onBody.epaulets!(pen, cut, ink);
		// Its teeth show all along both edges, up to where the lapels turn over.
		for (const way of [-1, 1])
			pen.line(
				[cut.hem, 1.1, 1.24].map((v): Spot => [
					way * (along(cut.open!, v) + 0.007),
					v,
				]),
				steel,
				0.0062,
			);
		for (const [c, to] of [
			[0.052, -0.012],
			[-0.05, -0.02],
		]) {
			pen.line(
				[
					[c!, 1.33],
					[to!, cut.hem],
				],
				ink.line,
				0.012,
			);
			pen.line(
				[
					[c!, 1.33],
					[to!, cut.hem],
				],
				steel,
				0.0066,
			);
		}
		// Its pockets: one aslant on the breast, two at the waist, and the belt that hangs at its hem.
		for (const [a, b] of [
			[
				[0.085, 1.29],
				[0.135, 1.325],
			],
			[
				[0.085, 1.045],
				[0.125, 1.125],
			],
			[
				[-0.085, 1.045],
				[-0.125, 1.125],
			],
		] as [Spot, Spot][]) {
			pen.line([a, b], ink.line, 0.0095);
			pen.line([a, b], steel, 0.0042);
			pen.dot(a[0], a[1] - 0.006, 0.0052, steel);
		}
		for (const way of [-1, 1]) {
			// The belt: two seams round the hem, and its buckle before the hip.
			for (const v of [cut.hem + 0.006, cut.hem + 0.04])
				pen.line(
					[
						[way * 0.04, v],
						[way * 0.5, v],
					],
					ink.line,
					0.0036,
				);
			const [near, far] = [way * 0.085, way * 0.112];
			pen.line(
				[
					[near, cut.hem + 0.009],
					[far, cut.hem + 0.009],
					[far, cut.hem + 0.037],
					[near, cut.hem + 0.037],
					[near, cut.hem + 0.009],
				],
				steel,
				0.005,
			);
			pen.dot(way * 0.068, cut.hem + 0.023, 0.005, steel);
		}
	},
	/** A broad flap over the zip, held by press studs. */
	stormFlap: (pen, cut, ink) => {
		const top = necked(cut, 0) - 0.004;
		pen.area(
			[
				[-0.03, top],
				[-0.018, top],
				[-0.018, cut.hem],
				[-0.03, cut.hem],
			],
			ink.fold,
		);
		for (const c of [-0.02, 0.026])
			pen.line(
				[
					[c, top],
					[c, cut.hem],
				],
				ink.line,
				0.0036,
			);
		for (let v = top - 0.05; v > cut.hem + 0.04; v -= 0.12)
			pen.dot(0.014, v, 0.005, ink.line);
	},
	chestZips: (pen, _cut, ink) => {
		for (const way of [-1, 1]) {
			const run: Spot[] = [
				[way * 0.052, 1.315],
				[way * 0.054, 1.185],
			];
			pen.line(run, ink.line, 0.0125);
			pen.line(run, shade(ink.line, 0.3), 0.0036);
			pen.dot(way * 0.052, 1.31, 0.0055, shade(ink.line, 0.45));
		}
		// The seam across the shoulders.
		pen.line(
			[
				[-0.3, 1.36],
				[-0.03, 1.348],
			],
			ink.line,
			0.0028,
		);
		pen.line(
			[
				[0.034, 1.348],
				[0.3, 1.36],
			],
			ink.line,
			0.0028,
		);
	},
	chestPocket: (pen, _cut, ink) => {
		pocket(pen, 0.078, 1.292, 0.066, 0.07, ink);
	},
	chestFlaps: (pen, _cut, ink) => {
		for (const c of [-0.074, 0.074]) {
			pocket(pen, c, 1.28, 0.072, 0.072, ink);
			flap(pen, c, 1.3, 0.076, ink);
			button(pen, c, 1.283, ink, 0.0048);
		}
	},
	lowFlaps: (pen, cut, ink) => {
		const at = Math.max(0.94, cut.hem + 0.16);
		for (const c of [-0.118, 0.118]) flap(pen, c, at, 0.092, ink);
	},
	fourPockets: (pen, cut, ink) => {
		for (const [c, top, wide, deep] of [
			[0.1, 1.275, 0.1, 0.1],
			[0.108, cut.hem + 0.265, 0.118, 0.115],
		] as const)
			for (const way of [-1, 1]) {
				pocket(pen, way * c, top, wide, deep, ink);
				flap(pen, way * c, top + 0.012, wide + 0.01, ink);
				button(pen, way * c, top - 0.008, ink, 0.0055);
			}
	},
	patchPockets: (pen, cut, ink) => {
		const top = cut.hem < 0.6 ? 0.96 : cut.hem + 0.21;
		for (const c of [-0.115, 0.115]) {
			pocket(pen, c, top, 0.13, 0.14, ink);
			pen.line(
				[
					[c - 0.065, top - 0.026],
					[c + 0.065, top - 0.026],
				],
				ink.line,
				0.0026,
			);
		}
	},
	welt: (pen, cut, ink) => {
		const at = Math.max(1.0, cut.hem + 0.13);
		for (const way of [-1, 1])
			pen.line(
				[
					[way * 0.104, at + 0.045],
					[way * 0.126, at - 0.05],
				],
				ink.line,
				0.0034,
			);
	},
	/** The narrow pocket on the left breast of a jacket. */
	breast: (pen, _cut, ink) =>
		pen.line(
			[
				[0.075, 1.262],
				[0.135, 1.272],
			],
			ink.line,
			0.005,
		),
	kangaroo: (pen, cut, ink) => {
		const [low, high] = [cut.hem + 0.05, cut.hem + 0.18];
		for (const way of [-1, 1]) {
			pen.line(
				[
					[0, high],
					[way * 0.062, high],
				],
				ink.line,
			);
			pen.bent(
				[way * 0.062, high],
				[way * 0.075, low + 0.05],
				[way * 0.12, low + 0.035],
				ink.line,
				0.0042,
			);
			pen.line(
				[
					[way * 0.12, low + 0.035],
					[way * 0.12, low],
				],
				ink.line,
			);
			pen.crease(
				[way * 0.064, high - 0.012],
				[way * 0.114, low + 0.045],
				0.014,
				ink.fold,
				way * 0.18,
			);
		}
		pen.line(
			[
				[-0.12, low],
				[0.12, low],
			],
			ink.line,
		);
	},
	drawstrings: (pen, cut, ink) => {
		for (const [c, low] of [
			[-0.026, 1.215],
			[0.026, 1.245],
		]) {
			const top = necked(cut, c!) - 0.012;
			pen.bent([c!, top], [c! * 1.3, 1.33], [c!, low!], ink.line, 0.0078);
			pen.bent([c!, top], [c! * 1.3, 1.33], [c!, low!], ink.light, 0.0034);
			pen.line(
				[
					[c!, low!],
					[c!, low! - 0.022],
				],
				ink.line,
				0.0085,
			);
			pen.dot(c!, top, 0.007, ink.line);
		}
	},
	ribHem: (pen, cut, ink) => {
		const top = cut.hem + 0.048;
		pen.line(
			[
				[-0.5, top],
				[0.5, top],
			],
			ink.line,
		);
		ridges(pen, -0.5, 0.5, cut.hem, top, ink.fold);
	},
	stitch: (pen, cut, ink) => {
		const { thread } = ink;
		const run = (spots: Spot[]) => pen.line(spots, thread, 0.0022);
		for (const v of [1.338, cut.hem + 0.042])
			run([
				[-0.5, v],
				[0.5, v],
			]);
		for (const c of [-0.112, -0.04, 0.04, 0.112])
			run([
				[c * 0.9, 1.336],
				[c * (Math.abs(c) > 0.1 ? 0.92 : 1.5), cut.hem + 0.044],
			]);
		for (const c of [-0.024, 0.024])
			run([
				[c, necked(cut, 0) - 0.02],
				[c, cut.hem],
			]);
	},
	knit: (pen, cut, ink) =>
		cables(pen, [1, pen.chart.top - cut.hem], ink.colour),
	vBand: (pen, cut, ink) => {
		for (const [deep, wide, colour] of [
			[0.012, 0.022, ink.trim],
			[0.026, 0.003, ink.line],
		] as const)
			pen.line(underNeck(cut, deep), colour, wide);
		for (const way of [-1, 1])
			pen.bent(
				[way * 0.12, 1.45],
				[way * 0.085, 1.33],
				[way * 0.14, 1.25],
				ink.line,
				0.003,
			);
	},
	openBand: (pen, cut, ink) => {
		// It goes along the edge, up round the neck as well.
		const edge = cut.open ?? [
			[cut.hem, 0],
			[1.5, 0],
		];
		for (const way of [-1, 1])
			pen.line(
				[[cut.hem, edge[0]![1]], ...edge].map(([y, x]): Spot => [
					way * (x! + 0.026),
					y!,
				]),
				ink.line,
				0.003,
			);
		if (cut.cuff !== "rib") return;
		// Knitted: ribs lie across it, and stand on the hem.
		for (const way of [-1, 1])
			for (let v = cut.hem + 0.05; v < 1.42; v += 0.0125) {
				const x = along(edge, v);
				pen.line(
					[
						[way * (x + 0.004), v],
						[way * (x + 0.022), v],
					],
					ink.fold,
					0.0026,
				);
			}
		if (cut.hem < 0.6) onBody.ribHem!(pen, cut, ink);
	},
	embroidery: (pen, cut, ink) => embroidered(pen, cut, ink),
	aslant: (pen, cut, ink) => {
		const way: Spot[] = [
			[-0.048, 1.46],
			[-0.044, 1.36],
			[0.074, cut.hem],
		];
		pen.line(way, ink.line, 0.009);
		pen.line(way, ink.trim, 0.0042);
	},
	hemBand: (pen, cut, ink) =>
		banded(pen, [-0.5, 0.5], cut.hem, ink, cut.hem < 0.3 ? 0.05 : 0.034),
	quilt: (pen, cut, ink) =>
		quilted(pen, [-0.5, 0.5], [cut.hem + 0.05, 1.36], ink),
	seamWaist: (pen, cut, ink) => {
		pen.line(
			[
				[-0.5, cut.waist!],
				[0.5, cut.waist!],
			],
			ink.line,
			0.004,
		);
		// What is gathered into it opens downward: a deep fold between two short ones.
		for (let k = 0; k < 33; k++) {
			const c = -0.48 + k * 0.03;
			const long = k % 3 ? 0.07 + 0.05 * pen.roll(k, 61) : 0.2;
			pen.crease(
				[c, cut.waist! - 0.003],
				[c * 1.05, cut.waist! - long],
				k % 3 ? 0.008 : 0.013,
				k % 3 ? ink.line : ink.fold,
				0.04,
			);
		}
	},
	tiers: (pen, cut, ink) => {
		const long = cut.waist! - cut.hem;
		for (const [at, step] of [
			[cut.hem + long * 0.36, 0.034],
			[cut.hem + long * 0.14, 0.028],
		] as const) {
			pen.line(
				[
					[-0.5, at],
					[0.5, at],
				],
				ink.line,
				0.0045,
			);
			for (let c = -0.49; c < 0.5; c += step)
				pen.crease(
					[c, at - 0.003],
					[c + 0.004, at - 0.05],
					0.009,
					ink.fold,
					0.1,
				);
		}
	},
	wrap: (pen, cut, ink) => {
		const half = necks[cut.neck].half;
		pen.line(
			[
				[-half, 1.45],
				[0.004, necks[cut.neck].front],
				[0.082, cut.waist! + 0.02],
			],
			ink.line,
			0.0042,
		);
		pen.bent(
			[0.05, cut.waist!],
			[0.13, cut.waist! - 0.4],
			[0.02, cut.hem],
			ink.line,
			0.0042,
		);
		pen.crease(
			[0.062, cut.waist! - 0.05],
			[0.075, cut.hem + 0.12],
			0.028,
			ink.fold,
			-0.08,
		);
	},
	/** Straps on the shoulders, buttoned by the neck. */
	epaulets: (pen, _cut, ink) => {
		for (const way of [-1, 1]) {
			pen.line(
				[
					[way * 0.19, 1.388],
					[way * 0.118, 1.42],
					[way * 0.108, 1.408],
					[way * 0.114, 1.394],
					[way * 0.186, 1.362],
				],
				ink.line,
				0.0028,
			);
			button(pen, way * 0.122, 1.406, ink, 0.0055);
		}
	},
	tabs: (pen, cut, ink) => {
		for (const way of [-1, 1])
			pen.line(
				[
					[way * 0.13, cut.hem + 0.075],
					[way * 0.19, cut.hem + 0.075],
					[way * 0.19, cut.hem + 0.05],
					[way * 0.13, cut.hem + 0.05],
					[way * 0.13, cut.hem + 0.075],
				],
				ink.line,
				0.0028,
			);
	},
};

/** Flowers and leaves stitched across the breast and round the neck. */
function embroidered(pen: Pen, cut: TopCut, ink: Inks) {
	const red = "#a8433a";
	const green = "#5f7650";
	const gold = "#c48f3e";
	const blue = "#4f6590";
	const flower = (c: number, v: number, r: number, petal: string) => {
		for (let k = 0; k < 6; k++)
			pen.dot(
				c + Math.cos(k) * r * 0.75,
				v + Math.sin(k) * r * 0.75,
				r * 0.55,
				petal,
			);
		pen.dot(c, v, r * 0.45, gold);
	};
	const leafAt = (c: number, v: number, to: Spot) =>
		pen.fold([c, v], to, 0.016, green, 0.15);
	for (const way of [-1, 1]) {
		// One stem winds from the middle up to the shoulder, one down to the side.
		pen.bent([0, 1.22], [way * 0.07, 1.225], [way * 0.128, 1.35], green);
		pen.bent([0, 1.2], [way * 0.06, 1.13], [way * 0.115, 1.17], green);
		for (const [c, v, r, petal] of [
			[0.042, 1.262, 0.027, red],
			[0.09, 1.305, 0.022, gold],
			[0.098, 1.243, 0.016, blue],
			[0.128, 1.352, 0.017, red],
			[0.056, 1.185, 0.019, gold],
			[0.108, 1.18, 0.018, red],
			[0.158, 1.31, 0.013, gold],
			[0.15, 1.265, 0.015, red],
			[0.148, 1.215, 0.013, blue],
			[0.022, 1.3, 0.013, blue],
			[0.062, 1.34, 0.013, red],
			[0.034, 1.13, 0.014, red],
			[0.08, 1.135, 0.013, gold],
		] as const) {
			leafAt(way * c, v, [way * (c + r + 0.02), v - r - 0.008]);
			leafAt(way * c, v, [way * (c - r - 0.014), v - r - 0.002]);
			leafAt(way * c, v, [way * (c + r + 0.014), v + r + 0.006]);
			flower(way * c, v, r, petal);
		}
	}
	flower(0, 1.212, 0.025, red);
	flower(0, 1.152, 0.014, blue);
	for (const [deep, colour] of [
		[0.01, red],
		[0.024, green],
	] as const)
		pen.line(underNeck(cut, deep), colour, 0.006);
	pen.line(
		[
			[-0.5, cut.hem + 0.035],
			[0.5, cut.hem + 0.035],
		],
		ink.line,
		0.003,
	);
}
