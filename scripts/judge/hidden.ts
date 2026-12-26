/**
 * Who is behind somebody else just when one wants to see them: as they speak, or go somewhere. Only of the people: what
 * else of a stage is before a face is seen in the pictures alone.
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

function stoodIn(
	scene: Scene,
	{ eyes }: Pick<Acting, "eyes">,
	ground: (x: number, z: number) => number,
): Stood[] {
	return [...scene.people].flatMap(([who, now]) => {
		if (now.startle && isDown(now.startle.how)) return [];
		const tall = eyes[who]!;
		const head = headOf(now, tall);
		return [{ who, tall, ...head, ground: ground(...head.at) }];
	});
}
/** Who of them is hidden, and by whom. */
export function hiddenIn(
	{ eye, to }: Pick<Seen, "eye" | "to">,
	all: readonly Stood[],
): Map<string, string> {
	const from = new Vector3(...eye);
	const right = new Vector3(...to).sub(from).setY(0).normalize();
	right.set(-right.z, 0, right.x);
	return new Map(
		all.flatMap((it) => {
			const face = new Vector3(it.at[0], it.ground + it.eyes, it.at[1]);
			const by = all.find(
				(other) =>
					other !== it &&
					FACE.filter((aside) =>
						covers(from, face.clone().addScaledVector(right, aside), other),
					).length *
						2 >
						FACE.length,
			);
			return by ? [[it.who, by.who] as const] : [];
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
	{ stages }: Registered,
	{ eyes, groundAt }: Pick<Acting, "eyes" | "groundAt">,
	least = LONG,
): Hidden[] {
	const { like, values } = madeOf(work, table.stage);
	const ground = (x: number, z: number) => groundAt(like, x, z, values);
	const heights = { groundAt: ground, eyes: (who: string) => eyes[who]! };
	const view = createView();
	const plan = known(stages, table.stage, "stage");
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
