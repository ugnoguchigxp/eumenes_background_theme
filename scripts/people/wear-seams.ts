/** What is drawn on trousers, skirts and overalls: waistbands, pockets, seams and folds. */
import { hipFolds, legFolds } from "./wear-folds";
import { bibHalf } from "./wear-body";
import type { BottomCut, Kind } from "./wear-kind";
import { hipsRound, legRound, split } from "./wear-legs";
import { border, type Inks, striped } from "./wear-lines";
import { lightness, type Pen, type Spot } from "./wear-paint";

/** Across the picture of a leg: the front, the outside, the back. */
const ahead = -legRound / 4;
const behind = legRound / 4;

function waist(pen: Pen, kind: Kind, cut: BottomCut, ink: Inks) {
	const has = (d: Kind["details"][number]) => kind.details.includes(d);
	const under = cut.top - 0.036;
	const across = (v: number, wide = 0.0034) =>
		pen.line(
			[
				[-hipsRound / 2, v],
				[hipsRound / 2, v],
			],
			ink.line,
			wide,
		);
	if (has("waistband") || has("waistCord")) across(under);
	if (has("waistCord")) {
		for (let c = -0.46; c < 0.47; c += 0.013)
			pen.line(
				[
					[c, cut.top - 0.004],
					[c, under + 0.004],
				],
				ink.fold,
				0.0026,
			);
		const cord = lightness(ink.colour) > 0.5 ? ink.line : ink.light;
		for (const way of [-1, 1])
			pen.bent(
				[way * 0.008, under + 0.012],
				[way * 0.03, under - 0.03],
				[way * 0.018, under - 0.085],
				cord,
				0.0055,
			);
	}
	if (has("beltLoops"))
		for (const c of [-0.36, -0.2, -0.075, 0.075, 0.2, 0.36, 0.475])
			pen.line(
				[
					[c, cut.top + 0.004],
					[c, under - 0.008],
				],
				ink.line,
				0.0058,
			);
	if (has("waistband") && has("fly"))
		pen.dot(0, cut.top - 0.019, 0.0075, "#b3a78c");
}

function pockets(pen: Pen, kind: Kind, cut: BottomCut, ink: Inks) {
	const has = (d: Kind["details"][number]) => kind.details.includes(d);
	if (has("seamless")) return;
	const under = cut.top - 0.036;
	const { thread } = ink;
	if (has("fly") || cut.shape === "trousers") {
		pen.line(
			[
				[0.002, under],
				[0.002, 0.8],
			],
			ink.line,
			0.003,
		);
		if (has("fly"))
			pen.bent(
				[0.03, under],
				[0.034, 0.87],
				[0.003, 0.845],
				has("stitch") ? thread : ink.line,
				0.0028,
			);
	}
	for (const way of [-1, 1]) {
		if (has("slant"))
			pen.line(
				[
					[way * 0.125, under],
					[way * 0.19, under - 0.11],
				],
				ink.line,
				0.0042,
			);
		if (has("coins")) {
			pen.bent(
				[way * 0.09, under],
				[way * 0.105, under - 0.09],
				[way * 0.2, under - 0.085],
				ink.line,
				0.004,
			);
			pen.bent(
				[way * 0.082, under],
				[way * 0.097, under - 0.1],
				[way * 0.2, under - 0.096],
				thread,
				0.002,
			);
		}
		// Back pockets.
		if (cut.shape === "trousers") {
			const c = way * 0.37;
			const top = under - 0.045;
			pen.line(
				[
					[c - 0.055, top],
					[c - 0.055, top - 0.09],
					[c, top - 0.11],
					[c + 0.055, top - 0.09],
					[c + 0.055, top],
					[c - 0.055, top],
				],
				has("stitch") ? thread : ink.line,
				0.003,
			);
		}
	}
}

/** Where hanging cloth folds: how far round, how much of the way up, and how wide. */
const hanging = [
	[-0.38, 1, 0.014],
	[-0.25, 0.7, 0.022],
	[-0.12, 0.9, 0.016],
	[0.09, 0.75, 0.02],
	[0.21, 1, 0.016],
	[0.34, 0.8, 0.022],
	[0.45, 0.9, 0.016],
] as const;

