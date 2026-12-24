import { randomOf } from "../random";
import type { Side } from "../town/kinds";
import { noise2 } from "../value-noise";
import { clamp, mix, smooth } from "../vector";
import { CEDARS, GATE, type Span } from "./tour";

/**
 * What a path leads past, side by side and across from one another: how the ground lies there. What stands on it:
 * ./scenery.ts. Places are `l` metres along the span and `v` metres from the way's middle, out to the scene's side.
 */
export const sceneKinds = [
	/** Shrubs under the shears on rising ground, a trained pine, stones. */
	"hills",
	/** Water that winds between stones, and a bridge over it. */
	"brook",
	/** Boulders with moss on them, one over the other on a slope. */
	"rocks",
	/** A roof on four posts, with benches under it. */
	"arbour",
	/** A small house for tea, a basin before it. */
	"teahouse",
	/** Open moss, pines that stand alone, long low shrubs. */
	"lawn",
] as const;
export type SceneKind = (typeof sceneKinds)[number];

/** A rise of the ground: its middle, half its length and depth, and its height. */
type Mound = { l: number; v: number; long: number; deep: number; high: number };
/** Water that comes out under the shrubs behind a scene, winds to the way and goes in under them again. */
export type Stream = {
	/** Where it comes nearest to the way, and half its width. */
	l: number;
	v: number;
	half: number;
	sway: number;
	/** Metres a second that it runs along the way, or against it. */
	runs: number;
	/** From where to where along the way one sees it. */
	from: number;
	to: number;
};
export type Scene = {
	kind: SceneKind;
	side: Side;
	from: number;
	to: number;
	seed: number;
	mounds: Mound[];
	stream?: Stream;
	/** Level ground for a building: its middle, half its breadth, and how high it lies. */
	pad?: { l: number; v: number; half: number; high: number };
};
/** So high the water of a stream lies, and so far its bed under that. */
export const STREAM = -0.3;
const BED = 0.34;
/** The ground of a scene comes no nearer to the way's middle: only low shrubs and the stones that one steps on do. */
export const NEAREST = 1.95;
/** Scenes go so far back; there the ground rises before the wood. */
export const DEEP = 12.6;
const RIDGE = 11.6;

/** How far from the way the middle of a stream is. */
export const streamAt = ({ l, v, sway }: Stream, at: number) =>
	v +
	0.42 * (Math.sin((at - l) * 0.62 + sway) - Math.sin(sway)) +
	0.2 * Math.max(0, Math.abs(at - l) - 2.4) ** 2;
/** Metres to a stream's edge, less than 0 in it. */
export function toStream(stream: Stream, l: number, v: number) {
	const lean = (streamAt(stream, l + 0.05) - streamAt(stream, l - 0.05)) / 0.1;
	return (
		Math.abs(v - streamAt(stream, l)) / Math.hypot(1, lean) -
		stream.half -
		0.5 * (noise2(l * 0.7, v * 0.7, 41) - 0.5)
	);
}
/** One whose middle is at `l`, or so far from there that it ends within `room`. */
function streamOf(
	l: number,
	room: readonly [number, number],
	random: () => number,
): Stream {
	const stream: Stream = {
		l,
		v: mix(5.2, 5.9, random()),
		half: mix(0.78, 1.05, random()),
		sway: random() * 6.3,
		runs: random() < 0.5 ? -0.5 : 0.5,
		from: l,
		to: l,
	};
	// (The ground falls away further back: there it is under the shrubs.)
	while (streamAt(stream, stream.from) < 10.2) stream.from -= 0.1;
	while (streamAt(stream, stream.to) < 10.2) stream.to += 0.1;
	const over = Math.max(0, stream.to - room[1] + 0.4);
	const under = Math.max(0, room[0] - 0.4 - stream.from);
	const by = over && under ? (under - over) / 2 : under - over;
	return {
		...stream,
		l: l + by,
		from: stream.from + by,
		to: stream.to + by,
	};
}

