/** The line itself, for one who is out on it and does not look from a train: two tracks on their bed, and the wires over them. */
import { Kind, type Writer } from "../../parts/buildings/writer";
import { mostAt, type Sight } from "../../algorithms/sights";
import { DECK, STATION } from "./parts";
import { CHUNK, type LineEvent } from "./route";

/** How far the bed goes to either side of the platform's edge, and the middle of each track, by z. */
const BED = { back: -3.95, front: 6.9 } as const;
export const TRACKS = [-1.1, 2.75] as const;
/** Lower than this there is nothing of a station but that bed. */
export const BED_UNDER = DECK + 0.4;
/** Half as far apart as a track's rails lie, middle to middle. */
const GAUGE = 0.57;
/** Metres from one sleeper to the next; further off than this from a station they show as one bed. */
const SLEEPER = 0.62;
const FINE = 75;
/** Metres from one mast to the next, where they stand, and how high the wire hangs over the rails. */
const MASTS = 45;
const MAST = 5.7;
const WIRE = DECK + 5.05;
/** How high the wall on the outer side is, and metres from rib to rib. */
const HILL = 3.7;
const RIB = 5;
const PALE = [0.56, 0.56, 0.54] as const;
const STEEL = [0.45, 0.46, 0.48] as const;

function wires(out: Writer, z: number) {
	for (const [y, thick] of [
		[WIRE, 0.03],
		[WIRE + 0.95, 0.03],
	] as const)
		out.put(
			"box",
			[CHUNK / 2, y, z, 0],
			[CHUNK, thick, thick, Kind.plain],
			[0.24, 0.25, 0.27],
		);
	for (let x = 2.5; x < CHUNK; x += 5)
		out.put(
			"box",
			[x, WIRE, z, 0],
			[0.012, 0.95, 0.012, Kind.plain],
			[0.3, 0.31, 0.33],
		);
}

/** A mast beyond both tracks, with an arm out over them. */
function mast(out: Writer, x: number) {
	out.put(
		"cylinder",
		[x, DECK - 0.05, MAST, 0],
		[0.3, 7.6, 0.3, Kind.plain],
		PALE,
	);
	const far = TRACKS[0] - 0.3;
	for (const [y, thick] of [
		[WIRE + 1.05, 0.11],
		[WIRE + 1.85, 0.07],
	] as const)
		out.put(
			"box",
			[x, y, (MAST + far) / 2, 0],
			[thick, thick, MAST - far, Kind.plain],
			STEEL,
		);
	for (const z of TRACKS)
		for (const [y, tall] of [
			[WIRE, 1.05],
			[WIRE + 1.05, 0.8],
		] as const)
			out.put(
				"box",
				[x, y, z + 0.12, 0],
				[0.05, tall, 0.05, Kind.plain],
				STEEL,
			);
}

/** The next place along the line from `x` on where a mast hides nothing that has to stay in sight. */
function clearFrom(x: number, sights: readonly Sight[]) {
	let at = x;
	while (mostAt(sights, at, MAST, 0.4) < DECK + 8) at += 1.5;
	return at;
}

/**
 * The wall that holds the hill back on the outer side. It is higher than anybody's eyes on a platform: no land is made
 * behind it, where a window never looks.
 */
function hillside(out: Writer) {
	const z = BED.front - 0.13;
	const put = (
		x: number,
		y: number,
		size: readonly [number, number, number],
		colour: readonly [number, number, number],
		towards = 0,
	) =>
		out.put(
			"box",
			[x, DECK + y, z - towards, 0],
			[...size, Kind.plain],
			colour,
		);
	put(CHUNK / 2, -0.05, [CHUNK, HILL, 0.3], [0.5, 0.5, 0.47]);
	// (Cast in two lifts: a ledge between them, a coping over them, and a rib at every joint.)
	put(CHUNK / 2, 1.7, [CHUNK, 0.1, 0.42], PALE, 0.04);
	put(CHUNK / 2, HILL - 0.05, [CHUNK, 0.16, 0.5], [0.6, 0.6, 0.57], 0.04);
	for (let x = RIB / 2; x < CHUNK; x += RIB)
		put(x, -0.05, [0.34, HILL, 0.3], PALE, 0.16);
}
/** What lies in the chunk that begins at `from`. */
export function openLine(out: Writer, events: LineEvent[], from: number) {
	const to = from + CHUNK;
	const middle = (BED.back + BED.front) / 2;
	out.put(
		"box",
		[CHUNK / 2, DECK - 0.7, middle, 0],
		[CHUNK, 0.65, BED.front - BED.back, Kind.plain],
		[0.5, 0.48, 0.45],
		0,
		[3, 3, 0, STATION],
	);
	const near = (x: number) =>
		events.some(({ start, end }) => x > start - FINE && x < end + FINE);
	for (const z of TRACKS) {
		for (const side of [-GAUGE, GAUGE]) {
			out.put(
				"box",
				[CHUNK / 2, DECK - 0.01, z + side, 0],
				[CHUNK, 0.15, 0.09, Kind.plain],
				[0.33, 0.27, 0.23],
			);
			// (Where the wheels run it is bright.)
			out.put(
				"box",
				[CHUNK / 2, DECK + 0.14, z + side, 0],
				[CHUNK, 0.012, 0.06, Kind.plain],
				[0.66, 0.67, 0.68],
			);
		}
		// (Counted, not added up: one that lies where two chunks meet belongs to one of them.)
		const first = Math.ceil(from / SLEEPER - 0.5);
		const last = Math.ceil(to / SLEEPER - 0.5);
		for (let k = first; k < last; k++) {
			const x = (k + 0.5) * SLEEPER;
			if (near(x))
				out.put(
					"box",
					[x - from, DECK - 0.05, z, 0],
					[0.24, 0.05, 1.95, Kind.plain],
					[0.6, 0.59, 0.56],
				);
		}
		wires(out, z);
	}
	hillside(out);
	// A low wall along this side, where no platform stands.
	const walls: [number, number, number][] = [];
	let at = from;
	for (const { start, end } of events) {
		walls.push([at, Math.min(to, start), BED.back + 0.13]);
		at = Math.max(at, end);
	}
	walls.push([at, to, BED.back + 0.13]);
	for (const [a, b, z] of walls)
		if (b > a)
			for (const [y, tall, deep, colour] of [
				[DECK - 0.05, 0.9, 0.26, PALE],
				[DECK + 0.85, 0.08, 0.34, [0.64, 0.64, 0.62]],
			] as const)
				out.put(
					"box",
					[(a + b) / 2 - from, y, z, 0],
					[b - a, tall, deep, Kind.plain],
					colour,
				);
	const sights = events.flatMap(({ halt }) => halt?.sights ?? []);
	for (let k = Math.floor(from / MASTS) - 1; k * MASTS < to; k++) {
		const x = clearFrom((k + 0.5) * MASTS, sights);
		if (x >= from && x < to) mast(out, x - from);
	}
}
