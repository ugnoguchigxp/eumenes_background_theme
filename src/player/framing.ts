/**
 * Where the lens is for a picture of a scene that is told as a film is (../play/film.ts): beside those whom it is of,
 * wherever there is room, and so far off that all is in it that is to be. Of two who have to do with each other it stays
 * on one side, whichever of them it is of, so that they go on looking at each other from one picture to the next. It is
 * settled by how all stood as it was cut to; from then on it stays, comes nearer, goes further off, goes round them, or
 * goes along with whoever walks. Nothing hangs on the picture before.
 */
import { MathUtils } from "three";
import { eyesAt, hasRoom, headOf, type Scene, type StagePlan } from "../play";
import type { Aimed, Frame, Size } from "../play/film";
import { own, type Spot } from "../play/registered";
import { apart } from "../play/ways";
import type { Seen } from "./drawn";
import { type Heights, inWay, largeness, WIDE } from "./near";

type V = Seen["eye"];
type Stage = Pick<
	StagePlan,
	"shots" | "opening" | "around" | "within" | "roam"
>;
type Asked = {
	frame: Frame;
	scene: Pick<Scene, "camera" | "bodies"> & Partial<Pick<Scene, "people">>;
	stage: Stage;
	heights: Heights;
	aspect: number;
};
const DEGREES = Math.PI / 180;
const turned = (it: number) =>
	it - 2 * Math.PI * Math.round(it / (2 * Math.PI));
const gap = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const from = ([x, z]: Spot, angle: number, far: number): Spot => [
	x + far * Math.sin(angle),
	z + far * Math.cos(angle),
];
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Metres of somebody over their eyes and under them that a picture has, and through what lens it is seen: a face through a long one. */
const SIZES: Readonly<
	Record<Size, { over: number; under: number; fov: number }>
> = {
	close: { over: 0.17, under: 0.3, fov: 20 },
	chest: { over: 0.22, under: 0.62, fov: 24 },
	knees: { over: 0.26, under: 1.15, fov: 28 },
	whole: { over: 0.32, under: Infinity, fov: 32 },
	far: { over: 2.2, under: Infinity, fov: 38 },
};
/** Metres over somebody's eyes from which each size is seen from above. */
const ABOVE: Readonly<Record<Size, number>> = {
	close: 0.4,
	chest: 0.65,
	knees: 1.1,
	whole: 1.8,
	far: 3.6,
};
/** And under them, from which it is seen from below: a face from far down is a chin. */
const BELOW: Readonly<Record<Size, number>> = {
	close: 0.2,
	chest: 0.45,
	knees: 0.85,
	whole: 1.3,
	far: 1.4,
};
/** How far over a thing it is seen from, of what is round it in the picture: things are looked down on. */
const OVERS = { low: 0.1, eye: 1.7, high: 3.4 };
/** Metres round a thing that a picture of it has. */
const ROUND: Readonly<Record<Size, number>> = {
	close: 0.24,
	chest: 0.42,
	knees: 0.75,
	whole: 1.1,
	far: 2.6,
};
/** Metres from the middle of somebody to their shoulder, and of the picture that are left free before a face, of what it has to that side. */
const [WIDTH, FREE] = [0.26, 0.24];
/** From which way each side of somebody is seen, from where they look, and how far it may be off. */
const SIDES = {
	front: { at: 32, most: 40 },
	side: { at: 84, most: 38 },
	back: { at: 148, most: 34 },
};
const STEP = 4;
/** So bad is a place where no lens can be. */
const NOWHERE = 50;
/** It comes nearer than it should, and has a wider lens for that, rather than be where there is no room. */
const NEARER = [1, 0.86, 0.72, 0.6, 0.48, 0.38, 0.28];
/** Degrees that no lens is wider than, and metres that it is at the least from anybody, and over the ground. */
const [WIDEST, NEAREST, OVER] = [62, 0.7, 0.16];
/** Metres of somebody that hide what is behind them. */
const BROAD = 0.42;
/** Seconds in which it comes nearer, or goes off, and goes round; how much of the way is left then, and how far round it is. */
const MOVES = { long: 7, in: 0.7, out: 1.9, round: 11, sweep: 40 };

