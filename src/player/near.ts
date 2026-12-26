/**
 * Where something is seen from near: from where one of the stage's own shots looks at it, and as far along that line
 * as makes it fill the picture. So nothing is between that was not before the shot, and all is seen from the side
 * that the stage was made to be seen from.
 */
import { Vector3 } from "three";
import { eyesAt, type StagePlan, type Subject } from "../play";
import type { Spot, Within } from "../play/registered";
import { apart } from "../play/ways";
import type { Seen } from "./drawn";

/** What has to be known of whoever is to be seen, and of the ground that they stand on. */
export type Heights = {
	groundAt(x: number, z: number): number;
	/** Metres from the ground to somebody's eyes. */
	eyes(who: string): number;
};
/** The shots are laid out for pictures as wide as this for their height. */
export const WIDE = 16 / 9;
/** Beyond this angle, keep the wide stage in the middle of the vertical picture. */
const MAX_PORTRAIT_FOV = 80;
const halfAngle = (fov: number) => Math.tan((fov * Math.PI) / 360);
export function portraitAngle(fov: number, aspect: number) {
	const angle = (Math.atan((halfAngle(fov) * WIDE) / aspect) * 360) / Math.PI;
	return angle <= MAX_PORTRAIT_FOV ? angle : undefined;
}
/** Degrees from the bottom of such a picture to its top. */
const FOV = 30;
/** How much of the picture is filled, from its middle to its edge. */
const FILLED = 0.92;
/** Metres that a head takes above the eyes with its hair or a hat, below them down to the hips, and to either side. */
const ABOVE = 0.3;
const BELOW = 1;
const ASIDE = 0.4;
/** How many times as large as others a giant is, by the height of their eyes: nobody else's are as high as that. */
export const largeness = (eyes: number) => (eyes > 2.4 ? eyes / 1.6 : 1);
/** How often it is brought anew for them: each time they are seen from a little elsewhere. */
const ROUNDS = 6;
/** Metres from the tips of a horse's ears down to its mouth. */
const MUZZLE = 0.8;
/** Metres below the eyes that are enough, where the head of somebody behind them is to have room. */
const CHEST = 0.5;
/** As near as one comes to anybody. */
const NEAREST = 1.6;
/** Metres from the middle of somebody within which they hide what is behind them. */
const BROAD = 0.3;
/** At so much of the way from one place to the next it is looked whether they are hidden. */
const ALONG = [0, 0.25, 0.5, 0.75];
/** How many times as wide a picture may get for the head of somebody who only stands by. */
const WIDER = 1.5;

/** How much of somebody a picture has, and through what lens: metres below the eyes, and degrees from its bottom to its top. */
export type Frame = { below: number; fov: number };
const USUAL: Frame = { below: BELOW, fov: FOV };
export type Sides = {
	shots: Readonly<Record<string, Seen>>;
	marks: StagePlan["marks"];
	/** What stands about and is not seen through. */
	bodies?: Within["stands"];
};
/** Whether such a body is right at a lens, or between it and what it looks at. */
export const inWay = (
	{ from, to, wide }: Within["stands"][number],
	eye: Spot,
	at: Spot,
) =>
	apart([eye, eye], [from, to]) < wide / 2 + Math.min(0.35, wide) ||
	apart([eye, at], [from, to]) < wide / 2;
/** A shot of the stage that has all of it, and the same brought near; `hidden`: somebody who stands by is before a face. */
type Side = { shot: Seen; fitted: Seen; far: number; hidden: boolean };