function legs(pen: Pen, kind: Kind, cut: BottomCut, ink: Inks) {
	const has = (d: Kind["details"][number]) => kind.details.includes(d);
	const { thread } = ink;
	const around = (v: number, colour = ink.line, wide = 0.0036) =>
		pen.line(
			[
				[-legRound / 2, v],
				[legRound / 2, v],
			],
			colour,
			wide,
		);
	const down = (c: number, from: number, to: number, colour = ink.line) =>
		pen.line(
			[
				[c, from],
				[c, to],
			],
			colour,
			0.0028,
		);
	legFolds(pen, kind, cut, ink.fold, [ahead, behind, split]);
	// The seam down the outside.
	down(0.004, split, cut.hem, ink.fold);
	if (has("crease") && cut.hem < 0.6)
		for (const c of [ahead, behind]) down(c, 0.7, cut.hem + 0.01);
	if (has("stitch")) {
		down(-0.008, split, cut.hem, thread);
		down(0.012, split, cut.hem, thread);
		around(cut.hem + 0.016, thread, 0.0022);
	} else if (!has("cuffRib")) around(cut.hem + 0.02, ink.line, 0.0024);
	if (has("sideStripes")) striped(pen, -0.044, split, cut.hem, ink);
	if (has("turnup")) {
		pen.area(
			[
				[-legRound / 2, cut.hem - 0.01],
				[legRound / 2, cut.hem - 0.01],
				[legRound / 2, cut.hem + 0.05],
				[-legRound / 2, cut.hem + 0.05],
			],
			ink.light,
		);
		around(cut.hem + 0.052, ink.line, 0.0045);
		if (has("stitch")) around(cut.hem + 0.036, thread, 0.0022);
	}
	if (has("cuffRib")) {
		around(cut.hem + 0.048);
		for (let c = -0.27; c < 0.28; c += 0.012)
			down(c, cut.hem + 0.044, cut.hem, ink.fold);
	}
}

/** The pocket that stands off a leg. */
function cargo(pen: Pen, ink: Inks) {
	const [top, low] = [0.665, 0.535];
	const [a, b] = [-0.104, 0.024];
	const middle = (a + b) / 2;
	pen.area(
		[
			[a, top],
			[b, top],
			[b, low],
			[a, low],
		],
		ink.colour,
	);
	pen.line(
		[
			[a, top],
			[a, low],
			[b, low],
			[b, top],
			[a, top],
		],
		ink.line,
	);
	pen.area(
		[
			[a - 0.006, top + 0.006],
			[b + 0.006, top + 0.006],
			[b + 0.006, top - 0.03],
			[a - 0.006, top - 0.03],
		],
		ink.light,
	);
	pen.line(
		[
			[a - 0.006, top - 0.03],
			[b + 0.006, top - 0.03],
		],
		ink.line,
	);
	pen.dot(middle, top - 0.017, 0.006, ink.line);
	pen.line(
		[
			[middle, top - 0.034],
			[middle, low],
		],
		ink.line,
		0.0028,
	);
}

/** The long folds of a skirt, or its pleats. */
function skirtLines(pen: Pen, kind: Kind, cut: BottomCut, ink: Inks) {
	const top = cut.top - 0.04;
	if (cut.pleats) {
		const step = hipsRound / cut.pleats;
		for (let i = 0; i < cut.pleats; i++) {
			const c = -hipsRound / 2 + i * step;
			// One side of each pleat lies in the shade of the next: most below, and not of all of them as high.
			const high = [1, 0.62, 0.86, 0.5, 0.74][i % 5]!;
			const up = cut.hem + (top - cut.hem) * high;
			const wide = step * (0.1 + 0.07 * pen.roll(i, 3));
			pen.brush(
				[
					[c + step * 0.77 - wide, cut.hem - 0.01],
					[c + step * 0.76 - wide * 0.6, (cut.hem + up) / 2],
					[c + step * 0.75, up],
				],
				[wide, wide * 0.62, 0],
				ink.fold,
			);
			pen.line(
				[
					[c + step * 0.75, top],
					[c + step * 0.77, cut.hem],
				],
				ink.line,
				0.0026,
			);
		}
	}
	// What is not pressed into pleats falls in folds of its own.
	else
		for (const [c, much, wide] of hanging) {
			const at = (c * hipsRound) / 0.96;
			pen.crease(
				[at * 1.1, cut.hem - 0.01],
				[at * 0.75, cut.hem + (top - cut.hem) * much * 0.8],
				wide,
				ink.fold,
				c > 0 ? 0.03 : -0.03,
			);
		}
	if (kind.details.includes("hemBand"))
		border(pen, (a, l) => [l - 0.5, cut.hem + 0.13 + a], [0.066, 1], ink);
	pen.line(
		[
			[-hipsRound / 2, top],
			[hipsRound / 2, top],
		],
		ink.line,
		0.004,
	);
}
/** The pin that holds the lap of a kilt. */
export const pinned = (pen: Pen, cut: BottomCut) =>
	pen.within(() => {
		const [from, to]: [Spot, Spot] = [
			[-0.106, cut.hem + 0.115],
			[-0.094, cut.hem + 0.055],
		];
		pen.line([from, to], "#2b2624", 0.0062);
		pen.line([from, to], "#a89c82", 0.003);
		pen.dot(from[0], from[1], 0.0052, "#2b2624");
		pen.dot(from[0], from[1], 0.003, "#a89c82");
	});

