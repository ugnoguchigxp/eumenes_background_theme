/**
 * Where a picture is seen from that is none of the stage's own shots as it stands (../play/camera.ts), at a moment of it.
 *
 * What stands on a stage is not known here. So the lens is only where nothing is known to be: on a line from the eye of
 * one of the stage's shots to whoever is seen, as in ./near.ts; or, over a shoulder, among the marks and those eyes. And
 * it never looks back to where those who watch are, for nothing may be built there, unless the stage goes on all round.
 * Nothing hangs on the picture before.
 */
import { MathUtils } from "three";
import { eyesAt, headOf, type Scene, type StagePlan } from "../play";
import { own } from "../play/registered";
import type { Seen } from "./drawn";
import {
	type Frame,
	type Heights,
	largeness,
	near,
	portraitAngle,
	sidesOf,
	WIDE,
} from "./near";

type Stage = Pick<StagePlan, "shots" | "marks" | "opening" | "around">;
type Looked = Pick<Scene, "shot" | "of"> &
	Partial<Pick<Scene, "camera" | "people">>;
type Taken = Looked & { camera: NonNullable<Scene["camera"]> };
type Of = NonNullable<Scene["of"]>;
type Flat = readonly [x: number, z: number];
const mix = MathUtils.lerp;

/** Down to the knees of whoever walks; and no more than a face, through a longer lens. */
const WALKS: Frame = { below: 1.2, fov: 30 };
const FACE: Frame = { below: 0.34, fov: 22 };
/** Metres of the picture that are left free before whoever goes along in it. */
const LEAD = { follow: 0.9, face: 0.1 };
/** How much of the picture is filled; metres above the eyes and to either side of them: as in ./near.ts. */
const [FILLED, ABOVE, ASIDE] = [0.92, 0.3, 0.4];
/** Of a way that is gone along with, somebody may be before whoever walks for no more of it than this. */
const MOST = 0.25;
/** Metres from the lens at which somebody who stands by fills too much of the picture. */
const CLOSE = 1.4;
/** Beyond this, in degrees, nothing is seen as it is. */
const WIDEST = 70;
/** Seconds in which it comes nearer, how near that is: metres below the eyes; and by what part of the way to where a shot looks. */
const COMES = { long: 8, below: 0.7, part: 0.18 };

/** Nothing, if it is a shot as any other, or if there is no such place to take it from: then it is seen as it would be without. */
export function filmed(
	scene: Looked,
	stage: Stage,
	heights: Heights,
	aspect = WIDE,
): Seen | undefined {
	const { camera, of } = scene;
	if (!camera) return undefined;
	const taken = { ...scene, camera };
	if (!of?.heads.length)
		return camera.how === "push-in"
			? nearerTo(taken, stage, aspect)
			: undefined;
	if (camera.way && scene.people)
		return along(taken, of, camera.way, stage, heights, aspect);
	switch (camera.how) {
		case "over-shoulder":
			return (
				pastShoulder(taken, of, stage, heights, aspect) ??
				(camera.long && nearer(taken, of, stage, heights, aspect))
			);
		case "push-in":
			return nearer(taken, of, sidedBy(camera.side, stage), heights, aspect);
		case "face": {
			const from = sidedBy(camera.side, stage);
			const [best] = sidesOf(of, from, heights, aspect, FACE).sides;
			return best?.hidden ? undefined : best?.fitted;
		}
		case "follow":
			// (They stand: so does it.)
			return near(of, sidedBy(camera.side, stage), heights, aspect);
	}
}
/** The stage, or of its shots only the one that is asked for. */
const sidedBy = (side: string | undefined, stage: Stage): Stage => {
	const shot = side === undefined ? undefined : own(stage.shots, side);
	return shot
		? { ...stage, shots: { [side!]: shot } as Stage["shots"] }
		: stage;
};

const flat = ([x, , z]: Seen["eye"]): Flat => [x, z];
const gap = (a: Flat, b: Flat) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const between = (a: Seen, b: Seen, t: number): Seen => {
	const all = (p: Seen["eye"], q: Seen["eye"]) =>
		[mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)] as const;
	return {
		eye: all(a.eye, b.eye),
		to: all(a.to, b.to),
		fov: mix(a.fov, b.fov, t),
	};
};
const come = (since: number) => MathUtils.smoothstep(since, 0, COMES.long);