/** The lengths of a path that scenes lie along, on the one side and on the other. */
type Zone = { side: Side; from: number; to: number };
function zonesOf({ district, from, to, turn }: Span): Zone[] {
	const end = to - from - 1.2;
	const both = (from: number, to: number): Zone[] =>
		([-1, 1] as const).map((side) => ({ side, from, to }));
	if (district === "gate")
		return [...both(2.2, GATE - 2.8), ...both(GATE + 3.4, end)];
	// (Past the oldest cedar and the fence round it.)
	if (district === "cedars")
		return [
			{ side: turn > 0 ? -1 : 1, from: CEDARS.at + 8.5, to: end },
			{ side: turn > 0 ? 1 : -1, from: CEDARS.at + 3.5, to: end },
		];
	return [];
}
/** About so many metres a scene is long. */
const LONG = 15;

/** What lies along a span, and in which order: no scene beside its like or across from it. */
function kindsOf({ district, set }: Span, random: () => number): SceneKind[] {
	/** In an order by lot. */
	const shuffled = <T>(all: readonly T[]) =>
		all
			.map((one) => ({ one, lot: random() }))
			.sort((a, b) => a.lot - b.lot)
			.map(({ one }) => one);
	// (Under the cedars a stream has room on the one side only.)
	if (district === "cedars") return ["rocks", "brook"];
	// (Before the gate there is little room; behind it is a brook, and a house or a roof, by turns.)
	const before = shuffled(["hills", "lawn"] as const);
	const behind = shuffled([
		"brook",
		set ? "teahouse" : "arbour",
		...shuffled(["hills", "lawn", "rocks"] as const).slice(0, 2),
	] as SceneKind[]);
	for (const [k, first] of [0, 2].entries())
		if (behind[first] === before[k])
			[behind[first], behind[first + 1]] = [behind[first + 1]!, behind[first]!];
	return [...before, ...behind];
}

const laidOut = new WeakMap<Span, Scene[]>();
/** The scenes by a span, the same ones each time. */
export function scenesOf(span: Span): Scene[] {
	const known = laidOut.get(span);
	if (known) return known;
	const random = randomOf(span.seed, 601);
	const slots = zonesOf(span).flatMap(({ side, from, to }) => {
		const many = Math.max(1, Math.round((to - from) / LONG));
		return Array.from({ length: many }, (_, k) => ({
			side,
			from: mix(from, to, k / many),
			to: mix(from, to, (k + 1) / many),
		}));
	});
	const kinds = kindsOf(span, random);
	const scenes = slots.map(({ side, from, to }, k): Scene => {
		const kind = kinds[k]!;
		const [middle, long] = [(from + to) / 2, to - from];
		const own = { kind, side, from, to, seed: Math.floor(random() * 1e6) };
		const by = (share: number) => middle + share * long;
		if (kind === "brook")
			return {
				...own,
				mounds: [],
				stream: streamOf(by(0.1 * (random() - 0.5)), [from, to], random),
			};
		if (kind === "arbour" || kind === "teahouse") {
			const l = by(0.12 * (random() - 0.5));
			const v = kind === "arbour" ? 6.6 : 7.2;
			return {
				...own,
				mounds: [],
				pad: {
					l,
					v,
					half: kind === "arbour" ? 2.1 : 2.3,
					high: kind === "arbour" ? 0.22 : 0.08,
				},
			};
		}
		const [first, next] = random() < 0.5 ? [-0.22, 0.24] : [0.22, -0.24];
		const mounds: Mound[] =
			kind === "rocks"
				? [{ l: by(0), v: 8.2, long: 0.52 * long, deep: 5.2, high: 1.75 }]
				: kind === "lawn"
					? [{ l: by(first), v: 7.4, long: 5.2, deep: 3.6, high: 0.45 }]
					: [
							{
								l: by(first),
								v: mix(6.6, 7.4, random()),
								long: Math.min(6, 0.4 * long),
								deep: 4.3,
								high: mix(1, 1.4, random()),
							},
							{
								l: by(next),
								v: mix(5.8, 6.6, random()),
								long: Math.min(4.6, 0.32 * long),
								deep: 3.4,
								high: mix(0.55, 0.85, random()),
							},
						];
		return { ...own, mounds };
	});
	laidOut.set(span, scenes);
	return scenes;
}

