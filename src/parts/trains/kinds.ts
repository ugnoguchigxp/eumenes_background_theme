/**
 * How each kind of train is painted, by the part it belongs to (../../algorithms/train, `trainParts`).
 * Colours carry grey in them, as the pictures of this place do (AGENTS.md).
 */
import type { TrainName } from "../../algorithms/train";

export type TrainLook = {
	/** Its body and its stripe, as colour numbers. */
	body: number;
	accent: number;
};
export const trainLooks: Record<TrainName, TrainLook> = {
	steam: { body: 0x3d4140, accent: 0x6e4f42 },
	tgv: { body: 0xb4b8ba, accent: 0x51626e },
	shinkansen: { body: 0xc2c6c3, accent: 0x617a68 },
	zairai: { body: 0xb2b6b8, accent: 0x7c5248 },
	metro: { body: 0xadb1b3, accent: 0x556873 },
};
/** The parts that every kind shares, whatever it is painted. */
export const partColours = {
	glass: 0x232a2e,
	frame: 0x2b2d2f,
	gear: 0x3b3531,
} as const;