/** Metres before whoever goes along in something, and behind them, that are taken up by that and by what draws it, and how high that is. */
const DRAWN = { before: 3.1, behind: 0.5, high: 1.5, wide: 0.5 };

type Point = { at: V; wide: number };
type Body = { points: Point[]; face: V; times: number };

/** All of somebody or of something that is to be in a picture. */
function bodyOf(
	{ id, way, sits, gets, down, thing, rides }: Aimed,
	size: Size,
	{ eyes, groundAt }: Heights,
	now?: Spot,
): Body {
	const on = now ? [now] : way;
	const last = on.at(-1)!;
	const ground = groundAt(...last);
	if (thing) {
		const high =
			ground +
			(thing.by === undefined
				? Math.max(thing.high, 0.1)
				: thing.high * eyes(thing.by));
		// (Of a tall one all is seen, but from near.)
		const part = size === "close" ? 0 : size === "chest" ? 0.35 : 0.58;
		const round = Math.max(ROUND[size], part * (thing.tall ?? 0));
		return {
			points: [-1, 1].map((it) => ({
				at: [last[0], high + it * round, last[1]] as V,
				wide: round,
			})),
			face: [last[0], high, last[1]],
			times: 1,
		};
	}
	const times = largeness(eyes(id));
	const { over, under } = SIZES[size];
	if (down) {
		const tall = eyes(id);
		const [x, z] = from(last, down.yaw, down.far * tall);
		const head: V = [x, groundAt(x, z) + down.high * tall, z];
		const all =
			size === "close" || size === "chest"
				? [head]
				: [head, [last[0], ground + 0.2, last[1]] as V];
		return {
			points: [
				...all.flatMap(([x, y, z]) =>
					[-0.3, 0.5].map((up) => ({
						at: [x, y + up * times, z] as V,
						wide: 0.45 * times,
					})),
				),
				...(down.stands ? [down.stands] : []).map(([x, z]) => ({
					at: [x, groundAt(x, z) + tall + over * times, z] as V,
					wide: WIDTH * times,
				})),
			],
			face: head,
			times,
		};
	}
	const eye = eyesAt(eyes(id), sits);
	// (Of whoever sits down or gets up, both are seen.)
	const was = gets ? eyesAt(eyes(id), gets.from) : eye;
	const points = on.flatMap(([x, z]) => {
		const foot = groundAt(x, z);
		// (Of whoever walks through a picture that stays, all is seen to where the size has it.)
		return [
			Math.max(eye, was) + over * times,
			Math.max(-0.06, Math.min(eye, was) - under * times),
		].map((y) => ({ at: [x, foot + y, z] as V, wide: WIDTH * times }));
	});
	if (rides && way.length > 1 && size !== "close" && size !== "chest") {
		const [first, end] = [way[0]!, way.at(-1)!];
		const long = gap(first, end) || 1;
		const [dx, dz] = [(end[0] - first[0]) / long, (end[1] - first[1]) / long];
		for (const off of [DRAWN.before, -DRAWN.behind])
			for (const up of [0, DRAWN.high])
				points.push({
					at: [last[0] + dx * off, ground + up, last[1] + dz * off],
					wide: DRAWN.wide,
				});
	}
	return { points, face: [last[0], ground + eye, last[1]], times };
}