/** From where the stage's shots have all of it, the best of them first. */
export function sidesOf(
	{ heads, low, by = [] }: Subject,
	{ shots, marks, bodies = [] }: Sides,
	{ groundAt, eyes }: Heights,
	aspect = WIDE,
	{ below, fov: lens } = USUAL,
) {
	const downTo = (below: number) => [
		...heads.flatMap(({ who, at: [x, z], sits }) => {
			const high = groundAt(x, z) + eyesAt(eyes(who), sits);
			const times = largeness(eyes(who));
			return [high + ABOVE * times, high - below * times].map(
				(y) => new Vector3(x, y, z),
			);
		}),
		...low.map(({ at: [x, z], high }) => {
			return new Vector3(x, groundAt(x, z) + high, z);
		}),
	];
	const points = downTo(below);
	const middle = new Vector3();
	for (const it of points) middle.addScaledVector(it, 1 / points.length);
	/** Which way they are turned at the marks where they are: they are seen from before rather than from the side. */
	const turned = heads.flatMap(({ at: [x, z], yaw }) =>
		yaw !== undefined
			? [new Vector3(Math.sin(yaw), 0, Math.cos(yaw))]
			: Object.values(marks)
					.filter(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 0.05)
					.map(({ spot }) =>
						new Vector3(spot[0] - x, 0, spot[1] - z).normalize(),
					),
	);
	/**
	 * Which way they go, if they walk: whoever comes nearer is seen from before, and not from behind as they go away.
	 * (Not if there is somebody else: whoever they come to would be seen from behind.)
	 */
	const everybody = new Set([...heads, ...by].map(({ who }) => who));
	const way = new Vector3();
	if (everybody.size === 1 && heads.length > 1) {
		const [[ax, az], [bx, bz]] = [heads[0]!.at, heads.at(-1)!.at];
		way.set(bx - ax, 0, bz - az).normalize();
	}
	/** From 1, right from before, to -1; 1 if nothing is known of them. */
	const facing = (all: readonly Vector3[], flat: Vector3) =>
		all.length
			? all.reduce((sum, it) => sum + it.dot(flat), 0) / all.length
			: 1;
	const { above: _, ...rest } = shots;
	const from = Object.values(rest);
	const all: Omit<Side, "hidden">[] = [];
	const others = [
		...by.map(({ who, at: [x, z], sits }) => {
			const ground = groundAt(x, z);
			return {
				x,
				z,
				ground,
				top: ground + eyesAt(eyes(who), sits) + ABOVE * largeness(eyes(who)),
			};
		}),
		...bodies.flatMap(({ to: [x, z], head }) => {
			// (Under its head there is nothing: it stands out before its feet.)
			const top = groundAt(x, z) + (head ?? 0);
			return head === undefined ? [] : [{ x, z, ground: top - MUZZLE, top }];
		}),
	];
	for (const shot of from) {
		// (Unless it is asked for by its name: then there is no other.)
		if ("alone" in shot && from.length > 1) continue;
		const { fore, right, up } = axes(new Vector3(...shot.eye), shot.to);
		const half = Math.tan((shot.fov * Math.PI) / 360);
		const inside = points.every((it) => {
			const from = it.clone().sub(new Vector3(...shot.eye));
			const deep = from.dot(fore) * half;
			return (
				Math.abs(from.dot(up)) <= deep &&
				Math.abs(from.dot(right)) + ASIDE <= deep * WIDE
			);
		});
		if (!inside) continue;
		const fitted = brought(shot, points, middle, aspect, lens);
		if (!fitted) continue;
		const off = new Vector3(...shot.eye).sub(middle);
		const flat = off.clone().setY(0).normalize();
		// (Whoever goes from the one side to the other is seen from where the marks are turned to.)
		const goes = way.dot(flat);
		const faced = Math.abs(goes) > 0.5 ? goes : facing(turned, flat);
		const far = off.length() / Math.max(0.3, faced);
		all.push({ shot, fitted, far });
	}
	/** Where they are to be seen: of those who walk, all along their way. */
	const seen = heads.flatMap(({ who, at }, i) => {
		const next = heads.slice(i + 1).find((it) => it.who === who)?.at ?? at;
		return ALONG.map((t) => at.map((from, k) => from + (next[k]! - from) * t));
	});
	/** Whether somebody who stands by is before the face of one of those to be seen. */
	const hidden = ({ fitted }: (typeof all)[number]) => {
		const [ex, , ez] = fitted.eye;
		return seen.some(([x, z]) => {
			if (bodies.some((it) => inWay(it, [ex, ez], [x!, z!]))) return true;
			const [dx, dz] = [x! - ex, z! - ez];
			const long = Math.hypot(dx, dz);
			return others.some((it) => {
				const [ox, oz] = [it.x - ex, it.z - ez];
				const along = (ox * dx + oz * dz) / long;
				const aside = Math.abs(ox * dz - oz * dx) / long;
				return along > 0 && along < long - BROAD && aside < BROAD;
			});
		});
	};
	const sides: Side[] = all
		.map((it) => ({ ...it, hidden: hidden(it) }))
		.toSorted((a, b) => Number(a.hidden) - Number(b.hidden) || a.far - b.far);
	return { sides, others, middle, downTo };
}