/** One of the stage's shots, and slowly nearer to what it looks at. */
function nearerTo({ shot, camera }: Taken, stage: Stage, aspect: number) {
	const seen = own(stage.shots, shot);
	const angle =
		seen && (aspect < WIDE ? portraitAngle(seen.fov, aspect) : seen.fov);
	if (!seen || angle === undefined) return undefined;
	const { eye, to } = seen;
	const end = between(
		{ eye, to, fov: angle },
		{ eye: to, to, fov: angle },
		COMES.part,
	);
	return between({ eye, to, fov: angle }, end, come(camera.since));
}
/** Somebody as they are seen from near else, and slowly nearer to their face. */
function nearer(
	{ camera }: Taken,
	of: Of,
	stage: Stage,
	heights: Heights,
	aspect: number,
) {
	const first = near(of, stage, heights, aspect);
	if (!first) return undefined;
	const from = { shots: { first }, marks: stage.marks };
	const { sides } = sidesOf(of, from, heights, aspect, {
		below: COMES.below,
		fov: first.fov,
	});
	const last = sides[0]?.fitted;
	return last ? between(first, last, come(camera.since)) : first;
}

/** With whoever walks, all the way at the same distance: only where they are changes, and never the shot from whose eye they are seen. */
function along(
	{ camera, people }: Taken,
	of: Of,
	way: readonly Flat[],
	stage: Stage,
	heights: Heights,
	aspect: number,
): Seen | undefined {
	const whos = [...new Set(of.heads.map(({ who }) => who))];
	// (As they sit down there, it goes down with them.)
	const now = whos.flatMap((who) => {
		const now = people!.get(who);
		return now ? [headOf(now, heights.eyes(who))] : [];
	});
	if (now.length !== whos.length) return undefined;
	const at = now.map((it) => it.at);
	const [first, last] = [way[0]!, way.at(-1)!];
	const long = gap(first, last) || 1;
	const goes: Flat = [(last[0] - first[0]) / long, (last[1] - first[1]) / long];
	const middle = (i: 0 | 1) =>
		at.reduce((sum, it) => sum + it[i], 0) / at.length;
	const here: Flat = [middle(0), middle(1)];
	const eyes = now.map((it) => it.eyes);
	const times = largeness(Math.max(...whos.map((who) => heights.eyes(who))));
	const face = camera.how === "face";
	const { below, fov } = face ? FACE : WALKS;
	const lead = (face ? LEAD.face : LEAD.follow) * times;
	const { ground, uneven } = level(way, here, heights.groundAt);
	const top = ground + uneven + Math.max(...eyes) + ABOVE * times;
	const foot = ground - uneven + Math.min(...eyes) - below * times;
	const aside =
		Math.max(...at.map((it) => gap(it, here))) + ASIDE * times + lead / 2;
	const need = Math.max((top - foot) / 2, aside / aspect) / FILLED;
	const far = need / Math.tan((fov * Math.PI) / 360);
	const eye = eyeFor(camera.side, of, way, goes, far, stage, heights);
	if (!eye) return undefined;
	const to = [
		here[0] + (goes[0] * lead) / 2,
		(top + foot) / 2,
		here[1] + (goes[1] * lead) / 2,
	] as const;
	const off = to.map((it, i) => eye[i]! - it);
	const most = Math.hypot(...off);
	// (No further off than the shot itself, for something might be between: it takes in more instead.)
	const distance = Math.min(far, most);
	const angle = (Math.atan(need / distance) * 360) / Math.PI;
	const [x, y, z] = to.map((it, i) => it + (off[i]! * distance) / most);
	return { eye: [x!, y!, z!], to, fov: Math.min(WIDEST, angle) };
}
/** Of the places along a way, how many are seen past somebody who is before them, or fills the picture: from none, 0, to all, 1. */
function barred(eye: Flat, way: readonly Flat[], far: number, by: Of["heads"]) {
	const bad = way.filter((at) => {
		const off = gap(at, eye) || 1;
		const part = Math.min(far, off) / off;
		const lens: Flat = [mix(at[0], eye[0], part), mix(at[1], eye[1], part)];
		return by.some((it) => {
			const near = gap(it.at, lens);
			const aside = turned(towards(lens, it.at) - towards(lens, at));
			return (
				near < FREE ||
				(near < CLOSE && Math.abs(aside) < Math.PI / 4) ||
				before(lens, at, it.at)
			);
		});
	});
	return bad.length / way.length;
}
/** The eye of the shot that whoever walks is best seen from: rather as they come than as they go, with nobody before them, and not so near that they pass it. Nothing, if somebody is before them for long from everywhere. */
function eyeFor(
	side: string | undefined,
	of: Of,
	way: readonly Flat[],
	goes: Flat,
	far: number,
	stage: Stage,
	heights: Heights,
): Seen["eye"] | undefined {
	const asked = side === undefined ? undefined : own(stage.shots, side);
	if (asked) return asked.eye;
	const half = way[Math.floor(way.length / 2)]!;
	const worth = (eye: Flat, bars: number) => {
		const off = gap(half, eye) || 1;
		const before =
			((eye[0] - half[0]) * goes[0] + (eye[1] - half[1]) * goes[1]) / off;
		const least = Math.min(...way.map((it) => gap(it, eye)));
		return Math.min(before, 0.8) - Math.max(0, far - least) - 4 * bars;
	};
	const { sides } = sidesOf(of, stage, heights);
	const [best] = sides
		.map(({ shot: { eye } }) => {
			const bars = barred(flat(eye), way, far, of.by ?? []);
			return { eye, bars, worth: worth(flat(eye), bars) };
		})
		.toSorted((a, b) => b.worth - a.worth);
	if (!best) return own(stage.shots, stage.opening)!.eye;
	return best.bars > MOST ? undefined : best.eye;
}
/** How high the ground is there, evened out along the way: it does not go up a stair step by step. `uneven`: how far that is off anywhere on it. */
function level(way: readonly Flat[], at: Flat, groundAt: Heights["groundAt"]) {
	const high = way.map(([x, z]) => groundAt(x, z));
	const even = high.map((it, i) => {
		const [a, b] = [high[i - 1] ?? it, high[i + 1] ?? it];
		return (a + 2 * it + b) / 4;
	});
	let best = { off: Infinity, high: 0 };
	for (const [i, from] of way.entries()) {
		const to = way[i + 1] ?? from;
		const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
		const part = Math.min(
			1,
			Math.max(
				0,
				((at[0] - from[0]) * dx + (at[1] - from[1]) * dz) /
					(dx * dx + dz * dz || 1),
			),
		);
		const off = gap(at, [from[0] + dx * part, from[1] + dz * part]);
		if (off < best.off - 1e-9)
			best = { off, high: mix(even[i]!, even[i + 1] ?? even[i]!, part) };
	}
	// (They have gone elsewhere since.)
	if (best.off > 1.2) return { ground: groundAt(...at), uneven: 0 };
	const uneven = Math.max(...high.map((it, i) => Math.abs(it - even[i]!)));
	return { ground: best.high, uneven };
}

