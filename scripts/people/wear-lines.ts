/** What is drawn on a top or a coat: its details, and the folds of the cloth. */
import { draped } from "./wear-attach";
import { along } from "./wear-body";
import { crossedLines } from "./wear-crossed-lines";
import {
	banded,
	button,
	onBody,
	quilted,
	ridges,
	underNeck,
} from "./wear-details";
import { bodyFolds, sleeveFolds } from "./wear-folds";
import type { Kind, TopCut } from "./wear-kind";
import { cables } from "./wear-cloth";
import { lightness, type Pen, shade, type Spot, toned } from "./wear-paint";
import { round, sleeveEnd } from "./wear-sleeve";

export interface Inks {
	colour: string;
	trim: string;
	/** Seams and outlines, the shade of a fold, and the light side of one. */
	line: string;
	fold: string;
	light: string;
	/** What is sewn to be seen. */
	thread: string;
	/** A pattern goes over all of the cloth: only slim shades leave it whole. */
	busy: boolean;
	/** The wearer fills it: nothing bunches about the waist. */
	stout: boolean;
}
/** Golden on denim and on the colours of work clothes; on black, grey and pale cloth in its own tone. */
function threadOn(colour: string, line: string) {
	if (lightness(colour) > 0.55) return line;
	const [r, g, b] = [1, 3, 5].map((k) =>
		Number.parseInt(colour.slice(k, k + 2), 16),
	) as [number, number, number];
	return Math.max(r, g, b) - Math.min(r, g, b) < 20
		? shade(colour, 0.24)
		: "#b89a68";
}
export function inks(
	colour: string,
	trim: string,
	busy = false,
	stout = false,
): Inks {
	const pale = lightness(colour) > 0.6;
	// Only on what is quite black no darker line shows: there its seams catch a little light.
	const black = lightness(colour) < 0.13;
	const line = shade(colour, black ? 0.12 : pale ? -0.62 : -0.74);
	return {
		colour,
		trim,
		line,
		thread: threadOn(colour, line),
		fold: toned(colour),
		light: shade(colour, pale ? 0.3 : 0.12),
		busy,
		stout,
	};
}

/** Bands down the side, a little forward of the seam, so that they are seen from before. */
export function striped(
	pen: Pen,
	c: number,
	from: number,
	to: number,
	ink: Inks,
) {
	for (const [off, colour, wide] of [
		[0, ink.line, 0.031],
		[0, ink.trim, 0.0255],
		[0, ink.line, 0.0024],
	] as const)
		pen.line(
			[
				[c + off, from],
				[c + off, to],
			],
			colour,
			wide,
		);
}

/** The light that lies on leather. */
function gleam(pen: Pen, ink: Inks) {
	// Broad and dull beside the folds, with a narrow bright one in some.
	for (const way of [-1, 1])
		for (const [c, v, dc, dv, wide] of [
			[0.12, 1.4, 0.06, -0.035, 0.012],
			[0.172, 1.36, -0.012, -0.13, 0.013],
			[0.13, 1.23, 0.05, -0.085, 0.012],
			[0.19, 1.17, -0.03, -0.11, 0.012],
			[0.145, 1.08, 0.05, -0.05, 0.009],
			[0.37, 1.36, -0.05, -0.12, 0.018],
			[0.3, 1.24, 0.03, -0.14, 0.015],
			[0.42, 1.18, -0.02, -0.12, 0.015],
			[0.2, 1.3, 0.04, -0.12, 0.012],
		] as const) {
			const to: Spot = [way * (c + dc), v + dv];
			pen.fold([way * c, v], to, wide, shade(ink.colour, 0.17), way * 0.16);
			pen.fold(
				[way * (c + dc * 0.2), v + dv * 0.2],
				[way * (c + dc * 0.75), v + dv * 0.75],
				wide * 0.28,
				shade(ink.colour, 0.42),
				way * 0.16,
			);
		}
}