type Lens = { angle: number; far: number };
type Shape = {
	/** What is looked at. */
	to: V;
	/** Metres over that of the lens. */
	up: number;
	/** What is to be in it, as it lies about that. */
	points: readonly Point[];
	aspect: number;
};
/** How far off the lens is to be on that side for all to be in it; or how wide it has to be there. */
function fits({ to, up, points, aspect }: Shape, angle: number) {
	const axes = (far: number) => {
		const long = Math.hypot(far, up);
		const back: V = [
			(Math.sin(angle) * far) / long,
			up / long,
			(Math.cos(angle) * far) / long,
		];
		const right: V = [Math.cos(angle), 0, -Math.sin(angle)];
		const high: V = [
			(-Math.sin(angle) * up) / long,
			far / long,
			(-Math.cos(angle) * up) / long,
		];
		return { back, right, high, long };
	};
	const edges = (far: number) => {
		const { back, right, high, long } = axes(far);
		return points.map(({ at, wide }) => {
			const it = minus(at, to);
			return {
				side: Math.max(
					Math.abs(dot(it, high)),
					(Math.abs(dot(it, right)) + wide) / aspect,
				),
				deep: dot(it, back),
				long,
			};
		});
	};
	return {
		far(fov: number) {
			const half = Math.tan((fov * DEGREES) / 2);
			let far = 3;
			for (let i = 0; i < 6; i++) {
				const need = Math.max(
					...edges(far).map(({ side, deep }) => side / half + deep),
				);
				far = Math.max(0.5, Math.sqrt(Math.max(0.25, need ** 2 - up ** 2)));
			}
			return far;
		},
		fov(far: number) {
			const half = Math.max(
				...edges(far).map(
					({ side, deep, long }) => side / Math.max(0.2, long - deep),
				),
			);
			return (2 * Math.atan(half)) / DEGREES;
		},
	};
}
const middleOf = (points: readonly Point[]): V => {
	const ends = [0, 1, 2].map((i) => {
		const all = points.map(({ at }) => at[i]!);
		return (Math.min(...all) + Math.max(...all)) / 2;
	});
	return ends as unknown as V;
};

type Free = {
	stage: Stage;
	bodies: NonNullable<Scene["bodies"]>;
	/** Those who are in the picture, and who are not. */
	seen: readonly Spot[];
	others: readonly Spot[];
	/** Whether nothing is to be before those who are in it: but the shoulder that is looked over. */
	faces: readonly Spot[];
};
/** How bad a place for the lens is: nothing if there is no room at all. */
function worthOf(eye: Spot, { stage, bodies, seen, others, faces }: Free) {
	const room = stage.roam ?? stage.within;
	if (room ? !hasRoom(room, eye) : !stage.around && !before(eye, stage))
		return undefined;
	if ([...seen, ...others].some((it) => gap(it, eye) < NEAREST))
		return undefined;
	if (bodies.some((it) => inWay(it, eye, eye))) return undefined;
	let bad = 0;
	for (const face of faces) {
		for (const it of others) if (apart([eye, face], [it, it]) < BROAD) bad++;
		for (const it of seen)
			if (gap(it, face) > 0.3 && apart([eye, face], [it, it]) < BROAD) bad++;
		for (const it of bodies) if (inWay(it, eye, face)) bad++;
		for (const it of room?.stands ?? [])
			if (apart([eye, face], [it.from, it.to]) < it.wide / 2) bad += 0.7;
	}
	return bad;
}
/** Where nothing is known of what is built there, no lens is further back than that from which all of the stage is seen. */
function before(eye: Spot, { shots, opening }: Stage) {
	const { eye: at, to } = own(shots, opening)!;
	const line = Math.atan2(to[0] - at[0], to[2] - at[2]);
	const by = (it: Spot) =>
		(it[0] - at[0]) * Math.sin(line) + (it[1] - at[2]) * Math.cos(line);
	return by(eye) > 0;
}

