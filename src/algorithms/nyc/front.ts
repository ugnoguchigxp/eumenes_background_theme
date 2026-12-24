/** The walls of a building: their windows, the shops at their foot, and what stands out of them. */
import { mix } from "../vector";
import { levelOf, type Building, type Tier } from "./building";
import type { Skin } from "./kinds";
import type { Side } from "./law";
import { wallOf, type Look, type Writer } from "./writer";

/**
 * `far`: its bulk alone. `middle`: also the walls round its roofs, water tanks, shops and the roof over its door. In both,
 * windows are to be drawn on flat walls by what is told of them. `near`: every window lies behind its uprights and
 * bands, and there are balconies and cooling towers.
 */
export const details = ["far", "middle", "near"] as const;
export type Detail = (typeof details)[number];
/** What a building's shape is put together from. */
export type Own = {
	out: Writer;
	building: Building;
	skin: Skin;
	/** What its walls are of. */
	wall: Look;
	random: () => number;
};
/** How far each wall's glass lies behind its plane, on one stretch of floors; 0 where the wall is one flat face. */
export type Depths = Record<Side, number>;

/** Shop windows and lobbies: how far they lie behind the wall, and what stands under and over them. */
export const SHOP = { back: 0.45, under: 0.35, over: 0.9 };
/** So far the glass goes on behind what frames it: edges that only meet let the light through here and there. */
const UNDER = 0.03;
export const backOf = ({ pier, band }: Skin) => Math.max(pier[1], band[2]);

/** The walls that a wall meets, at its left and at its right as one stands before it. */
const beside = {
	front: ["left", "right"],
	right: ["front", "back"],
	back: ["right", "left"],
	left: ["back", "front"],
} as const satisfies Record<Side, readonly [Side, Side]>;
/**
 * From where to where a wall runs, and which of its two ends are not to be seen: the front and the back take the corners,
 * the other two stand between them. Where the next wall is flat, that is all the corner there is.
 */
function endsOf(side: Side, long: number, depths: Depths) {
	const next = beside[side].map((other) => depths[other]) as [number, number];
	if (side === "front" || side === "back")
		return { lo: 0, hi: long, hide: next.map((depth) => !depth) };
	return { lo: next[0], hi: long - next[1], hide: [true, true] };
}

/** The windows of one wall, each behind what stands before it. The outermost of all is the wall's own plane. */
export function windows(
	{ out, building, skin, wall: look, random }: Own,
	tier: Tier,
	side: Side,
	first: number,
	depths: Depths,
) {
	const wall = wallOf(tier, side);
	const [wide, pierOut] = skin.pier;
	const [below, above, bandOut] = skin.band;
	const back = depths[side];
	const { lo, hi, hide } = endsOf(side, wall.long, depths);
	const post = [
		Math.max(wide / 2, back, lo + 0.02),
		wall.long - Math.max(wide / 2, back, wall.long - hi + 0.02),
	] as const;
	const bays = Math.max(1, Math.round(wall.long / building.bay));
	const at = (k: number) => (wall.long * k) / bays;
	const height = [
		levelOf(building, first),
		levelOf(building, tier.to),
	] as const;
	// The corners stand all the way up, as far out as anything.
	out.bar(
		wall,
		[lo, post[0]],
		height,
		[-back, 0],
		look,
		hide[0] ? "tbl" : "tb",
	);
	out.bar(
		wall,
		[post[1], hi],
		height,
		[-back, 0],
		look,
		hide[1] ? "tbr" : "tb",
	);
	// The uprights between them go from the first band to the last, which lie flush: under the roof's edge and over the shops nothing hangs free.
	const inner = [height[0] + above, height[1] - below] as const;
	for (let k = 1; k < bays; k++) {
		const [u0, u1] = [at(k) - wide / 2, at(k) + wide / 2];
		if (u0 > post[0] && u1 < post[1])
			out.bar(wall, [u0, u1], inner, [-back, pierOut - back], look, "tb");
	}
	for (let floor = first; floor <= tier.to; floor++) {
		const y = levelOf(building, floor);
		const [lowest, highest] = [floor === first, floor === tier.to];
		const [low, high] = [lowest ? y : y - below, highest ? y : y + above];
		const to = lowest || highest ? 0 : bandOut - back;
		const ends = `lr${lowest && first !== 1 ? "b" : ""}${highest ? "t" : ""}`;
		out.bar(wall, post, [low, high], [-back, to], look, ends);
		if (highest) break;
		const head = levelOf(building, floor + 1) - below;
		for (let k = 0; k < bays; k++)
			out.sheet(
				wall,
				[
					Math.max(at(k), post[0] - UNDER),
					Math.min(at(k + 1), post[1] + UNDER),
				],
				[high - UNDER, head + UNDER],
				-back,
				// (One house has one glass, some of its panes lighter than others.)
				{ stuff: skin.glass, shade: 0.8 + 0.4 * random(), seed: look.seed },
			);
	}
}

