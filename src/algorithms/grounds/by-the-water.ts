/** What belongs to a river or a pond among all that stands there: its bridge, boats, reeds, stones and lilies, and a fence along it. */
import { type BoatName, boats } from "../boat";
import { besides, type BridgeAsked, deckOf, HALF } from "../bridge";
import { randomOf } from "../random";
import { mostAt, type Sight } from "../sights";
import { hash2 } from "../value-noise";
import type { Layout, Spot, WaterSide } from "./layouts/kind";
import type { Scenery } from "./values";
import { type Rim, shoreAt, type Waters } from "./waters";

/** Where the bridge lies, along x about its middle, what is asked of it, and the blocks at its ends that lamps stand on. */
export type BridgePut = {
	x: number;
	z: number;
	asked: BridgeAsked;
	lamps: { x: number; z: number; up: number }[];
};
export type BoatPut = { x: number; z: number; turn: number; seed: number };
/** What grows or lies at the water: `size` is how high reeds are, how wide a stone or a lily's leaves lie. */
export type PlantPut = {
	kind: "reeds" | "stone" | "lilies";
	x: number;
	z: number;
	size: number;
	seed: number;
};

export function bridgeOver(
	own: Scenery,
	waters: Waters,
): BridgePut | undefined {
	if (own.bridge === "none") return undefined;
	const { x, z, span } = waters.bridge;
	return {
		x,
		z,
		lamps: [],
		asked: {
			style: own.bridge,
			span,
			round: own.arch,
			...(own.rail !== "own" && { rail: own.rail }),
			...(own.paint !== "own" && { paint: own.paint }),
			water: -waters.level,
			bed: -waters.bed,
		},
	};
}
/** Where lamps may stand by a bridge, on blocks of stone against its ends and as high as one stands there: for each corner some places, those behind it first. */
export function lampsBy({ x, z, asked }: BridgePut) {
	const { style, span, round } = asked;
	const deck = deckOf(style, span, round);
	const corners = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	] as const;
	return corners.map(([side, on]) =>
		besides(style, side).map((more) => {
			const off = side * (span / 2 + more);
			return { x: x + off, z: z + on * (HALF + 0.22), up: deck.at(off) };
		}),
	);
}
/** The deck of a bridge, or of a jetty, as one stands on it: nothing beside them. */
export function boardsOf(
	{ water }: Layout,
	bridge: BridgePut | undefined,
): (x: number, z: number) => number | undefined {
	const deck =
		bridge && deckOf(bridge.asked.style, bridge.asked.span, bridge.asked.round);
	const jetty = water?.jetty;
	return (x, z) => {
		if (deck && Math.abs(z - bridge.z) <= HALF) {
			const off = x - bridge.x;
			if (Math.abs(off) <= deck.long) return deck.at(off);
		}
		if (
			jetty &&
			x >= jetty.from &&
			x <= jetty.to &&
			z <= jetty.begins &&
			z >= jetty.ends
		)
			return PLANKS;
		return undefined;
	};
}
/** A jetty's boards lie so much higher than the bank. */
const PLANKS = 0.03;

