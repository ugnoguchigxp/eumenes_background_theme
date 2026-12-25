/** Clothes, cut to a person's own body. */
import type { Person } from "./asked";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import { jointsOf, type Rig } from "./rig";
import { add, anatomy, type Fit, fitted, sub, type V3 } from "./wear-body";
import { bib, buckled, drape, legPockets, sash, tie } from "./wear-attach";
import { artOf } from "./wear-art";
import { collar } from "./wear-collar";
import { crossedOver } from "./wear-crossed";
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
import type { Kind } from "./wear-kind";
import { belt, skirt, trousers } from "./wear-legs";
import {
	charts,
	Cloth,
	isHanging,
	lay,
	piece,
	paired,
	weigher,
	type Weights,
} from "./wear-mesh";
import { hanger } from "./wear-hang";
import { type Order, orders, padsOf } from "./wear-order";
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
			order.top?.open?.[0]?.[1],
			order.top?.along,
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
			if (cloth.part.some(isHanging)) it.short = cloth.part.includes("short");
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
