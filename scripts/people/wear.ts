/** Clothes, cut to a person's own body. */
import type { Person } from "./asked";
import type { Model } from "./model";
import type { Outfit } from "./outfit";
import type { Made } from "./person";
import type { Art, Piece } from "./piece";
import { jointsOf, type Rig } from "./rig";
import { add, anatomy, type Fit, fitted, sub, type V3 } from "./wear-body";
import { bib, buckled, drape, legPockets, sash, tie } from "./wear-attach";
import { collar } from "./wear-collar";
import { overBoots } from "./wear-bottoms";
import { crossedOver } from "./wear-crossed";
import { crossedStrips } from "./wear-crossed-strips";
import {
	type Inside,
	giving,
	pressed,
	pressedOn,
	underBottom,
	underCloth,
	underTop,
	unseen,
} from "./wear-hidden";
import type { BottomCut, Kind, TopCut } from "./wear-kind";
import { belts, garments } from "./wear-kinds";
import { belt, skirt, trousers } from "./wear-legs";
import { drapeLines, inks, topLines } from "./wear-lines";
import {
	charts,
	Cloth,
	lay,
	piece,
	ppm,
	sheet,
	paired,
	weigher,
	type Weights,
} from "./wear-mesh";
import { patterned, pen, primed, shade } from "./wear-paint";
import { bottomLines, pinned } from "./wear-seams";
import { drawStraps, drawStrips } from "./wear-strips";
import { hanger } from "./wear-hang";
import { sleeve } from "./wear-sleeve";
import { torso } from "./wear-torso";

export type { Choice, Kind } from "./wear-kind";
export { belts, garments, patterns } from "./wear-kinds";

/** So many ways the folds of a garment fall. */
const ways = 29;

export interface Worn {
	pieces: Piece[];
	/** 1 for each corner of the body that lies hidden under them. */
	hidden: Uint8Array;
	/** The same to the edges of the cloth, where the skin gives way to it. */
	pressed: Uint8Array;
}

/** One garment to be made, and how it is to sit with the others. */
interface Order {
	kind: Kind;
	top?: TopCut;
	bottom?: BottomCut;
	colour: string;
	pattern: string;
	trim: string;
	/** Without sleeves, as they are inside those of what is worn over. */
	bare: boolean;
	/** Something is worn over it: its collar lies under that one's, or `out` on what has none. */
	within: boolean | "out";
	/** The name in `belts` of what is round the waist. */
	belt: string;
	/** The wearer fills it, so that nothing bunches about the waist. */
	stout: boolean;
}

/** Patterns that shade over them would tear apart. */
const busy = new Set([
	"stripes",
	"plaid",
	"dots",
	"flowers",
	"leaves",
	"splashed",
]);
const leather: Record<string, string> = {
	brown: "#6b4734",
	black: "#35302f",
	tan: "#a57c4f",
};