/** Nothing, if no shot of the stage has all of it. */
export function near(
	subject: Subject,
	stage: Sides,
	heights: Heights,
	aspect = WIDE,
): Seen | undefined {
	const {
		sides: all,
		others,
		middle,
		downTo,
	} = sidesOf(subject, stage, heights, aspect);
	const best = all[0]?.fitted;
	if (!best) return undefined;
	const wide = ({ eye, to, fov }: Seen) =>
		Math.tan((fov * Math.PI) / 360) *
		new Vector3(...eye).distanceTo(new Vector3(...to));
	const most = WIDER * wide(best);
	// Nobody who stands by is seen without a head: their head is taken in, or it is looked at from elsewhere.
	for (const { shot, fitted } of all) {
		const taken = new Set<(typeof others)[number]>();
		let found: Seen | undefined = fitted;
		for (let i = 0; i < ROUNDS && found && wide(found) <= most; i++) {
			const camera = found;
			const headless = others.filter((it) => beheaded(camera, it, aspect));
			if (!headless.length) return found;
			for (const it of headless) taken.add(it);
			// (Where their heads are seen beside whoever is nearer: far behind, they take no more room than that.)
			const eye = new Vector3(...found.eye);
			const { fore } = axes(eye, found.to);
			const off = middle.clone().sub(eye).dot(fore);
			const tops = [...taken].map(({ x, top, z }) => {
				const way = new Vector3(x, top, z).sub(eye);
				return eye.clone().addScaledVector(way, off / way.dot(fore));
			});
			found = brought(shot, [...downTo(CHEST), ...tops], middle, aspect);
		}
	}
	return best;
}

/** Whether the upper edge of a picture goes through somebody. */
function beheaded(
	{ eye, to, fov }: Seen,
	{ x, z, ground, top }: Record<"x" | "z" | "ground" | "top", number>,
	aspect: number,
) {
	const from = new Vector3(...eye);
	const { fore, right, up } = axes(from, to);
	const half = Math.tan((fov * Math.PI) / 360);
	const on = (y: number) => {
		const way = new Vector3(x, y, z).sub(from);
		const deep = way.dot(fore) * half;
		return { deep, x: way.dot(right) / deep, y: way.dot(up) / deep };
	};
	const [head, feet] = [on(top), on(ground)];
	const beside = Math.abs(head.x) > aspect + ASIDE / 2 / head.deep;
	return head.deep > 0 && !beside && head.y > 1 && feet.y < 1;
}

function axes(eye: Vector3, to: Seen["to"]) {
	const fore = new Vector3(...to).sub(eye).normalize();
	const right = new Vector3().crossVectors(fore, UP).normalize();
	return { fore, right, up: new Vector3().crossVectors(right, fore) };
}
const UP = new Vector3(0, 1, 0);

/** The shot, turned to the middle of what is to be seen and brought so near that all of that just fills the picture. */
function brought(
	{ eye: from, fov }: Seen,
	points: readonly Vector3[],
	middle: Vector3,
	aspect: number,
	lens = FOV,
): Seen | undefined {
	const eye = new Vector3(...from);
	const { fore, right, up } = axes(eye, middle.toArray());
	const own = points.map((it) => {
		const way = it.clone().sub(middle);
		return { x: way.dot(right), y: way.dot(up), z: way.dot(fore) };
	});
	const half = (all: number[]) => (Math.min(...all) + Math.max(...all)) / 2;
	const [x, y] = [half(own.map((it) => it.x)), half(own.map((it) => it.y))];
	const to = middle.clone().addScaledVector(right, x).addScaledVector(up, y);
	const most = eye.distanceTo(to);
	/** Metres from the middle at which all of it is in a picture of so many degrees. */
	const off = (angle: number) => {
		const filled = Math.tan((angle * Math.PI) / 360) * FILLED;
		const each = own.map((it) => {
			const wide = (Math.abs(it.x - x) + ASIDE) / aspect;
			return Math.max(wide, Math.abs(it.y - y)) / filled - it.z;
		});
		return Math.max(NEAREST, ...each);
	};
	// (No further off than the shot itself, for something might be between: it takes in more instead.)
	let angle = lens;
	const limit =
		aspect === WIDE ? fov : (portraitAngle(fov, aspect) ?? MAX_PORTRAIT_FOV);
	while (angle < limit && off(angle) > most) angle++;
	if (aspect !== WIDE) angle = Math.min(angle, limit);
	const distance = off(angle);
	if (aspect !== WIDE && distance > most) return undefined;
	const back = eye.sub(to).setLength(Math.min(most, distance));
	const where = to.clone().add(back);
	if (aspect !== WIDE) {
		const { fore, right, up } = axes(where, to.toArray());
		const half = halfAngle(angle);
		for (const it of points) {
			const way = it.clone().sub(where);
			const deep = way.dot(fore) * half;
			if (
				Math.abs(way.dot(right)) + ASIDE > deep * aspect ||
				Math.abs(way.dot(up)) > deep
			)
				return undefined;
		}
	}
	return { eye: where.toArray(), to: to.toArray(), fov: angle };
}