/** How high the ground is at `l` and `u` to the way's right, that would lie `high` without the scenes there. */
export function shaped(span: Span, l: number, u: number, high: number) {
	const v = Math.abs(u);
	if (v < NEAREST) return high;
	const side = u > 0 ? 1 : -1;
	let up = 0;
	let ridge = 0;
	let level = high;
	let stream = Infinity;
	for (const scene of scenesOf(span)) {
		if (scene.side !== side || l < scene.from - 5 || l > scene.to + 5) continue;
		ridge = Math.max(
			ridge,
			smooth(scene.from - 1.4, scene.from + 2.2, l) *
				smooth(scene.to + 1.4, scene.to - 2.2, l),
		);
		for (const mound of scene.mounds) {
			const off =
				Math.hypot((l - mound.l) / mound.long, (v - mound.v) / mound.deep) *
				(1 + 0.4 * (noise2(l * 0.4, v * 0.4, scene.seed % 97) - 0.5));
			up += mound.high * smooth(1, 0.1, off);
		}
		const { pad } = scene;
		if (pad)
			level = mix(
				pad.high,
				level,
				smooth(
					pad.half + 0.2,
					pad.half + 2.2,
					Math.max(Math.abs(l - pad.l), Math.abs(v - pad.v)),
				),
			);
		if (scene.stream) {
			// (Round its ends the ground closes over it.)
			const on = clamp(l, scene.stream.from, scene.stream.to);
			const past = Math.abs(l - on);
			const off = toStream(scene.stream, on, v);
			stream = Math.min(stream, past ? Math.max(0, off) + past : off);
		}
	}
	const back =
		(1.5 + 1.1 * noise2(l * 0.17, side * 7, 43)) *
		smooth(3.6, 0.6, Math.abs(v - RIDGE));
	const long = span.to - span.from;
	const lies =
		level +
		(Math.max(up, ridge * back) + 0.3 * Math.min(up, ridge * back)) *
			smooth(NEAREST, 4.2, v) *
			// (Where the bank ends it ends, too.)
			smooth(15.9, 14.4, v) *
			// (And from one district into the next the ground goes on as it is.)
			smooth(0, 2.6, Math.min(l, long - l));
	if (stream === Infinity || v > 14.4) return lies;
	const bed = STREAM - 0.02 - BED * smooth(0, 0.7, -stream);
	const wet =
		stream < 0
			? bed
			: // (The higher the bank, the further it takes to rise: no wall of earth stands by the water.)
				mix(
					STREAM - 0.02,
					lies,
					clamp(stream / (1.5 + 1.3 * Math.max(0, lies)), 0, 1) ** 0.6,
				);
	return mix(lies, wet, smooth(0, 0.8, Math.min(l, long - l)));
}
/** Whether a stream runs there, or its wet edge. */
export const drowned = (span: Span, l: number, u: number) =>
	scenesOf(span).some(
		({ side, stream }) =>
			stream &&
			u * side > 0 &&
			l > stream.from &&
			l < stream.to &&
			toStream(stream, l, u * side) < 0.2,
	);
/** Whether a scene lies at `l` and `u`, `more` metres round it counted in: there the wood's own trees keep away. */
export const inScene = (span: Span, l: number, u: number, more = 0) =>
	scenesOf(span).some(
		({ side, from, to }) =>
			l > from - more &&
			l < to + more &&
			u * side > 0 &&
			u * side < DEEP + more,
	);