/** What the wearer's wish for a fit makes of a cut. */
function fitting(whole: TopCut, { fit, pushed, necklace }: Outfit): TopCut {
	const cut = pushedUp(whole, pushed);
	// Without a tie nobody buttons a shirt up to the throat.
	const buttoned = cut.neck !== "shirt" || /tie$/i.test(necklace);
	// A wide fit is as the cut says; the usual one stands closer than that.
	return {
		...cut,
		neck: buttoned ? cut.neck : "unbuttoned",
		ease: Math.max(0.005, cut.ease * 0.88 + fit * 0.01),
		// What flares out, a dress or a long coat, falls freely as it is.
		loose: Math.min(
			1,
			Math.max(
				0,
				cut.loose * ((cut.flare ?? 0) > 0.07 ? 1 : 0.78) + fit * 0.35,
			),
		),
		sleeveEase: cut.sleeve
			? Math.max(0.006, cut.sleeveEase! * 0.95 + fit * 0.01)
			: undefined,
	};
}
/** Sleeves that stretch can be pushed up the arm: there they sit tight, and bag over it. */
function pushedUp(cut: TopCut, pushed: number): TopCut {
	if (pushed < 0.1 || cut.sleeve < 1.6 || cut.padded !== undefined) return cut;
	if (!/rib|plain/.test(cut.cuff ?? "plain")) return cut;
	return {
		...cut,
		sleeve: cut.sleeve - 0.72 * pushed,
		sleeveEase: cut.sleeveEase! + 0.007 * pushed,
		cuff: "rib",
	};
}
function fittingLegs(kind: Kind, { fit, shoes }: Outfit): BottomCut {
	const cut = kind.bottom!;
	const by = (ease: number, much: number) => Math.max(0.004, ease + fit * much);
	// Over boots the legs end higher, and stand off them.
	const booted = overBoots(kind.name, shoes);
	const hem = cut.hem + (booted ? 0.024 : 0);
	const { shape, end = 0 } = cut;
	return {
		...cut,
		hem,
		// A wide or a pressed one falls straight to the shoe.
		stacked:
			shape === "trousers" &&
			end > 0.02 &&
			end < 0.07 &&
			hem < 0.12 &&
			!kind.details.includes("crease"),
		ease: by(cut.ease, 0.006),
		knee: cut.knee === undefined ? undefined : by(cut.knee, 0.009),
		end:
			cut.end === undefined
				? undefined
				: Math.max(booted ? 0.024 : 0, by(cut.end, 0.009)),
		flare: cut.flare === undefined ? undefined : cut.flare + fit * 0.04,
	};
}

/** The strong fill a jacket's shoulders by themselves, and the small need less in them. */
const padsOf = ({ age, body }: Person) =>
	Math.min(1, Math.max(0, 1.9 - (body.muscle ?? 0))) *
	(1 + 0.2 * Math.max(-3, Math.min(0, body.height ?? 0))) *
	(1 - 0.5 * Math.min(1, Math.max(0, (age - 60) / 15)));
/** Which garments an outfit comes to, the ones underneath first. */
function orders(wear: Outfit, pads: number, stout: boolean): Order[] {
	const find = (slot: "top" | "over" | "bottom", name: string) =>
		garments[slot].find((k) => k.name === name && name !== "none");
	const low = find("bottom", wear.bottom);
	const over = find("over", wear.over);
	const up = low?.alone ? undefined : find("top", wear.top);
	const belted = belts.some((b) => b.name === wear.belt) ? wear.belt : "none";
	const make = (
		kind: Kind,
		colour: string,
		pattern: string,
		more: Partial<Order>,
	): Order => ({
		kind,
		colour,
		pattern,
		trim: wear.trimColour,
		bare: false,
		within: false,
		belt: "none",
		stout,
		...more,
	});
	const dress = up?.dress && !low?.holds;
	const bottom =
		low && !dress && !low.alone
			? make(low, wear.bottomColour, wear.bottomPattern, {
					bottom: fittingLegs(low, wear),
					belt: low.bottom!.bib ? "none" : belted,
				})
			: undefined;
	const tucked =
		!!up &&
		!!bottom &&
		!dress &&
		(up.tuck ||
			!!low!.holds ||
			!!low!.bottom!.bib ||
			((over?.name === "blazer" || over?.name === "waistcoat") &&
				up.top!.neck === "shirt") ||
			// Nothing hangs out from under a jacket that ends at the waist.
			(!!over?.top!.sleeve && over.top!.hem >= 0.93 && up.top!.ease < 0.02) ||
			(belted !== "none" && up.top!.ease < 0.018));
	let top: Order | undefined;
	if (up) {
		let cut = fitting(up.top!, wear);
		// Inside a jacket it lies close, so that nothing of it comes through.
		// Its own sleeves are never seen, and hide no more of the arm than those over them.
		if (over?.top!.sleeve)
			cut = {
				...cut,
				ease: Math.min(cut.ease, 0.005),
				loose: cut.loose * 0.3,
				sleeve: Math.min(
					cut.sleeve,
					pushedUp(over.top!, wear.pushed).sleeve -
						// Into a wide sleeve one looks from its end: there is an arm in it.
						(over.top!.cuff === "hanging" ? 0.33 : 0),
				),
			};
		if (tucked) {
			const waist = low!.bottom!.top;
			cut = {
				...cut,
				waist: waist - 0.012,
				hem: waist - 0.085,
				flare: 0,
				tail: 0,
			};
		}
		top = make(up, wear.topColour, wear.pattern, {
			top: cut,
			bare: !!over?.top!.sleeve,
			within: over ? (over.top!.collar === "none" ? "out" : true) : false,
			belt: dress ? belted : "none",
		});
	}
	const suit = low?.alone
		? make(low, wear.bottomColour, wear.bottomPattern, {
				top: fitting(low.top!, wear),
				bottom: fittingLegs(low, wear),
				belt: belted,
			})
		: undefined;
	const first = tucked ? [top, bottom] : [bottom, top];
	const inner = up ?? suit;
	let outer: Order | undefined;
	if (over) {
		const cut = fitting(over.top!, wear);
		// What is under it already stands off the skin.
		if (inner) cut.ease = 0.01 + Math.max(0, cut.ease - 0.012) * 0.45;
		if (cut.padded !== undefined) cut.padded *= pads;
		outer = make(over, wear.overColour, wear.overPattern, {
			top: cut,
			belt: over.details.includes("belted") ? "cloth" : "none",
		});
	}
	return [suit, ...first, outer].filter((o) => o !== undefined);
}

