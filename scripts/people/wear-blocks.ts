/**
 * Garments of two cloths: which of their places are of the second one, and small signs on the breast.
 * The whole garment is drawn in either cloth, and here the one is cut into the other, so that every fold and
 * seam has the shade of the cloth it lies on.
 */
import { pickOf } from "./wear-cloth";
import type { BottomCut, Choice, TopCut } from "./wear-kind";
import { charts, ppm, strips } from "./wear-mesh";
import { lightness, type On, type Pen, shade, type Spot } from "./wear-paint";
import { sleeveEnd } from "./wear-sleeve";

export const blockings: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "sleeves", label: "袖だけ" },
	{ name: "yoke", label: "胸から上" },
	{ name: "halves", label: "左右" },
	{ name: "chestBand", label: "胸の帯" },
	{ name: "edges", label: "裾と袖口" },
	{ name: "collar", label: "襟と袖口" },
	{ name: "cuffRings", label: "袖の輪" },
	{ name: "lower", label: "腰から下" },
	{ name: "reflective", label: "反射の帯" },
];
export const marks: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "ring", label: "輪" },
	{ name: "leaf", label: "葉" },
	{ name: "diamond", label: "ひし形" },
	{ name: "wave", label: "波" },
	{ name: "mountain", label: "山" },
	{ name: "dots", label: "点の組" },
];
/** The colour of the second cloth when nobody names one: what throws back the light, or the cloth's own paler or darker. */
export const counter = (blocks: string, colour: string) =>
	blocks === "reflective"
		? "#c6cac4"
		: shade(colour, lightness(colour) > 0.42 ? -0.42 : 0.4);

/** Bands of a chart, from one height to another. */
type Band = [chart: keyof typeof charts, low: number, high: number];
/** How far down the arm it is, hanging, to what is at a height on the body. */
const down = (height: number) => height - 1.385;

/** Everywhere of the second cloth: bands of the charts, and whole strips. */
function placesOf(blocks: string, top?: TopCut, bottom?: BottomCut) {
	const bands: Band[] = [];
	const sewn: (keyof typeof strips)[] = [];
	const end = top?.sleeve ? -sleeveEnd(top.sleeve) : undefined;
	const both = (low: number, high: number) => {
		bands.push(["body", low, high]);
		if (end !== undefined && down(high) > end)
			bands.push(["sleeve", down(low), down(high)]);
	};
	const cuffs = (deep: number) => {
		if (end !== undefined) bands.push(["sleeve", end - 0.05, end + deep]);
	};
	if (blocks === "sleeves") bands.push(["sleeve", -1, 1]);
	else if (blocks === "yoke") {
		both(1.265, 2);
		sewn.push("collar");
	} else if (blocks === "chestBand") both(1.175, 1.28);
	else if (blocks === "edges" && top) {
		bands.push(["body", 0, top.hem + (top.hem < 0.6 ? 0.1 : 0.062)]);
		cuffs(0.062);
	} else if (blocks === "collar") {
		sewn.push("collar", "lapel");
		cuffs(0.07);
	} else if (blocks === "cuffRings" && end !== undefined)
		for (const up of [0.075, 0.1, 0.125])
			bands.push(["sleeve", end + up, end + up + 0.012]);
	else if (blocks === "lower" && top)
		bands.push(["body", 0, top.waist ?? 1.06]);
	else if (blocks === "reflective") {
		if (top) {
			both(1.215, 1.253);
			both(top.hem > 0.92 ? 1.0 : 0.95, top.hem > 0.92 ? 1.038 : 0.988);
		}
		if (bottom?.shape === "trousers" && bottom.hem < 0.25)
			for (const low of [0.24, 0.34]) bands.push(["leg", low, low + 0.034]);
	}
	return { bands, sewn };
}