/** Seconds in which it comes to stand still again; how often in a second it goes to and fro; and of half the picture how far. */
type Place = Lens & { shape: Shape };
const TREMBLES = { long: 0.7, aside: 6.7, up: 8.9, far: 0.045 };
/** Where the lens was found to be for each picture: it is looked for as it is cut to, and not again while nothing else is to be in it. */
const found = new WeakMap<Frame, { key: string; lens: Place }>();
function kept(frame: Frame, key: string, find: () => Place): Place {
	const known = found.get(frame);
	if (known?.key === key) return known.lens;
	const lens = find();
	found.set(frame, { key, lens });
	return lens;
}
/** The picture at a moment since it was cut to. */
export function framing(asked: Asked): Seen {
	const seen = still(asked);
	const { shakes } = asked.frame;
	const since = (asked.scene.camera?.since ?? 0) - (shakes ?? Infinity);
	if (since < 0) return seen;
	const { long, aside, up, far } = TREMBLES;
	const { eye, to, fov } = seen;
	const off = Math.hypot(...minus(to, eye)) * Math.tan((fov * DEGREES) / 2);
	const much = off * far * Math.exp(-since / long);
	const wave = (often: number) => much * Math.sin(2 * Math.PI * often * since);
	const line = Math.atan2(to[0] - eye[0], to[2] - eye[2]);
	const [x, y] = [wave(aside), wave(up)];
	return {
		eye,
		to: [to[0] + x * Math.cos(line), to[1] + y, to[2] - x * Math.sin(line)],
		fov,
	};
}
function still(asked: Asked): Seen {
	const { frame, scene, stage, heights, aspect: whole } = asked;
	const aspect = Math.min(whole, WIDE * 1.2);
	const since = scene.camera?.since ?? 0;
	const { of, size, moves } = frame;
	const both = of.flatMap((it) => (it ? [it] : []));
	const goes = moves === "with";
	const all = both.map((it) =>
		bodyOf(it, size, heights, goes ? it.way.at(-1) : undefined),
	);
	const ends = both.map(({ way }) => way.at(-1)!);
	const seen = both.flatMap((it) => (it.thing ? [] : [it.way.at(-1)!]));
	const others = (scene.camera?.then?.people ?? [])
		.filter(({ who }) => !both.some(({ id }) => id === who))
		.map(({ at }) => at);
	const free: Free = {
		stage,
		bodies: scene.bodies ?? [],
		seen,
		others,
		faces: ends,
	};
	const over = frame.past && all[1] && shoulder(frame, all, ends, free, aspect);
	if (over) return over;
	// (Where there is no room behind a shoulder, whoever is spoken to is seen alone.)
	const [bodies, line] = frame.past
		? [[all[1] ?? all[0]!], frame.line + Math.PI]
		: [all, frame.line];
	const side = turned(frame.side - line) >= 0 ? 1 : -1;
	const way = SIDES[frame.past ? "front" : frame.from];
	const points = bodies.flatMap((it) => it.points);
	const [first] = bodies as [Body];
	const times = Math.max(...bodies.map((it) => it.times));
	const middle = middleOf(points);
	const eyes =
		bodies.reduce((sum, { face }) => sum + face[1], 0) / bodies.length;
	const ground = heights.groundAt(middle[0], middle[2]);
	const roof = stage.roam?.high ?? Infinity;
	const high = Math.min(
		roof,
		both[0]!.thing
			? eyes + OVERS[frame.height] * ROUND[size]
			: frame.height === "low"
				? Math.max(ground + 0.3, eyes - BELOW[size] * times)
				: frame.height === "high"
					? eyes + ABOVE[size] * times
					: eyes - 0.04,
	);
	/** The picture is a little to where somebody looks: there is more free before a face than behind it. */
	const lead = bodies.length === 1 && !both[0]!.thing && size !== "far";
	const shapeAt = (angle: number): Shape => {
		const half = points.reduce((most, { at, wide }) => {
			const aside = Math.abs(
				dot(minus(at, middle), [Math.cos(angle), 0, -Math.sin(angle)]),
			);
			return Math.max(most, aside + wide, Math.abs(at[1] - middle[1]) * aspect);
		}, 0);
		const by = lead ? FREE * half * Math.abs(Math.sin(angle - line)) : 0;
		const to: V = [
			middle[0] + by * Math.sin(line),
			middle[1],
			middle[2] + by * Math.cos(line),
		];
		return { to, up: high - middle[1], points, aspect };
	};
	const wide = moves === "out" ? MOVES.out : 1;
	const turns =
		moves === "round" ? [-0.5, 0, 0.5].map((it) => it * MOVES.sweep) : [0];
	const places = goes ? both[0]!.way : [ends.at(-1)!];
	const find = () => {
		let best: (Lens & { cost: number; shape: Shape }) | undefined;
		// (With one's back to a wall there is nothing to be seen from behind: then from any side.)
		for (const most of [way.most, 180]) {
			if (best && best.cost < NOWHERE) break;
			for (const [k, part] of NEARER.entries()) {
				// (Nothing that is nearer can be better than that.)
				if (best && best.cost <= 0.35 * k) break;
				for (const one of [side, -side])
					for (let off = -most; off <= most; off += STEP) {
						const angle = line + one * (way.at + off) * DEGREES;
						const shape = shapeAt(angle);
						const far = fits(shape, angle).far(SIZES[size].fov) * part;
						// (Not all of it is in the picture, if there is no other place at all.)
						const nowhere = best !== undefined && best.cost >= NOWHERE;
						if (part < 1 && !nowhere && fits(shape, angle).fov(far) > WIDEST)
							continue;
						let bad = 0;
						for (const place of places)
							for (const turn of turns) {
								const base = goes
									? ([
											shape.to[0] + place[0] - ends[0]![0],
											shape.to[2] + place[1] - ends[0]![1],
										] as const)
									: ([shape.to[0], shape.to[2]] as const);
								const eye = from(base, angle + turn * DEGREES, far * wide);
								const by = goes
									? { ...free, seen: [place], faces: [place] }
									: free;
								bad += worthOf(eye, by) ?? 2 * NOWHERE;
							}
						// (On the other side whoever looked to the left looks to the right: that is worse than any other way.)
						const cost =
							bad / (places.length * turns.length) +
							Math.abs(off) / 60 +
							0.35 * k +
							(one === side ? 0 : 1.1);
						if (!best || cost < best.cost) best = { angle, far, cost, shape };
					}
			}
		}
		return best!;
	};
	const { angle, far, shape } = kept(
		frame,
		JSON.stringify([aspect, all, free.bodies, others, high]),
		find,
	);
	const much = MathUtils.smoothstep(since, 0, MOVES.long);
	const fov = Math.min(WIDEST, fits(shape, angle).fov(far));
	const near =
		moves === "in"
			? 1 - (1 - MOVES.in) * much
			: moves === "out"
				? 1 + (wide - 1) * much
				: 1;
	const round =
		moves === "round"
			? side * MOVES.sweep * (0.5 - MathUtils.smoothstep(since, 0, MOVES.round))
			: 0;
	const shift = goes ? gone(both, ends, scene, heights) : ([0, 0, 0] as const);
	// (As it comes nearer it comes to look at the face.)
	const to = shape.to.map((it, i) => {
		const face = i === 1 ? first.face[1] - 0.06 * times : it;
		return (
			MathUtils.lerp(it, face, moves === "in" ? 0.7 * much : 0) + shift[i]!
		);
	}) as unknown as V;
	const [x, z] = from([to[0], to[2]], angle + round * DEGREES, far * near);
	const y = Math.max(
		Math.min(roof, to[1] + shape.up * near),
		heights.groundAt(x, z) + OVER,
	);
	return { eye: [x, y, z], to, fov };
}
/** Metres up or down within a step or two of somebody that are no stair. */
const DROP = 0.5;
/** How far those who walk are now from where they get to. */
function gone(
	both: readonly Aimed[],
	ends: readonly Spot[],
	{ people }: Asked["scene"],
	{ eyes, groundAt }: Heights,
): V {
	const all = both.flatMap(({ id, thing }, i) => {
		const now = thing ? undefined : people?.get(id);
		if (!now) return [];
		const { at } = headOf(now, eyes(id));
		const end = ends[i]!;
		// (The ground is evened out: it does not go up a stair step by step. What is under the edge of a bridge is none of it.)
		const level = ([x, z]: Spot) => {
			const own = groundAt(x, z);
			const round = [-0.6, 0, 0.6].flatMap((it) => [
				groundAt(x + it, z),
				groundAt(x, z + it),
			]);
			return (
				round.reduce(
					(sum, it) => sum + (Math.abs(it - own) > DROP ? own : it),
					0,
				) / round.length
			);
		};
		return [[at[0] - end[0], level(at) - level(end), at[1] - end[1]] as V];
	});
	const mean = (i: 0 | 1 | 2) =>
		all.reduce((sum, it) => sum + it[i], 0) / (all.length || 1);
	return [mean(0), mean(1), mean(2)];
}