/** Sews a top, a dress or a coat into the cloth. */
function upper(cloth: Cloth, fit: Fit, order: Order) {
	const cut = order.top!;
	const body = torso(cloth, fit, cut);
	if (cut.sleeve && !order.bare)
		([1, -1] as const).forEach((g, side) => {
			sleeve(cloth, fit, cut, body.holes[side]!, g);
			// Before and behind the arm the seam is drawn on the cloth. The line round it all would come
			// through there in bits, and belongs to the shoulder's top alone.
			const seam = body.holes[side]!.map((v) => cloth.point(v));
			const top = Math.max(...seam.map((p) => p[1])) - 0.03;
			for (let v = 0; v < cloth.count; v++) {
				const p = cloth.point(v);
				if (p[1] < top && seam.some((q) => Math.hypot(...sub(p, q)) < 1e-6))
					cloth.line[v] = 0;
			}
		});
	else
		for (const hole of body.holes) {
			const ring = [...hole, hole[0]!];
			const middle = ring
				.map((v) => cloth.point(v))
				.reduce((s, p) => add(s, p, 1 / ring.length), [0, 0, 0] as V3);
			if (!order.bare)
				cloth.fold(
					ring,
					(p) => [p[0] * 0.955, p[1], p[2] + (middle[2]! - p[2]) * 0.05],
					(p) => [p[0] > 0 ? -1 : 1, 0, 0],
				);
		}
	collar(cloth, fit, cut, body, order.within);
	const has = (d: Kind["details"][number]) => order.kind.details.includes(d);
	if (has("belted") && cut.waist !== undefined && !order.bottom) {
		belt(cloth, body.at, cut.waist + sash.up, {
			chart: charts.body,
			deep: sash.deep,
			out: 0.009,
		});
		tie(cloth, body.at, cut.waist, { turn: 0.22, long: 0.4 });
	}
	if (has("drape")) drape(cloth, fit, body);
	if (cut.collar === "crossed") crossedOver(cloth, fit, order.kind, cut, body);
	if (has("tie")) {
		belt(cloth, body.at, cut.waist! + sash.up, {
			chart: charts.body,
			deep: sash.deep,
			out: 0.009,
		});
		tie(cloth, body.at, cut.waist!, { turn: 0.62, long: 0.34 });
	}
	if (order.kind.dress && order.belt !== "none")
		belt(cloth, body.at, cut.waist! + 0.018, {
			chart: charts.body,
			patch: order.belt === "cloth" ? "trim" : "dark",
			out: 0.008,
		});
}