/** The same wall flat, its windows to be drawn. */
export function drawnOn(
	{ out, building, skin, wall: look }: Own,
	tier: Tier,
	side: Side,
	first: number,
) {
	const wall = wallOf(tier, side);
	const [below, above] = skin.band;
	const bays = Math.max(1, Math.round(wall.long / building.bay));
	// (The ground floor is higher than the rest, and is a sheet of its own.)
	const parts = [
		[first, first || tier.to === 1 ? tier.to : 1],
		...(first || tier.to === 1 ? [] : [[1, tier.to]]),
	] as [number, number][];
	for (const [from, to] of parts) {
		const [low, high] = [levelOf(building, from), levelOf(building, to)];
		const storey = (high - low) / (to - from);
		out.sheet(wall, [0, wall.long], [low, high], 0, look, [0, bays, from, to], {
			glass: skin.glass,
			wide: 1 - (skin.pier[0] * bays) / wall.long,
			from: above / storey,
			to: 1 - below / storey,
		});
	}
}

/** The ground floor along a street: shop windows, or a lobby's, between plain uprights under a plain band. */
export function shops(
	{ out, building, wall: look, random }: Own,
	tier: Tier,
	side: Side,
	depths: Depths,
) {
	const wall = wallOf(tier, side);
	const { back, under, over } = SHOP;
	const { lo, hi, hide } = endsOf(side, wall.long, depths);
	const top = building.ground;
	const post = [0.6, wall.long - 0.6] as const;
	const parts = Math.max(1, Math.round(wall.long / mix(4, 7, random())));
	const at = (k: number) => (wall.long * k) / parts;
	const base: Look = { ...look, shade: (look.shade ?? 1) * 0.92 };
	const glass = [under, top - over] as const;
	out.bar(
		wall,
		[lo, post[0]],
		[0, top],
		[-back, 0],
		base,
		hide[0] ? "tbl" : "tb",
	);
	out.bar(
		wall,
		[post[1], hi],
		[0, top],
		[-back, 0],
		base,
		hide[1] ? "tbr" : "tb",
	);
	out.bar(wall, post, [0, under], [-back, -0.12], base, "lrb");
	out.bar(wall, post, [glass[1], top], [-back, -0.06], base, "lrt");
	for (let k = 0; k < parts; k++) {
		const [u0, u1] = [Math.max(at(k), post[0]), Math.min(at(k + 1), post[1])];
		if (k > 0 && at(k) - 0.3 > post[0] && at(k) + 0.3 < post[1])
			out.bar(
				wall,
				[at(k) - 0.3, at(k) + 0.3],
				glass,
				[-back, -0.09],
				base,
				"tb",
			);
		const shade = 0.7 + 0.6 * random();
		const panes = Math.max(1, Math.round((u1 - u0) / 1.8));
		for (let i = 0; i < panes; i++) {
			const [a, b] = [mix(u0, u1, i / panes), mix(u0, u1, (i + 1) / panes)];
			out.sheet(
				wall,
				[
					a - (i || k ? 0 : UNDER),
					b + (i < panes - 1 || k < parts - 1 ? 0 : UNDER),
				],
				[glass[0] - UNDER, glass[1] + UNDER],
				-back,
				{
					stuff: "shop",
					shade,
					seed: random(),
				},
			);
			if (i > 0)
				out.bar(
					wall,
					[a - 0.03, a + 0.03],
					glass,
					[-back, 0.08 - back],
					{ stuff: "steel" },
					"tb",
				);
		}
	}
}

