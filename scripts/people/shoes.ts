/** Shoes and socks on a person's own feet. */
import { dice, type Person } from "./asked";
import { tights } from "./choices";
import { builder, lerp, mixed } from "./extras-mesh";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Rig } from "./rig";
import { OPEN, shoeArt } from "./shoes-art";
import { footer } from "./shoes-foot";
import { footwear, type Footwear } from "./shoes-kinds";
import {
	bow,
	heightAt,
	lastOf,
	shaft,
	sole,
	tongue,
	upper,
} from "./shoes-last";
import { sock, sockArt, straps, thong } from "./shoes-straps";
import type { Worn } from "./wear";
import { inBoots, overBoots, overLaces } from "./wear-kind";
import { garments } from "./wear-kinds";

export type { Footwear, Use } from "./shoes-kinds";
export const shoes: Footwear[] = footwear.map(
	({ name, label, wear, sex, colours, trims }) => ({
		name,
		label,
		wear,
		sex,
		colours,
		trims,
	}),
);

interface Shod extends Omit<Worn, "pressed"> {
	/** How far the soles reach below the floor of bare feet: the person is raised by as much. */
	lift: number;
}

export function shoemaker(model: Model, rig: Rig) {
	const feet = footer(model, rig);
	return (made: Made, person: Person): Shod => {
		const { wear } = person;
		const kind = footwear.find((k) => k.name === wear.shoes);
		const hidden = new Uint8Array(model.corners);
		if (!kind?.shape) return { pieces: [], hidden, lift: 0 };
		const { shape } = kind;
		const d = dice(person.seed * 97 + 11);
		const socked = d.next() < shape.socks;
		const rise = d.in(0.06, 0.115);
		const dark = mixed(wear.bottomColour, "#26232b", 0.55);
		const long = tights.find(({ name }) => name === wear.tights);
		const colour = long?.to
			? long.colour!
			: kind.wear.includes("formal")
				? dark
				: kind.straps === "cords"
					? "#e4e0d6"
					: d.of([
							"#e4e0d6",
							"#e4e0d6",
							mixed(wear.trimColour, "#cfcac0", 0.5),
							dark,
						]);
		const legs = garments.bottom.find((it) => it.name === wear.bottom)?.bottom;
		const below = overBoots(legs, wear.shoes);
		const mesh = builder();
		const stockings = builder();
		for (const foot of feet(made)) {
			const last = lastOf(foot, shape);
			sole(mesh, foot, last, shape);
			// Under a trouser leg no more of it is made than shows.
			const own = below ? 0.165 : shape.shaft;
			const top =
				own === "tall"
					? foot.knee - 0.075
					: shape.shaft && own! * lerp(1, foot.scale, 0.5);
			if (kind.straps)
				(kind.straps === "cords" ? thong : straps)(mesh, foot, socked);
			else {
				upper(mesh, foot, last, !!top);
				if (top)
					shaft(
						mesh,
						foot,
						last,
						top,
						(shape.room ?? 0.007) + (inBoots(legs, wear.shoes) ? 0.011 : 0),
					);
				else if (shape.tongue) tongue(mesh, foot, last);
				if (shape.bow && !overLaces(legs))
					bow(mesh, foot, last, top || 0, shape.room ?? 0);
			}
			// Socks for sandals of straw end at the ankle.
			const sockTop = !socked
				? 0
				: foot.ankle + (kind.straps === "cords" ? 0.034 : rise);
			if (socked) sock(stockings, foot, sockTop, !!kind.straps);
			foot.hide(hidden, (s) => {
				const stocking = sockTop - 0.008;
				if (kind.straps) return socked ? stocking : 0;
				const shoe = s > last.s[OPEN[1]]! ? 0.2 : heightAt(last, s) - 0.007;
				return Math.max(shoe, stocking, (top || 0) - 0.012);
			});
		}
		// Straw has its own colour, whatever is worn above.
		const trim =
			kind.straps === "cords"
				? kind.trims[person.seed % kind.trims.length]!
				: wear.trimColour;
		const pieces = [
			mesh.piece("shoes", shoeArt(kind.name, wear.shoeColour, trim)),
		];
		if (!stockings.empty())
			pieces.push(stockings.piece("socks", sockArt(colour)));
		return { pieces, hidden, lift: shape.lift };
	};
}