/** Sews trousers or a skirt, with what belongs to them. */
function lower(cloth: Cloth, fit: Fit, order: Order) {
	const cut = order.bottom!;
	const { details } = order.kind;
	const hips =
		cut.shape === "skirt"
			? skirt(cloth, fit, cut)
			: trousers(cloth, fit, cut, {
					ribbed: details.includes("cuffRib"),
					turned: details.includes("turnup"),
					striped: details.includes("sideStripes"),
				});
	if (details.includes("cargo")) legPockets(cloth, fit);
	if (cut.bib) bib(cloth, fit, cut.top);
	const waist = cut.top - 0.002;
	const chart = cut.shape === "skirt" ? charts.body : charts.hips;
	if (order.kind.alone)
		belt(cloth, hips.at, waist - 0.004, { chart, out: 0.008 });
	else if (order.belt !== "none") {
		belt(cloth, hips.at, waist, { chart, patch: "dark" });
		buckled(cloth, hips.at, waist, details.includes("beltLoops"));
	}
}

/** The picture of one garment. */
function artOf(order: Order, alone: boolean, turn: number): Art {
	const { kind, top, bottom, colour, pattern, trim, belt: round } = order;
	// A belt of the same cloth is a little darker than what it holds.
	const worn =
		round === "cloth" ? shade(colour, -0.24) : (leather[round] ?? colour);
	return {
		key: [
			"wear",
			kind.name,
			colour,
			pattern,
			trim,
			worn,
			JSON.stringify([top, bottom]),
			order.stout,
			alone,
			turn,
		].join(),
		width: sheet,
		height: sheet,
		draw(on) {
			primed(on, colour, trim);
			// Where a belt is, its colour is the dark patch.
			if (bottom && round !== "none") {
				on.fillStyle = worn;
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
			patterned(body, pattern, [1, long], colour, trim);
			patterned(arm, pattern, [0.4, 0.7], colour, trim);
			if (!hung) patterned(hips, pattern, [1, 0.45], colour, trim);
			patterned(leg, pattern, [0.6, 1.07], colour, trim);
			if (kind.details.includes("cargo"))
				patterned(pocket, pattern, pocketed, colour, trim);
			const ink = inks(colour, trim, busy.has(pattern), order.stout);
			if (bottom) bottomLines({ hips, leg, body, pocket }, kind, bottom, ink);
			if (bottom?.bib) drawStraps(on, colour);
			// A short pleated skirt is a kilt when it is checked.
			if (kind.details.includes("kiltPin") && pattern === "plaid")
				pinned(body, bottom!);
			if (top) topLines(body, arm, kind, top, ink);
			if (kind.details.includes("drape"))
				drapeLines({ body, arm, leg }, top!, ink);
			if (top) {
				const own = kind.details.includes("leatherCollar") ? trim : colour;
				const ribbed = top.collar === "rib" || top.collar === "turtle";
				const hooded = top.collar === "hood";
				const studded = top.collar === "leather";
				drawStrips(on, own, pattern, trim, ribbed, hooded, studded);
				if (top.collar === "crossed")
					crossedStrips(on, kind, colour, pattern, trim);
			}
		},
	};
}

export function tailor(model: Model, rig: Rig) {
	const body = anatomy(model, rig);
	const weigh = weigher(body);
	const cut = new Map<string, Weights>();
	const skin = new Map<string, Uint8Array>();
	const middling = { at: model.at, joints: jointsOf(rig, model.bones.at) };

	const sewn = (fit: Fit, order: Order) => {
		const cloth = new Cloth();
		if (order.top) upper(cloth, fit, order);
		if (order.bottom) lower(cloth, fit, order);
		return cloth;
	};
	/** What an order comes to apart from whom it is for. */
	const form = (order: Order) =>
		[
			order.kind.name,
			order.bare,
			order.within,
			order.belt,
			order.top?.neck,
			order.top?.hem,
			order.top?.waist,
			// Pushed up it has fewer rings, whoever wore the same one down before.
			order.top?.sleeve,
			order.bottom?.hem,
			// Its rings above the shoe.
			order.bottom?.stacked,
		].join();
	const weights = (order: Order) => {
		const key = form(order);
		let own = cut.get(key);
		if (!own) {
			own = weigh(sewn(fitted(body, middling), order));
			cut.set(key, own);
		}
		return own;
	};
	const covered = (order: Order, inside: Inside) => {
		const key = `${inside.margin} ${form(order)}`;
		let own = skin.get(key);
		if (!own) {
			own = new Uint8Array(model.corners);
			if (order.top) underTop(body, order.top, own, inside);
			if (order.bottom) underBottom(body, order.bottom, own, inside);
			skin.set(key, own);
		}
		return own;
	};

	/** How far each corner of one garment lies under another. */
	const inside = new Map<string, Float32Array>();
	const under = (order: Order, over: Order) => {
		const key = `${form(order)} ${form(over)}`;
		let own = inside.get(key);
		if (!own) {
			own = underCloth(
				sewn(fitted(body, middling), order),
				order.top,
				over.top!,
			);
			inside.set(key, own);
		}
		return own;
	};

	return (made: Made, person: Person): Worn => {
		const fit = fitted(body, made);
		const hang = hanger(body, rig, made);
		const pieces: Piece[] = [];
		const hidden = new Uint8Array(model.corners);
		const on = new Uint8Array(model.corners);
		const stout = (person.body.weight ?? 0) > 1.5;
		const all = orders(person.wear, padsOf(person), stout);
		// What is remembered of a form is told on the usual fit, whoever is dressed first.
		const usual = orders({ ...person.wear, fit: 0 }, 1, stout);
		for (const [i, order] of all.entries()) {
			const cloth = sewn(fit, order);
			const held = paired(cloth, weights(usual[i]!));
			if (order.top?.sleeve && !order.bare) hang(cloth, held, order.top);
			const art = artOf(order, pieces.length === 0, person.seed % ways);
			const name = order.kind.name;
			const it = piece(name, cloth, art, held);
			// One leg would throw blots on the other where they part.
			it.shadowless = !!order.bottom && order.bottom.shape !== "skirt";
			pieces.push(it);
			// What lies under something else gives way to it, or the one comes through the other.
			for (const over of usual.slice(i + 1))
				if (over.top) {
					const deep = under(usual[i]!, over);
					for (let v = 0; v < cloth.count; v++) {
						for (let k = 0; k < 3; k++)
							it.at[v * 3 + k]! -= it.normal[v * 3 + k]! * deep[v * 3]! * 0.009;
						it.at[v * 3]! += deep[v * 3 + 1]! * 0.02;
					}
					// What is never seen is not drawn, so that it cannot come through when they move.
					const seen: number[] = [];
					for (let i = 0; i < it.index.length; i += 3) {
						const three = [0, 1, 2].map((k) => it.index[i + k]!);
						if (three.some((v) => !deep[v * 3 + 2])) seen.push(...three);
					}
					it.index = Uint32Array.from(seen);
				}
			covered(usual[i]!, unseen).forEach((under, v) => (hidden[v]! |= under));
			covered(usual[i]!, pressedOn).forEach((under, v) => (on[v]! |= under));
			if (order.bottom && order.bottom.shape !== "skirt")
				pressed(body, made, order.bottom, hidden);
			// What comes next lies on this.
			lay(fit.cloud, cloth);
		}
		return {
			pieces,
			hidden,
			pressed: giving(body, on, all.find((it) => it.bottom)?.bottom),
		};
	};
}
