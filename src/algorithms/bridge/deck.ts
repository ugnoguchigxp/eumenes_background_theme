/** Where one walks on a bridge: how long it is, how high at each place, and what room there is under it. */
import { clamp } from "../vector";
import { type BridgeName, type BridgeStyle, bridgeStyles } from "./styles";

/** So far does a bridge go on over either bank; and so far is it from its middle line to its edge. */
export const LANDS = 1.6;
export const HALF = 1.7;
/** It lies so much higher than the ground where it begins, that this does not come through it. */
const LAID = 0.03;
/** A step on one is no higher than that; and one that rises less than so much has none. */
const [RISE, STEPPED] = [0.12, 0.2] as const;
/** The most that one goes up on it, for each metre on: where it is steepest, at its ends. */
const STEEP = 0.36;
/** From where one stands to the underside, by what carries it. */
const thick: Record<BridgeStyle["carried"], number> = {
	vault: 0.42,
	ribs: 0.4,
	beams: 0.36,
	girder: 0.34,
	leaves: 0.34,
	draw: 0.3,
};

export type Deck = {
	/** Metres from its middle to either end, and to the water's edge under it. */
	long: number;
	bank: number;
	/** How high its middle is over its ends. */
	high: number;
	/** How high one stands on it, `x` metres from its middle. */
	at(x: number): number;
	/** Where the edges of its steps lie, on the one side, from the lowest up: none, if it has none. */
	edges: readonly number[];
	/** How high its underside is at its middle. */
	under: number;
};
/** `round`: from 0, flat, to 1, as round as one can still walk over. */
export function deckOf(style: BridgeName, span: number, round: number): Deck {
	const own: BridgeStyle = bridgeStyles[style];
	const bank = span / 2;
	const long = bank + LANDS;
	const high = Math.min(
		own.most ?? Infinity,
		(clamp(round) * STEEP * long) / 2,
	);
	const many = own.stepped && high >= STEPPED ? Math.ceil(high / RISE) : 0;
	const edges = Array.from(
		{ length: many },
		(_, k) => long * Math.sqrt(1 - (k + 0.5) / many),
	);
	return {
		long,
		bank,
		high,
		edges,
		at(x) {
			const off = Math.abs(x);
			if (many)
				return (
					LAID + (high * edges.filter((edge) => off <= edge).length) / many
				);
			return LAID + high * (1 - clamp(off / long) ** 2);
		},
		under: LAID + high - thick[own.carried],
	};
}

/** So far under the bridge does nothing go that passes there. */
const FREE = 0.1;
/** How high something may stand out of the water, which lies `water` metres under the ends, that goes through under the middle and is so wide to either side. */
export function roomUnder(
	style: BridgeName,
	{ under, high, long, bank }: Deck,
	water: number,
	half: number,
) {
	const { carried } = bridgeStyles[style];
	const bow = Math.sqrt(1 - Math.min(1, half / bank) ** 2);
	const crown = under + water;
	return (
		(carried === "vault"
			? crown * bow
			: carried === "ribs"
				? crown * bow ** 1.3 - 0.1
				: crown - high * (half / long) ** 2) - FREE
	);
}