/** Seams and folds of a sleeve; `v` runs down the arm as minus the metres from the shoulder. */
function sleeves(pen: Pen, kind: Kind, cut: TopCut, ink: Inks) {
	const end = sleeveEnd(cut.sleeve);
	const half = round / 2;
	const ring = (v: number, wide = 0.0034) =>
		pen.line(
			[
				[-half, v],
				[half, v],
			],
			ink.line,
			wide,
		);
	ring(-0.004, 0.0021);
	sleeveFolds(pen, cut, ink, end);
	if (kind.details.includes("sideStripes"))
		striped(pen, -0.034, 0, -end + 0.05, ink);
	if (kind.details.includes("stitch"))
		pen.line(
			[
				[0.05, 0],
				[0.075, -end + 0.06],
			],
			ink.line,
			0.0024,
		);
	if (kind.details.includes("knit")) cables(pen, [round, end], ink.colour);
	if (kind.details.includes("quilt"))
		quilted(pen, [-half, half], [-end + 0.05, -0.05], ink);
	if (kind.details.includes("shine"))
		for (const [c, v, dc, dv, wide] of [
			[-0.05, -0.04, 0.025, -0.15, 0.014],
			[0.03, -0.05, 0.02, -0.17, 0.016],
			[0.085, -0.08, -0.01, -0.12, 0.012],
			[-0.01, -0.21, 0.02, -0.08, 0.01],
			[-0.06, -0.31, 0.03, -0.13, 0.014],
			[0.04, -0.3, -0.012, -0.14, 0.015],
			[0.09, -0.36, -0.01, -0.09, 0.011],
		] as const) {
			pen.fold([c, v], [c + dc, v + dv], wide, shade(ink.colour, 0.17), 0.1);
			pen.fold(
				[c + dc * 0.2, v + dv * 0.2],
				[c + dc * 0.8, v + dv * 0.8],
				wide * 0.28,
				shade(ink.colour, 0.42),
				0.1,
			);
		}
	if (cut.cuff === "rib") {
		ring(-end + 0.043);
		ridges(pen, -half, half, -end, -end + 0.043, ink.fold);
	} else if (cut.cuff === "shirt") {
		ring(-end + 0.056);
		button(pen, -0.05, -end + 0.028, ink, 0.005);
	} else if (cut.cuff === "roll") {
		pen.area(
			[
				[-half, -end],
				[half, -end],
				[half, -end + 0.055],
				[-half, -end + 0.055],
			],
			ink.light,
		);
		ring(-end + 0.056, 0.0045);
		ring(-end + 0.03, 0.003);
	} else {
		// (A sleeve as short as a cap slants, and has none.)
		if (kind.details.includes("hemBand") && cut.sleeve > 0.4)
			banded(pen, [-half, half], -end, ink);
		else ring(-end + 0.018, 0.0026);
		if (kind.details.includes("embroidery")) {
			pen.line(
				[
					[-half, -end + 0.034],
					[half, -end + 0.034],
				],
				"#a8433a",
				0.011,
			);
			pen.line(
				[
					[-half, -end + 0.05],
					[half, -end + 0.05],
				],
				"#5f7650",
				0.005,
			);
		}
	}
}

/** Draws what belongs to a top, a dress or a coat on its body and sleeve charts. */
export function topLines(
	body: Pen,
	arm: Pen,
	kind: Kind,
	cut: TopCut,
	ink: Inks,
) {
	body.within(() => {
		if (cut.collar === "crossed") crossedLines(body, cut, ink);
		else bodyFolds(body, kind, cut, ink);
		if (kind.details.includes("shine")) gleam(body, ink);
		// The knit lies under what is sewn onto it.
		const order = [...kind.details].sort(
			(a, b) => Number(b === "knit") - Number(a === "knit"),
		);
		for (const detail of order) onBody[detail]?.(body, cut, ink);
		if (cut.open && !kind.details.includes("ribHem"))
			body.line(
				[
					[-0.5, cut.hem + 0.002],
					[0.5, cut.hem + 0.002],
				],
				ink.line,
				0.007,
			);
		if (cut.collar === "rib")
			body.line(underNeck(cut, 0.004), ink.line, 0.0036);
		if (
			cut.sleeve &&
			!kind.details.includes("ribHem") &&
			!cut.open &&
			cut.collar !== "crossed"
		)
			body.line(
				[
					[-0.5, cut.hem + 0.017],
					[0.5, cut.hem + 0.017],
				],
				ink.line,
				0.0024,
			);
		if (!cut.sleeve)
			for (const way of [-1, 1])
				body.line(
					Array.from({ length: 9 }, (_, i): Spot => {
						const t = i / 8;
						const x = along(
							[
								[0, 0.166],
								[1, cut.strap! + 0.004],
							],
							Math.sin((t * Math.PI) / 2),
						);
						return [way * x, 1.262 + t * 0.193];
					}),
					ink.fold,
					0.0024,
				);
	});
	if (cut.sleeve) arm.within(() => sleeves(arm, kind, cut, ink));
}