/** Metres that a head takes to either side, and that of whoever is looked past, with their shoulder. */
const [HEAD, SHOULDER] = [0.17, 0.2];
/** Metres that the lens is behind whoever is looked past, and to their side. */
const BACK = [0.55, 0.75, 0.95, 1.2];
const BESIDE = [0.3, 0.45, 0.6, 0.8, 1.05, 1.3];
/** Metres of whoever is seen from the middle of the picture to its edge, and how wide and narrow the lens gets for it, from the middle too. */
const HALF = 0.6;
const LENS = [10, 18].map((it) => (it * Math.PI) / 180) as [number, number];
/** An edge of the picture is never turned further than this from where the stage's own shot of all of it looks, but where it goes on all round. */
const TURNED = (82 * Math.PI) / 180;
/** Metres round the lens in which nobody is and nothing stands. */
const FREE = 0.5;
/** An angle as it is counted from none to half a turn, either way. */
const turned = (it: number) =>
	it - 2 * Math.PI * Math.round(it / (2 * Math.PI));
const towards = (a: Flat, b: Flat) => Math.atan2(b[0] - a[0], b[1] - a[1]);
/** Whether a place is among all of these: there is no side on which none is. */
function among(at: Flat, all: readonly Flat[]) {
	const turns = all.map((it) => towards(at, it)).toSorted((a, b) => a - b);
	return turns.every(
		(it, i) => (turns[i + 1] ?? turns[0]! + 2 * Math.PI) - it < Math.PI,
	);
}

