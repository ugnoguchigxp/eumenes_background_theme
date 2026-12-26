/**
 * Who is behind somebody else, or behind what stands on the ground there, just when one wants to see them: as they speak,
 * or go somewhere. What belongs to the stage itself, a tree or a post, is seen in the pictures alone.
 */
import { Vector3 } from "three";
import {
	headOf,
	isDown,
	madeOf,
	type Judgement,
	type Registered,
	type Scene,
	sceneAt,
	type Spot,
	type Timetable,
} from "../../src/play";
import { known } from "../../src/play/registered";
import type { Seen } from "../../src/player/drawn";
import { largeness } from "../../src/player/near";
import { createView } from "../../src/player/view";
import type { Acting } from "./rules";

/** Seconds between two looks, and for how long together somebody is hidden before it is worth a word: a second is nothing. */
const [STEP, LONG] = [0.2, 1.2];
/** Metres of a walk that one wants to see. */
const FAR = 1.5;
/** Metres to either side of the middle of a face, all of which are looked for; most of them hidden, it is. */
const FACE = [-0.06, 0, 0.06];
/** What a head and the shoulders with the arms take to either side, of the metres that the eyes are over the ground as one stands. */
const [HEAD, SHOULDERS] = [0.075, 0.155];
/** Metres from the eyes to the top of the head, and down to where the shoulders begin. */
const [TOP, CHIN] = [0.18, -0.2];

/** `eyes`: metres over the `ground` that they are now; `tall`: that they are as they stand. */
type Stood = {
	who: string;
	at: Spot;
	eyes: number;
	tall: number;
	ground: number;
};
/** So much of the room that a thing takes up is taken for full: at its edges there is little of it. */
const FULL = 0.85;
/** What stands there, and all the room that it takes up. */
export type Solid = {
	what: string;
	at: Spot;
	yaw: number;
	foot: number;
	size: readonly [number, number, number];
};

/** Whether somebody stands between the eye of the camera and a face. */
export function covers(eye: Vector3, face: Vector3, by: Stood): boolean {
	const line = face.clone().sub(eye);
	const flat = Math.hypot(line.x, line.z);
	const off = [by.at[0] - eye.x, by.at[1] - eye.z] as const;
	const deep = (off[0] * line.x + off[1] * line.z) / flat;
	if (deep <= 0.1 || deep > flat - 0.2) return false;
	const aside = Math.abs(off[0] * line.z - off[1] * line.x) / flat;
	const high = eye.y + (line.y * deep) / flat - by.ground;
	const over = (high - by.eyes) / largeness(by.tall);
	return over <= TOP && aside < (over > CHIN ? HEAD : SHOULDERS) * by.tall;
}

/** What is larger than so many metres is nowhere near as full as its room: a plane is wings, and one sees past them. */
const HUGE = 4;
/** Whether a thing stands between them; not if either is where it takes up its room, with an arm of it over them. */
export function blocks(eye: Vector3, face: Vector3, it: Solid): boolean {
	const own = (from: Vector3) =>
		from
			.clone()
			.sub(new Vector3(it.at[0], it.foot + (it.size[1] * FULL) / 2, it.at[1]))
			.applyAxisAngle(new Vector3(0, 1, 0), -it.yaw);
	const [a, b] = [own(eye), own(face)];
	let [from, to] = [0, 1];
	for (const [i, axis] of (["x", "y", "z"] as const).entries()) {
		const [p, way, half] = [
			a[axis],
			b[axis] - a[axis],
			(it.size[i]! * FULL) / 2,
		];
		if (Math.abs(way) < 1e-9) {
			if (Math.abs(p) > half) return false;
			continue;
		}
		const ends = [(-half - p) / way, (half - p) / way];
		from = Math.max(from, Math.min(...ends));
		to = Math.min(to, Math.max(...ends));
	}
	return 0 < from && from < to && to < 1;
}
function solidsIn(
	scene: Scene,
	{ props }: Judgement["work"],
	registered: Registered,
	ground: (x: number, z: number) => number,
): Solid[] {
	return [...scene.things].flatMap(([what, now]) => {
		const own = props.find(({ id }) => id === what);
		if (!own || !now.at) return [];
		const { at, yaw, high = 0 } = now;
		const { room, carries, lives } = registered.props[own.prop] ?? {};
		// (Of what is alive only the trunk is full: whoever stands behind a horse is seen over its back.)
		const alive = lives?.(own.values ?? {});
		if (alive) {
			const { high: back, long, wide } = alive;
			const half = (long[0] - long[1]) / 2;
			return [
				{
					what,
					at: [at[0] + Math.sin(yaw) * half, at[1] + Math.cos(yaw) * half],
					yaw,
					foot: ground(...at) + high,
					size: [wide, back, long[0] + long[1]],
				},
			];
		}
		const size = room?.(own.values ?? {})?.size;
		// (Whoever goes along in something is seen in it.)
		if (!size || carries || Math.max(...size) > HUGE) return [];
		return [{ what, at, yaw, foot: ground(...at) + high, size }];
	});
}