/** Metres of water that are to be between a boat and the bank. */
const FREE = 0.12;
/** Whether all of a boat is on the water there. */
function floats(
	{ dry }: Waters,
	{ long, wide }: { long: number; wide: number },
	[x, z]: Spot,
	turn: number,
) {
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	return [-0.46, -0.25, 0, 0.25, 0.46].every((t) => {
		const half = (wide / 2) * (1 - 1.2 * Math.max(0, Math.abs(t) - 0.2));
		return [-1, 1].every((side) => {
			const [a, b] = [side * half, t * long];
			return dry(x + a * c + b * s, z - a * s + b * c) < -FREE / 2;
		});
	});
}
/** Whether two boats of a kind lie clear of each other: neither is in what the other takes up, along it and across. */
function clear(
	{ long, wide }: { long: number; wide: number },
	one: Omit<BoatPut, "seed">,
	other: Omit<BoatPut, "seed">,
) {
	const [c, s] = [Math.cos(one.turn), Math.sin(one.turn)];
	const [x, z] = [other.x - one.x, other.z - one.z];
	const slant = other.turn - one.turn;
	const [a, b] = [Math.abs(Math.cos(slant)), Math.abs(Math.sin(slant))];
	return (
		Math.abs(x * s + z * c) > (long + long * a + wide * b) / 2 + FREE ||
		Math.abs(x * c - z * s) > (wide + wide * a + long * b) / 2 + FREE
	);
}
/** As many boats as are asked for, as far as there is room: by the bank, out of the way of ships, and before nobody. */
export function mooredOn(
	{ moorings, lane = 0, jetty }: WaterSide,
	own: Scenery,
	waters: Waters,
	bridge: BridgePut | undefined,
	sights: readonly Sight[],
	seed: number,
): BoatPut[] {
	const kind = boats[own.boat as BoatName];
	const chance = randomOf(seed, 29);
	const { dry, level } = waters;
	const there: BoatPut[] = [];
	for (const [k, { at, turn }] of moorings.entries()) {
		if (there.length >= own.boats) break;
		let [x, z] = at;
		let heads = turn;
		const near = kind.wide / 2 + FREE;
		if (dry(x, z) > -near) {
			for (let i = 0; i < 5; i++) {
				const e = 0.1;
				const [dx, dz] = [
					dry(x + e, z) - dry(x - e, z),
					dry(x, z + e) - dry(x, z - e),
				];
				const long = Math.hypot(dx, dz) || 1;
				const off = dry(x, z) + near + 0.03 * i;
				[x, z] = [x - (dx / long) * off, z - (dz / long) * off];
				// (Along the edge, and its bow to those who watch if it can be.)
				heads = Math.atan2(-dz, dx);
				if (Math.cos(heads) < 0) heads += Math.PI;
			}
		}
		heads += 0.05 * (chance() - 0.5);
		const [c, s] = [Math.abs(Math.cos(heads)), Math.abs(Math.sin(heads))];
		const [wide, deep] = [
			(kind.wide * c + kind.long * s) / 2,
			(kind.wide * s + kind.long * c) / 2,
		];
		const high = level + kind.high;
		const free =
			floats(waters, kind, [x, z], heads) &&
			(!lane || Math.abs(x) - wide >= lane) &&
			(!bridge ||
				Math.abs(z - bridge.z) > deep + HALF + 0.3 ||
				Math.abs(x - bridge.x) > bridge.asked.span) &&
			(!jetty ||
				x - wide > jetty.to ||
				x + wide < jetty.from ||
				z + deep < jetty.ends) &&
			there.every((it) => clear(kind, it, { x, z, turn: heads })) &&
			[-0.4, -0.2, 0, 0.2, 0.4].every(
				(t) =>
					mostAt(
						sights,
						x + t * kind.long * Math.sin(heads),
						z + t * kind.long * Math.cos(heads),
						kind.wide / 2,
					) >= high,
			);
		if (free) there.push({ x, z, turn: heads, seed: seed + k });
	}
	return there;
}