/** The pocket and the stitching of the chest of a pair of overalls, on the body chart. */
function bibLines(pen: Pen, cut: BottomCut, ink: Inks) {
	const { thread } = ink;
	const run = (spots: Spot[], colour = thread, wide = 0.0022) =>
		pen.line(spots, colour, wide);
	pen.within(() => {
		const sides = (off: number) =>
			[1, -1].map((way) =>
				Array.from({ length: 8 }, (_, i): Spot => {
					const y = cut.top + ((1.278 - cut.top) * i) / 7;
					return [way * (bibHalf(y) - off), y];
				}),
			);
		// Its shade falls into the gathers over the waist.
		for (const way of [-1, 1]) {
			pen.brush(
				[
					[way * 0.13, cut.top],
					[way * 0.105, 1.13],
					[way * 0.098, 1.18],
				],
				[0.014, 0.01, 0],
				ink.fold,
				ink.line,
			);
			pen.brush(
				[
					[way * 0.05, cut.top],
					[way * 0.045, 1.1],
					[way * 0.05, 1.125],
				],
				[0.009, 0.006, 0],
				ink.fold,
			);
		}
		for (const side of sides(0.003)) run(side, ink.line, 0.003);
		for (const side of [...sides(0.012), ...sides(0.02)]) run(side);
		for (const v of [1.264, 1.252])
			run([
				[-0.1, v],
				[0.1, v],
			]);
		const [half, top, low] = [0.078, 1.24, 1.138];
		const pocket = (off: number): Spot[] => [
			[-half + off, top - off],
			[-half + off, low + 0.022],
			[-half + 0.012 + off * 0.8, low + 0.004 + off * 0.7],
			[-half + 0.026, low + off],
			[half - 0.026, low + off],
			[half - 0.012 - off * 0.8, low + 0.004 + off * 0.7],
			[half - off, low + 0.022],
			[half - off, top - off],
			[-half + off, top - off],
		];
		run(pocket(0), ink.line, 0.0036);
		run(pocket(0.007));
		run([
			[-half, top - 0.016],
			[half, top - 0.016],
		]);
		// Room for a pen, and for a rule.
		for (const c of [-0.034, 0.03])
			run([
				[c, top],
				[c, low],
			]);
	});
}

export function bottomLines(
	charts: { hips: Pen; leg: Pen; body: Pen; pocket: Pen },
	kind: Kind,
	cut: BottomCut,
	ink: Inks,
) {
	if (cut.shape === "skirt") {
		charts.body.within(() => skirtLines(charts.body, kind, cut, ink));
		return;
	}
	charts.hips.within(() => {
		hipFolds(charts.hips, kind, cut, ink.fold, hipsRound);
		waist(charts.hips, kind, cut, ink);
		pockets(charts.hips, kind, cut, ink);
		// The seam between the legs, from where the front closes down into the fork.
		charts.hips.line(
			[
				[0, 0.93],
				[0.002, 0.87],
				[0, 0.8],
			],
			ink.line,
			0.0026,
		);
	});
	charts.leg.within(() => legs(charts.leg, kind, cut, ink));
	if (kind.details.includes("cargo"))
		charts.pocket.within(() => cargo(charts.pocket, ink));
	if (cut.bib) bibLines(charts.body, cut, ink);
}
