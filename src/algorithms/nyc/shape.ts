/** The shape of a building, or of a block of them, for how near it is seen. */
import type { Mesh } from "../mesh";
import { randomOf } from "../random";
import type { Blocked } from "./block";
import { levelOf, type Building } from "./building";
import {
	backOf,
	balconies,
	canopy,
	drawnOn,
	SHOP,
	shops,
	windows,
	details,
	type Depths,
	type Detail,
	type Own,
} from "./front";
import { skins, type Skin } from "./kinds";
import { sides, type Plate, type Side } from "./law";
import { about, crown, ring } from "./roof";
import { wallOf, Writer, type Look } from "./writer";

/** How high the wall round a roof is, and how thick. */
const PARAPET = 1.1;
const THICK = 0.3;
/** A balcony needs so much between its wall and the lot's edge. */
const BALCONY = 1.5;

/** From this height on a wall sees all of the sky before it. */
const CLEAR = 26;

/** How far a floor stays off its lot's edge on one side. */
const gapOf = ({ width, depth }: Building, plate: Plate, side: Side) =>
	({
		front: depth / 2 - plate.z1,
		back: plate.z0 + depth / 2,
		left: plate.x0 + width / 2,
		right: width / 2 - plate.x1,
	})[side];

function build(out: Writer, building: Building, detail: Detail) {
	// Each part draws its own numbers: what is left out from afar changes nothing in the rest.
	const of = (part: number, tier = 0, side = 0) =>
		randomOf(building.seed, 3, part, tier, side);
	const random = of(0);
	const skin: Skin = skins[building.skin];
	const wall: Look = {
		stuff: skin.wall,
		shade: 0.86 + 0.28 * random(),
		seed: random(),
	};
	const own = (...part: Parameters<typeof of>): Own => ({
		out,
		building,
		skin,
		wall,
		random: of(...part),
	});
	const { tiers, streets, ground } = building;
	// So much of the sky is seen from a wall as the houses across leave free.
	const street = streets.front ?? 18;
	out.clear = CLEAR;
	out.open = (y) => {
		const over = Math.max(0, CLEAR - y);
		return 1 - 0.55 * (over / Math.hypot(over, street));
	};
	const near = detail === "near";
	tiers.forEach((tier, i) => {
		const [bottom, top] = [
			levelOf(building, tier.from),
			levelOf(building, tier.to),
		];
		const last = i === tiers.length - 1;
		/** A wall right at a neighbour's has no windows. */
		const blind = (side: Side) =>
			!streets[side] && gapOf(building, tier, side) < 0.05;
		const depthsOf = (back: (side: Side) => number) =>
			Object.fromEntries(
				sides.map((side) => [side, blind(side) ? 0 : back(side)]),
			) as Depths;
		const below = depthsOf((side) => (streets[side] ? SHOP.back : 0));
		const above = depthsOf(() => (near ? backOf(skin) : 0));
		// From some way off the ground floor is as those above it.
		const shop = tier.from === 0 && detail !== "far";
		const first = shop ? 1 : tier.from;
		sides.forEach((side, k) => {
			const flat = wallOf(tier, side);
			if (blind(side)) {
				const look = { ...wall, stuff: skin.blind };
				out.sheet(flat, [0, flat.long], [bottom, top], 0, look);
				return;
			}
			if (shop && streets[side]) shops(own(1, i, k), tier, side, below);
			else if (shop) out.sheet(flat, [0, flat.long], [0, ground], 0, wall);
			if (first >= tier.to) return;
			if (near) windows(own(2, i, k), tier, side, first, above);
			else drawnOn(own(2, i, k), tier, side, first);
			if (
				near &&
				last &&
				building.balconies &&
				gapOf(building, tier, side) > BALCONY
			)
				balconies(own(3, i, k), tier, side);
		});
		const roof = of(4, i);
		out.floor(tier, top, {
			stuff: "roof",
			shade: 0.85 + 0.3 * roof(),
			seed: roof(),
		});
		const { kind } = building.crown;
		const over = tiers[i + 1];
		if (detail !== "far" && (over || kind === "house" || kind === "tanks"))
			// (Not where the next floors go straight up from the same wall.)
			ring(
				out,
				tier,
				[top, top + PARAPET],
				THICK,
				wall,
				sides.filter(
					(side) =>
						!over ||
						gapOf(building, over, side) > gapOf(building, tier, side) + THICK,
				),
			);
		if (shop) canopy(own(5), tier);
	});
	crown(own(6), tiers.at(-1)!, detail);
}

/**
 * A building, its lot's middle at 0, 0 and its front towards +z; or a block with the pavement round it. Of the corners,
 * `uv` counts bays and floors where windows are to be drawn, and metres on other sheets and floors; what is small has
 * none. `extra.look`: the number of its material in `stuffs`, how
 * light it is of its kind, a number of its own, and how far it lies open to the sky. `extra.window`: where on a flat wall
 * windows are to be drawn: the number of their glass, the share of a bay they take, from where and to where of
 * a storey; four noughts where there are none.
 */
export function meshOf(what: Building | Blocked, detail: Detail): Mesh {
	if (!details.includes(detail))
		throw new RangeError(
			`detail is one of ${details.join(", ")}, not ${detail}`,
		);
	const out = new Writer();
	if (!("buildings" in what)) {
		build(out, what, detail);
		return out.mesh();
	}
	const { long, deep, walk, buildings } = what;
	const kerb = about(0, 0, long + walk.avenue * 2, deep + walk.street * 2);
	for (const side of sides) {
		const wall = wallOf(kerb, side);
		out.sheet(wall, [0, wall.long], [-0.15, 0], 0, {
			stuff: "paving",
			shade: 1.1,
		});
	}
	out.open = () => 0.6;
	out.floor(kerb, 0, { stuff: "paving" });
	for (const { x, z, quarter, building } of buildings) {
		out.moved(x, z, quarter);
		build(out, building, detail);
	}
	return out.mesh();
}