/** Cuts the second cloth out of its own picture into the first, with a seam where they meet. */
export function blocked(
	on: On,
	second: OffscreenCanvas,
	pens: Record<"body" | "sleeve" | "leg", Pen>,
	blocks: string,
	line: string,
	cuts: { top?: TopCut; bottom?: BottomCut },
) {
	const { bands, sewn } = placesOf(blocks, cuts.top, cuts.bottom);
	const cut = (x: number, y: number, wide: number, high: number) =>
		on.drawImage(second, x, y, wide, high, x, y, wide, high);
	for (const name of sewn) {
		const { x, y, wide, long } = strips[name];
		cut(x, y, wide, long);
	}
	/** Across a whole chart, so far up it. */
	const across = { body: 1, sleeve: 0.4, leg: 0.6 } as const;
	const tall = { body: 1.56, sleeve: 0.7, leg: 1.07 } as const;
	if (blocks === "halves") {
		const { x, y } = charts.body;
		cut(x + 0.5 * ppm, y, 0.5 * ppm, tall.body * ppm);
		for (const c of [0, 0.4995, -0.4995])
			pens.body.line(
				[
					[c, 0],
					[c, 1.56],
				],
				line,
				0.0026,
			);
	}
	for (const [chart, low, high] of bands) {
		if (chart !== "body" && chart !== "sleeve" && chart !== "leg") continue;
		const { x, y, left, top } = charts[chart];
		const [upper, lower] = [
			Math.min(top, high),
			Math.max(top - tall[chart], low),
		];
		if (lower >= upper) continue;
		cut(
			x,
			Math.round(y + (top - upper) * ppm),
			across[chart] * ppm,
			Math.round((upper - lower) * ppm),
		);
		for (const v of [upper, lower])
			if (v < top && v > top - tall[chart])
				pens[chart].line(
					[
						[left, v],
						[left + across[chart], v],
					],
					line,
					0.0026,
				);
	}
}

/** A small sign: at the left breast of what opens in front, broad across the chest of what does not. */
export function marked(
	pen: Pen,
	name: string,
	top: TopCut,
	cloth: string,
	second: string,
) {
	const small =
		!!top.open ||
		/shirt|open|buttoned|tailored|crossed|wrap|band/.test(top.neck);
	const [c, v, r]: [number, number, number] = small
		? [0.082, 1.3, 0.021]
		: [0, 1.285, 0.056];
	const colour = pickOf(cloth, second);
	const at = (spots: Spot[]) =>
		spots.map(([a, b]): Spot => [c + a * r, v + b * r]);
	const inner = shade(colour, lightness(colour) > 0.5 ? -0.28 : 0.3);
	if (name === "ring") {
		pen.dot(c, v, r, colour);
		pen.dot(c, v, r * 0.68, cloth);
		pen.area(
			at([
				[-0.34, -0.2],
				[0.34, -0.2],
				[0, 0.38],
			]),
			colour,
		);
	} else if (name === "leaf") {
		const round = (side: number): Spot[] =>
			[0, 0.2, 0.42, 0.66, 0.85, 1].map((t) => {
				const off = side * 0.52 * Math.sin(Math.PI * t ** 0.8);
				const [a, b] = [-0.8 + 1.6 * t, -0.8 + 1.6 * t];
				return [a - off * 0.7, b + off * 0.7];
			});
		pen.area(at([...round(1), ...round(-1).reverse()]), colour);
		pen.line(
			at([
				[-1.05, -1.05],
				[0.45, 0.45],
			]),
			inner,
			r * 0.07,
		);
	} else if (name === "diamond") {
		for (const [much, fill] of [
			[1, colour],
			[0.62, cloth],
			[0.34, colour],
		] as const)
			pen.area(
				at([
					[-0.8 * much, 0],
					[0, -much],
					[0.8 * much, 0],
					[0, much],
				]),
				fill,
			);
	} else if (name === "wave")
		for (const up of [0.5, 0, -0.5])
			pen.line(
				at(
					Array.from({ length: 25 }, (_, i): Spot => {
						const a = -1.1 + (2.2 * i) / 24;
						return [a, up + 0.2 * Math.sin(a * 5.7)];
					}),
				),
				colour,
				r * 0.12,
			);
	else if (name === "mountain") {
		pen.area(
			at([
				[-1.1, -0.62],
				[-0.28, 0.8],
				[0.16, 0.06],
				[0.44, 0.42],
				[1.1, -0.62],
			]),
			colour,
		);
		pen.area(
			at([
				[-0.28, 0.8],
				[-0.53, 0.37],
				[-0.33, 0.24],
				[-0.2, 0.38],
				[-0.06, 0.28],
				[-0.02, 0.36],
			]),
			cloth,
		);
	} else if (name === "dots")
		for (const [a, b, much] of [
			[0, 0, 0.3],
			[-0.68, 0.3, 0.22],
			[0.68, 0.3, 0.22],
			[-0.4, -0.62, 0.22],
			[0.4, -0.62, 0.22],
			[0, 0.8, 0.22],
		] as const)
			pen.dot(c + a * r, v + b * r, much * r, colour);
}