/** Metres that the lens is behind whoever is looked past, and to their side. */
const BACK = [1.15, 1.4, 0.95, 1.7, 0.75];
const BESIDE = [0.36, 0.46, 0.58, 0.72, 0.9];
/** Degrees from the bottom of such a picture to its top, at the least and at the most. */
const LENS = [17, 38] as const;
/** One of two over the shoulder of the other: that is at one edge of the picture, and the face is free. */
function shoulder(
	{ side, size }: Frame,
	[near, one]: readonly Body[],
	[here, there]: readonly Spot[],
	free: Free,
	aspect: number,
): Seen | undefined {
	if (!near || !one || !here || !there || aspect < 1) return undefined;
	const line = Math.atan2(there[0] - here[0], there[1] - here[1]);
	const { over, under } = SIZES[size];
	const half = ((over + Math.min(under, 1.2)) / 2) * one.times;
	let best: { cost: number; seen: Seen } | undefined;
	for (const [k, back] of BACK.entries())
		for (const beside of BESIDE) {
			const lens = from(
				from(here, line, -back * near.times),
				side,
				beside * near.times,
			);
			const bad = worthOf(lens, { ...free, seen: [], faces: [there] });
			if (bad === undefined || gap(lens, here) < 0.55 * near.times) continue;
			const far = gap(lens, there);
			const face = Math.atan2(there[0] - lens[0], there[1] - lens[1]);
			const edge = turned(
				Math.atan2(here[0] - lens[0], here[1] - lens[1]) - face,
			);
			const up = near.face[1] + 0.05 - one.face[1];
			const long = Math.hypot(far, up);
			const lensOf = MathUtils.clamp(
				(2 * Math.atan(half / long)) / DEGREES,
				...LENS,
			);
			const across = Math.atan(aspect * Math.tan((lensOf * DEGREES) / 2));
			// (The face is away from the shoulder by a third of the picture.)
			const aim = face + Math.sign(edge) * 0.26 * across;
			const out = Math.abs(edge) - 0.26 * across;
			const wide = Math.asin(Math.min(1, (0.2 * near.times) / gap(lens, here)));
			const covers =
				Math.abs(edge) -
				wide -
				Math.asin(Math.min(1, (0.14 * one.times) / far));
			if (covers < 0.02 || out - wide > 0.92 * across) continue;
			const cost =
				bad +
				Math.abs(out / across - 0.98) +
				0.08 * k +
				0.2 * Math.max(0, 0.06 - covers);
			if (best && best.cost <= cost) continue;
			const y = one.face[1] - (under > 1 ? 0.45 : 0.2) * half;
			best = {
				cost,
				seen: {
					eye: [lens[0], near.face[1] + 0.05, lens[1]],
					to: [lens[0] + Math.sin(aim) * far, y, lens[1] + Math.cos(aim) * far],
					fov: lensOf,
				},
			};
		}
	return best && best.cost < 1 ? best.seen : undefined;
}