/** One of two who talk, over the shoulder of the other: that is at one edge of the picture, and the face is free. */
function pastShoulder(
	{ camera }: Taken,
	{ heads, by = [] }: Of,
	stage: Stage,
	{ groundAt, eyes }: Heights,
	aspect: number,
): Seen | undefined {
	const [one] = heads;
	const { past, side, lying = [] } = camera;
	const opening = own(stage.shots, stage.opening)!;
	// (There is no room for two in an upright picture; and to a giant nobody is a shoulder high.)
	if (!one || !past || aspect < 1) return undefined;
	if ([one, past].some(({ who }) => largeness(eyes(who)) > 1)) return undefined;
	const high = ({ who, at, sits }: typeof one) =>
		groundAt(...at) + eyesAt(eyes(who), sits);
	const axis = towards(flat(opening.eye), flat(opening.to));
	const { above: _, ...shots } = stage.shots;
	const known = [
		...Object.values(shots).map(({ eye }) => flat(eye)),
		...Object.values(stage.marks).flatMap(({ at, spot }) => [at, spot]),
	];
	const busy = [
		...by.filter(({ who }) => who !== past.who).map(({ at }) => at),
		...lying,
	];
	const from = side === undefined ? undefined : own(stage.shots, side);
	const line = towards(past.at, one.at);
	const [ux, uz] = [Math.sin(line), Math.cos(line)];
	let best: { cost: number; seen: Seen } | undefined;
	for (const back of BACK)
		for (const wide of BESIDE)
			for (const beside of [wide, -wide]) {
				const at: Flat = [
					past.at[0] - ux * back + uz * beside,
					past.at[1] - uz * back - ux * beside,
				];
				if (!among(at, known)) continue;
				if (busy.some((it) => gap(it, at) < FREE)) continue;
				const [far, close] = [gap(at, one.at), gap(at, past.at)];
				const half = Math.min(
					LENS[1],
					Math.max(LENS[0], Math.atan(HALF / far)),
				);
				const across = Math.atan(aspect * Math.tan(half));
				const face = towards(at, one.at);
				const apart = turned(towards(at, past.at) - face);
				const [wideOf, shoulder] = [
					Math.asin(Math.min(1, HEAD / far)),
					Math.asin(Math.min(1, SHOULDER / close)),
				];
				if (Math.abs(apart) < wideOf + shoulder + 0.03) continue;
				// (The face is a little to the side, away from the shoulder.)
				const aim = face + Math.sign(apart) * 0.3 * across;
				const out = Math.abs(apart) - 0.3 * across;
				if (out < 0.5 * across || out - shoulder > 0.92 * across) continue;
				const turn = stage.around ? 0 : Math.abs(turned(aim - axis));
				if (turn + across > TURNED) continue;
				if (by.some((it) => it.who !== past.who && before(at, one.at, it.at)))
					continue;
				const cost =
					Math.abs(out / across - 0.85) +
					0.4 * Math.abs(back - 0.75) +
					0.15 * turn +
					(from ? 0.1 * gap(at, flat(from.eye)) : 0);
				if (best && best.cost <= cost) continue;
				const y = high(one) - 0.25 * far * Math.tan(half);
				best = {
					cost,
					seen: {
						eye: [at[0], high(past) + 0.06, at[1]],
						to: [at[0] + Math.sin(aim) * far, y, at[1] + Math.cos(aim) * far],
						fov: (half * 360) / Math.PI,
					},
				};
			}
	return best?.seen;
}
/** Whether somebody is before another, as they are seen from there. */
function before(eye: Flat, seen: Flat, it: Flat) {
	const [dx, dz] = [seen[0] - eye[0], seen[1] - eye[1]];
	const long = Math.hypot(dx, dz);
	const [ox, oz] = [it[0] - eye[0], it[1] - eye[1]];
	const on = (ox * dx + oz * dz) / long;
	return on > 0 && on < long && Math.abs(ox * dz - oz * dx) / long < 0.35;
}