/** A border with a row of small diamonds in it, between two heights or two sides. */
export function border(
	pen: Pen,
	at: (across: number, along: number) => Spot,
	[wide, long]: [number, number],
	ink: Inks,
) {
	pen.area([at(0, 0), at(wide, 0), at(wide, long), at(0, long)], ink.trim);
	const pale = shade(ink.trim, 0.55);
	for (const across of [0, wide]) {
		pen.line([at(across, 0), at(across, long)], ink.line, 0.003);
		// A cord on either side of it, clear of the band.
		const cord = across ? wide + 0.011 : -0.011;
		pen.line([at(cord, 0), at(cord, long)], pale, 0.0042);
	}
	const step = 0.034;
	for (let a = step; a < long; a += step) {
		const [x, y] = at(wide * 0.5, a);
		pen.dot(x, y, 0.0062, pale);
		pen.dot(x, y, 0.003, ink.line);
	}
	for (let a = step / 2; a < long; a += step)
		pen.area(
			[
				at(wide * 0.5, a - 0.009),
				at(wide * 0.75, a),
				at(wide * 0.5, a + 0.009),
				at(wide * 0.25, a),
			],
			ink.colour,
		);
}
/** A small drop with a dot over it, as is woven into festive cloth. */
function sprig(pen: Pen, [x, y]: Spot, ink: Inks) {
	pen.area(
		[
			[x, y + 0.009],
			[x + 0.0045, y - 0.001],
			[x, y - 0.008],
			[x - 0.0045, y - 0.001],
		],
		ink.trim,
	);
}
/** The blouse under a sari, the borders of its cloth, and the end that goes over the shoulder. */
export function drapeLines(
	{ body, arm, leg }: { body: Pen; arm: Pen; leg: Pen },
	cut: TopCut,
	ink: Inks,
) {
	const seam = shade(ink.trim, -0.45);
	body.within(() => {
		const top = body.chart.top;
		body.area(
			[
				[-0.5, 1.12],
				[0.5, 1.12],
				[0.5, top],
				[-0.5, top],
			],
			ink.trim,
		);
		body.line(underNeck(cut, 0.01), seam, 0.004);
		body.line(
			[
				[-0.5, 1.12],
				[0.5, 1.12],
			],
			ink.line,
			0.004,
		);
		// The pleats tucked in at the front.
		for (let i = 0; i < 6; i++) {
			const c = -0.055 + i * 0.022;
			body.line(
				[
					[c * 0.6, cut.waist! - 0.01],
					[c * 1.7, cut.hem],
				],
				ink.line,
				0.0034,
			);
		}
		for (let row = 0; cut.hem + 0.1 + row * 0.075 < cut.waist! - 0.05; row++)
			for (let k = 0; k < 12; k++) {
				const c = -0.5 + (k + (row % 2 ? 0.5 : 0)) / 12;
				if (Math.abs(c) > 0.1)
					sprig(body, [c, cut.hem + 0.1 + row * 0.075], ink);
			}
		border(body, (a, l) => [l - 0.5, cut.hem + a], [0.075, 1], ink);
	});
	arm.within(() => {
		const end = sleeveEnd(cut.sleeve);
		const half = round / 2;
		arm.area(
			[
				[-half, 0.02],
				[half, 0.02],
				[half, -end],
				[-half, -end],
			],
			ink.trim,
		);
		arm.line(
			[
				[-half, -end + 0.014],
				[half, -end + 0.014],
			],
			seam,
			0.003,
		);
	});
	leg.within(() => {
		const { half, long } = draped;
		// Little signs woven into the cloth, in rows set off against each other.
		for (let row = 0; row * 0.075 < long; row++)
			for (const c of [-0.55, -0.15, 0.25, 0.6])
				sprig(
					leg,
					[(c + (row % 2 ? 0.18 : 0)) * half, 1.04 - row * 0.075],
					ink,
				);
		for (const c of [-0.45, -0.1, 0.25, 0.55])
			leg.crease(
				[c * half, 1.05 - long * 0.42],
				[c * half * 1.1, 1.05 - long * (c > 0 ? 0.05 : 0.12)],
				0.012,
				ink.fold,
				0.04,
			);
		border(leg, (a, l) => [half - 0.042 + a, 1.06 - l], [0.042, long], ink);
		border(leg, (a, l) => [-half + a, 1.06 - l], [0.03, long], ink);
		border(leg, (a, l) => [l - half, 1.06 - long + a], [0.05, half * 2], ink);
	});
}