/** So far off its edge is drawn as it is near by. */
const NEAR = 46;
/** Along the edge: reeds, or stones; and over the water lilies. */
export function plantsOf(
	{ water }: Layout,
	own: Scenery,
	waters: Waters,
	boards: (x: number, z: number) => number | undefined,
	boats: readonly BoatPut[],
	sights: readonly Sight[],
	seed: number,
): PlantPut[] {
	const list: PlantPut[] = [];
	const { dry, level, bridge } = waters;
	const long = own.boat === "narrowboat" ? 5 : 3.6;
	/** Nothing grows on a bridge, on a jetty or right beside them, nor where a boat lies. */
	const free = (x: number, z: number, round: number) =>
		[-1, 0, 1].every((a) =>
			[-1, 0, 1].every(
				(b) =>
					boards(x + a * (round + 0.25), z + b * (round + 0.25)) === undefined,
			),
		) &&
		!(
			own.bridge !== "none" &&
			Math.abs(x - bridge.x) < bridge.span / 2 + 1.6 &&
			Math.abs(z - bridge.z) < HALF + 0.5
		) &&
		boats.every(
			(it) =>
				Math.abs(z - it.z) > long * Math.abs(Math.cos(it.turn)) + 0.4 ||
				Math.abs(x - it.x) > long * Math.abs(Math.sin(it.turn)) + 1.2,
		);
	const put = (
		kind: PlantPut["kind"],
		x: number,
		z: number,
		size: number,
		high: number,
	) => {
		const most = mostAt(sights, x, z, kind === "reeds" ? 0.3 : size / 2);
		// (Reeds that would stand before somebody are lower there.)
		const least = Math.min(high, most - 0.05 - foot(x, z));
		if (least < high && (kind !== "reeds" || least < 0.5)) return;
		list.push({
			kind,
			x,
			z,
			size: kind === "reeds" ? least : size,
			seed: (seed * 37 + list.length * 11) % 997,
		});
	};
	const foot = (x: number, z: number) => shoreAt(waters, dry(x, z));
	if (own.bank === "reeds" || own.bank === "stones")
		for (const [n, line] of waters.rims.entries())
			for (const [k, { x, z, out }] of line.entries()) {
				if (-z > NEAR) continue;
				const chance = (use: number) => hash2(k, n * 7 + use, seed + 3);
				if (own.bank === "stones") {
					const size = 0.42 + 0.62 * chance(1) ** 2;
					const off = 0.16 * (chance(2) - 0.3) + 0.1;
					const at = [x + out[0] * off, z + out[1] * off] as const;
					// (Its edge is told of every half metre: large ones leave out the next.)
					if (chance(3) < 0.92 - 0.35 * size && free(...at, size / 2))
						put("stone", ...at, size, size * 0.5);
					continue;
				}
				// In beds, thick here and none there; the further out the fewer.
				const bed = Math.sin(k * 0.23 + n * 2 + seed) + 0.9 * chance(4);
				if (bed < -0.1) continue;
				for (let i = 0; i < 3; i++) {
					const off = 0.25 - 1.3 * chance(10 + i) ** 1.4;
					const along = 0.5 * (chance(20 + i) - 0.5);
					const at = [
						x + out[0] * off - out[1] * along,
						z + out[1] * off + out[0] * along,
					] as const;
					if (free(...at, 0.2))
						put("reeds", ...at, 0, 1.15 + 0.7 * chance(30 + i));
				}
			}
	if (own.lilies > 0 && water) {
		const [half, deep] = [own.water / 2 + 1, 26];
		for (let k = 0; k < 420; k++) {
			const chance = (use: number) => hash2(k, use, seed + 5);
			const x = (2 * chance(1) - 1) * half;
			const z = 2 - chance(2) * deep;
			// (In beds of their own, and none far out.)
			const thick = Math.sin(x * 0.9 + seed) + Math.cos(z * 0.8 + 2 * seed);
			const size = 0.5 + 0.5 * chance(3);
			if (dry(x, z) > -0.35 - size / 2 || thick < 1.5 - 3 * own.lilies)
				continue;
			if (chance(4) > 0.25 + 0.75 * own.lilies || !free(x, z, size / 2))
				continue;
			if (
				list.every(
					(it) =>
						it.kind !== "lilies" ||
						Math.hypot(it.x - x, it.z - z) > 0.42 * (it.size + size),
				)
			)
				put("lilies", x, z, size, 0.1);
		}
	}
	// (What stands in the water stands no higher than it is told to: from its face up.)
	return list.filter(
		({ kind, x, z }) => kind !== "reeds" || dry(x, z) > -2 || level < 0,
	);
}

/** A fence along the water, piece by piece, wherever it stands before nobody and in nobody's way. */
export function alongBank(
	{ rims, slope, bridge }: Waters,
	hasBridge: boolean,
	may: (x: number, z: number) => boolean,
): { from: Spot; to: Spot }[] {
	const off = slope + 0.42;
	const at = ({ x, z, out }: Rim): Spot => [x + out[0] * off, z + out[1] * off];
	return rims.flatMap((line) => {
		const pieces: { from: Spot; to: Spot }[] = [];
		for (let k = 4; k < line.length; k += 4) {
			const [from, to] = [at(line[k - 4]!), at(line[k]!)];
			const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
			// (Round a sharp bend its pieces would not meet.)
			if (long < 1.2 || long > 3) continue;
			const free = [0, 0.25, 0.5, 0.75, 1].every((t) => {
				const [x, z] = [
					from[0] + t * (to[0] - from[0]),
					from[1] + t * (to[1] - from[1]),
				];
				return (
					may(x, z) &&
					-z < NEAR &&
					!(
						hasBridge &&
						Math.abs(z - bridge.z) < HALF + 0.35 &&
						Math.abs(x - bridge.x) < bridge.span / 2 + 2.4
					)
				);
			});
			if (free) pieces.push({ from, to });
		}
		return pieces;
	});
}
