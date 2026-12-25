/** The picture that goes onto a garment: its cloth, its seams and its folds. */
import type { Art } from "./piece";
import { blocked, marked } from "./wear-blocks";
import { busy, patterned, type Woven } from "./wear-cloth";
import { crossedStrips } from "./wear-crossed-strips";
import { drapeLines, inks, topLines } from "./wear-lines";
import { charts, ppm, sheet } from "./wear-mesh";
import type { Order } from "./wear-order";
import { type On, pen, primed, shade } from "./wear-paint";
import { bottomLines, pinned } from "./wear-seams";
import { sleeveEnd } from "./wear-sleeve";
import { drawStraps, drawStrips } from "./wear-strips";

const leather: Record<string, string> = {
	brown: "#6b4734",
	black: "#35302f",
	tan: "#a57c4f",
};

/** All of a garment in one cloth. */
function drawn(on: On, order: Order, woven: Woven, turn: number) {
	const { kind, top, bottom, trim, belt: round } = order;
	const { colour, pattern } = woven;
	primed(on, colour, trim);
	// Where a belt is, its colour is the dark patch.
	if (bottom && round !== "none") {
		on.fillStyle = beltOf(order);
		on.fillRect(895, 1, 48, 48);
	}
	// What hangs to the ankles needs all of the picture's height: only trousers have hips below.
	const hung = bottom?.shape !== "trousers";
	const long = hung ? sheet / ppm : 1.36;
	const body = pen(on, charts.body, 1, long, turn);
	const arm = pen(on, charts.sleeve, 0.4, 0.7, turn);
	const hips = pen(on, charts.hips, 1, 0.45, turn);
	const leg = pen(on, charts.leg, 0.6, 1.07, turn);
	const pocketed: [number, number] = [0.15, 0.16];
	const pocket = pen(on, charts.pocket, ...pocketed, turn);
	patterned(body, woven, [1, long], top?.hem ?? bottom?.hem);
	patterned(arm, woven, [0.4, 0.7], top && -sleeveEnd(top.sleeve));
	if (!hung) patterned(hips, woven, [1, 0.45]);
	patterned(leg, woven, [0.6, 1.07], bottom?.hem);
	if (kind.details.includes("cargo")) patterned(pocket, woven, pocketed);
	const ink = inks(colour, trim, busy(pattern), order.stout);
	if (bottom) bottomLines({ hips, leg, body, pocket }, kind, bottom, ink);
	if (bottom?.bib) drawStraps(on, colour);
	// A short pleated skirt is a kilt when it is checked.
	if (kind.details.includes("kiltPin") && pattern === "plaid")
		pinned(body, bottom!);
	if (top) topLines(body, arm, kind, top, ink);
	if (kind.details.includes("drape")) drapeLines({ body, arm, leg }, top!, ink);
	if (top) {
		const own = kind.details.includes("leatherCollar") ? trim : colour;
		const ribbed = top.collar === "rib" || top.collar === "turtle";
		const hooded = top.collar === "hood";
		const studded = top.collar === "leather";
		drawStrips(on, { ...woven, colour: own }, trim, ribbed, hooded, studded);
		if (top.collar === "crossed") crossedStrips(on, kind, woven, trim);
	}
	return { body, sleeve: arm, leg, line: ink.line };
}
/** A belt of the same cloth is a little darker than what it holds. */
const beltOf = ({ belt, cloth }: Order) =>
	belt === "cloth"
		? shade(cloth.colour, -0.24)
		: (leather[belt] ?? cloth.colour);

/** The picture of one garment. */
export function artOf(order: Order, alone: boolean, turn: number): Art {
	const { kind, top, bottom, cloth, trim } = order;
	return {
		key: [
			"wear",
			kind.name,
			JSON.stringify(cloth),
			trim,
			beltOf(order),
			JSON.stringify([top, bottom]),
			order.stout,
			alone,
			turn,
		].join(),
		width: sheet,
		height: sheet,
		draw(on) {
			const { line, ...pens } = drawn(on, order, cloth, turn);
			if (cloth.blocks !== "none") {
				const second = new OffscreenCanvas(sheet, sheet);
				drawn(
					second.getContext("2d")!,
					order,
					{ ...cloth, colour: cloth.blocksColour, pattern: "plain" },
					turn,
				);
				blocked(on, second, pens, cloth.blocks, line, { top, bottom });
			}
			if (top && cloth.mark !== "none")
				marked(pens.body, cloth.mark, top, cloth.colour, cloth.second);
		},
	};
}