/** The roof over the front door, on two posts where it reaches out far. */
export function canopy({ out, building, random }: Own, tier: Tier) {
	const { use, ground, width, streets } = building;
	// (Every other house of homes has none.)
	if (width < 9 || (use === "home" && random() < 0.5)) return;
	const wall = wallOf(tier, "front");
	const wide = use === "office" ? Math.min(9, width * 0.3) : 2.6;
	// (It stays over the pavement of a narrow street.)
	const reach = Math.min(use === "office" ? 1.7 : 2.7, streets.front! * 0.2);
	const middle = wall.long * mix(0.35, 0.65, random());
	const y = Math.max(2.3, Math.min(ground - 1.2, 3.1));
	const span = [middle - wide / 2, middle + wide / 2] as const;
	const look: Look = { stuff: use === "office" ? "steel" : "bronze" };
	out.bar(wall, span, [y, y + 0.28], [-0.05, reach], look);
	if (use === "office") return;
	for (const u of [span[0] + 0.12, span[1] - 0.2])
		out.bar(
			wall,
			[u, u + 0.08],
			[0, y],
			[reach - 0.2, reach - 0.12],
			look,
			"tb",
		);
}

/** Balconies one over another, where the wall stands back far enough for them. */
export function balconies(
	{ out, building, skin, random }: Own,
	tier: Tier,
	side: Side,
) {
	const wall = wallOf(tier, side);
	const bays = Math.max(1, Math.round(wall.long / building.bay));
	const at = (k: number) => (wall.long * k) / bays;
	const span = skin.bay[0] > 2.4 ? 1 : 2;
	const reach = 1.4;
	const from = Math.max(tier.from, 1);
	const columns = Math.floor(bays / (span * 2 + 1));
	const skip = Math.floor(random() * 2);
	for (let c = 0; c < columns; c++) {
		if (columns > 2 && c % 2 !== skip) continue;
		const k = Math.round(((c + 0.5) / columns) * bays - span / 2);
		if (k < 1 || k + span > bays - 1) continue;
		const [u0, u1] = [at(k) + 0.1, at(k + span) - 0.1];
		for (let floor = from; floor < tier.to; floor++) {
			const y = levelOf(building, floor);
			out.bar(wall, [u0, u1], [y - 0.16, y + 0.03], [0, reach], {
				stuff: "slab",
			});
			const rail: Look = { stuff: "steel", seed: random() };
			const [low, high] = [y + 0.03, y + 1.08];
			out.bar(
				wall,
				[u0, u1],
				[low, high],
				[reach - 0.08, reach - 0.03],
				rail,
				"b",
			);
			// (From behind, too, a rail is seen.)
			out.face(
				[
					wall.at(u1, low, reach - 0.08),
					wall.at(u0, low, reach - 0.08),
					wall.at(u0, high, reach - 0.08),
					wall.at(u1, high, reach - 0.08),
				],
				[-wall.normal[0], 0, -wall.normal[2]],
				rail,
			);
			for (const u of [u0, u1 - 0.05])
				out.bar(wall, [u, u + 0.05], [low, high], [0, reach - 0.08], rail, "b");
		}
	}
}