function stoodIn(
	scene: Scene,
	{ eyes }: Pick<Acting, "eyes">,
	ground: (x: number, z: number) => number,
): Stood[] {
	return [...scene.people].flatMap(([who, now]) => {
		if (now.gone || (now.startle && isDown(now.startle.how))) return [];
		const tall = eyes[who]!;
		const head = headOf(now, tall);
		return [{ who, tall, ...head, ground: ground(...head.at) }];
	});
}
/** Who of them is hidden, and by whom or what. */
export function hiddenIn(
	{ eye, to }: Pick<Seen, "eye" | "to">,
	all: readonly Stood[],
	things: readonly Solid[] = [],
): Map<string, string> {
	const from = new Vector3(...eye);
	const right = new Vector3(...to).sub(from).setY(0).normalize();
	right.set(-right.z, 0, right.x);
	return new Map(
		all.flatMap((it) => {
			const face = new Vector3(it.at[0], it.ground + it.eyes, it.at[1]);
			const most = (before: (part: Vector3) => boolean) =>
				FACE.filter((aside) =>
					before(face.clone().addScaledVector(right, aside)),
				).length *
					2 >
				FACE.length;
			const by =
				all.find((one) => one !== it && most((to) => covers(from, to, one)))
					?.who ??
				things.find((one) => most((to) => blocks(from, to, one)))?.what;
			return by === undefined ? [] : [[it.who, by] as const];
		}),
	);
}

export type Hidden = {
	who: string;
	by: string;
	/** Seconds from the beginning of the scene. */
	from: number;
	to: number;
	does: "says" | "walks";
	/** What is said about then. */
	words?: string;
};
/** Everybody who is so for long, in one scene. */
export function hiddenFrom(
	table: Timetable,
	work: Judgement["work"],
	registered: Registered,
	{ eyes, groundAt }: Pick<Acting, "eyes" | "groundAt">,
	least = LONG,
): Hidden[] {
	const { like, values } = madeOf(work, table.stage);
	const ground = (x: number, z: number) => groundAt(like, x, z, values);
	const heights = { groundAt: ground, eyes: (who: string) => eyes[who]! };
	const view = createView();
	const plan = known(registered.stages, table.stage, "stage");
	const wanted = (who: string, t: number): Hidden["does"] | undefined => {
		const within = ({ from, to }: { from: number; to: number }) =>
			from <= t && t < to;
		if (table.words.some((it) => it.who === who && within(it))) return "says";
		const walks = table.people.get(who)!.moves.some((it) => {
			if (it.act !== "walk" || !within(it)) return false;
			const [a, b] = [it.steps[0]!.at, it.steps.at(-1)!.at];
			return Math.hypot(b[0] - a[0], b[1] - a[1]) > FAR;
		});
		return walks ? "walks" : undefined;
	};
	const found: Hidden[] = [];
	const now = new Map<string, Hidden>();
	for (let t = table.from + STEP / 2; t < table.to; t += STEP) {
		const doing = [...table.people.keys()].flatMap((who) => {
			const does = wanted(who, t);
			return does ? [[who, does] as const] : [];
		});
		if (!doing.length) {
			now.clear();
			continue;
		}
		const scene = sceneAt(table, t);
		const hidden = hiddenIn(
			view.seen(scene, plan, heights),
			stoodIn(scene, { eyes }, ground),
			solidsIn(scene, work, registered, ground),
		);
		const wants = new Map(doing);
		for (const who of table.people.keys()) {
			const [by, does] = [hidden.get(who), wants.get(who)];
			if (!by || !does) {
				now.delete(who);
				continue;
			}
			const at = t - table.from;
			const it = now.get(who);
			if (it) it.to = at + STEP / 2;
			else {
				const words = table.words.findLast(({ from }) => from <= t)?.text;
				const begun = { who, by, from: at - STEP / 2, to: at + STEP / 2, does };
				now.set(who, { ...begun, ...(words && { words }) });
				found.push(now.get(who)!);
			}
		}
	}
	return found.filter(({ from, to }) => to - from >= least - 0.01);
}

/** What is lower than so many metres, or higher over the ground, one can go over or under. */
const [LOW, OVER] = [0.35, 1.2];
/** Somebody who goes right through what stands there: `at` seconds after the scene began. */
export type Crossed = { who: string; by: string; at: number };
/** Whoever walks through a thing. (Ways go round what belongs to the stage and round people; what a work has set down is not asked for.) */
export function crossedIn(
	table: Timetable,
	work: Judgement["work"],
	registered: Registered,
	{ groundAt }: Pick<Acting, "groundAt">,
): Crossed[] {
	const { like, values } = madeOf(work, table.stage);
	const ground = (x: number, z: number) => groundAt(like, x, z, values);
	const found = new Map<string, Crossed>();
	for (const [who, { moves }] of table.people)
		for (const move of moves) {
			if (move.act !== "walk") continue;
			for (let t = move.from; t < move.to; t += STEP / 2) {
				const scene = sceneAt(table, t);
				const { at } = scene.people.get(who)!;
				for (const it of solidsIn(scene, work, registered, ground)) {
					const off = it.foot - ground(...it.at);
					if (off > OVER || off + it.size[1] < LOW) continue;
					const [x, z] = [at[0] - it.at[0], at[1] - it.at[1]];
					const [cos, sin] = [Math.cos(it.yaw), Math.sin(it.yaw)];
					const [aside, ahead] = [x * cos - z * sin, x * sin + z * cos];
					if (Math.abs(aside) > (it.size[0] * FULL) / 2) continue;
					if (Math.abs(ahead) > (it.size[2] * FULL) / 2) continue;
					const key = `${who} ${it.what}`;
					if (!found.has(key))
						found.set(key, { who, by: it.what, at: t - table.from });
				}
			}
		}
	return [...found.values()];
}
