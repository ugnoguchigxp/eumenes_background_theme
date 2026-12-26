/** What an open ground is laid with in pieces, as the layers of a floor (../../parts/floors). What grows or lies loose is painted (../../parts/grounds/floor.ts). */
import type { Floor } from "../../algorithms/grounds";
import type { Laid, Surface } from "../../algorithms/floors";
import { faceOf, type FloorAsked } from "../../things/kit/floor-face";
import { HALF } from "../open-overhead";

/** As it is to be seen, 0 to 255. */
type Rgb = readonly [number, number, number];
type Own = {
	kind: FloorAsked["kind"];
	/** What it is laid as here, where that is another way than such a floor is by itself. */
	laid: Partial<Laid>;
	/** Those of its pieces, and that of its joints. */
	pieces: readonly Rgb[];
	joint: Rgb;
};
const laid: Partial<Record<Floor, Own>> = {
	// Small stones set in bows across it, as wide as a man's arms.
	cobbles: {
		kind: "cobbles",
		laid: {
			by: "bricks",
			unit: [0.054, 0.105],
			bows: 1.36,
			joint: 0.012,
			deep: 0.012,
			bevel: 0.022,
			varies: 0.1,
			tilts: 0.02,
		},
		pieces: [
			[181, 178, 172],
			[190, 186, 179],
			[196, 192, 184],
			[174, 174, 174],
			[186, 181, 173],
			[192, 189, 182],
			[176, 172, 165],
		],
		joint: [150, 146, 138],
	},
	slabs: {
		kind: "mixed-stone",
		// (Its longer pieces lie across the way of whoever looks at the stage.)
		laid: { joint: 0.01, varies: 0.06, turned: Math.PI / 2 },
		pieces: [
			[197, 192, 181],
			[202, 197, 186],
			[192, 189, 182],
			[200, 193, 179],
			[190, 188, 184],
			[203, 198, 189],
			[196, 189, 176],
		],
		joint: [139, 134, 122],
	},
	// Bricks in twos, one pair across the next.
	tiles: {
		kind: "parquet",
		laid: {
			unit: [0.1075, 0.1075],
			joint: 0.01,
			deep: 0.004,
			bevel: 0.005,
			varies: 0.08,
			tilts: 0.006,
		},
		pieces: [
			[196, 178, 164],
			[204, 190, 176],
			[188, 168, 154],
			[200, 183, 167],
			[193, 172, 156],
			[206, 194, 182],
			[186, 170, 160],
		],
		joint: [146, 138, 126],
	},
};

/** The surface of a ground that is laid with that, and its colours; none, if it is painted. */
export function floorFor(
	floor: Floor,
): { surface: Surface; colours: Rgb[] } | undefined {
	const own = laid[floor];
	if (!own) return undefined;
	const size = [2 * HALF, 2 * HALF] as const;
	const { surface } = faceOf(
		{ kind: own.kind, seed: 1, chance: () => 0.5 },
		size,
	);
	const { grain: _, ...face } = surface;
	return {
		surface: {
			...face,
			laid: {
				...surface.laid!,
				...own.laid,
				from: [0, 0],
				...(own.pieces.length > 1 && { colours: "any" as const }),
			},
			// (Weathered: broad stains, and the grain of the stone.)
			mottle: { wide: 0.16, shows: 0.1, high: 0.0008 },
		},
		colours: Array.from({ length: 8 }, (_, i): Rgb => {
			const [r, g, b] = i === 7 ? own.joint : (own.pieces[i] ?? own.pieces[0]!);
			return [r / 255, g / 255, b / 255];
		}),
	};
}
