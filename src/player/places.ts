/** Where everything of a scene is on the stage, in metres and with its height: people know it by this, and things are put by it. */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import {
	headOf,
	type Lying,
	type PersonNow,
	type Scene,
	type StagePlan,
} from "../play";
import { placeOf } from "../play/registered";
import type { Around, PersonDrawn, PropDrawn, StageDrawn } from "./drawn";
import { headDown, tipped, toppledBy } from "./fallen";
import { largeness } from "./near";

/** What floats goes up and down by so many metres, and leans by so many radians, in so many seconds. */
const BOB = { up: 0.012, lean: 0.045, long: 3.1 };
const ONE = new Vector3(1, 1, 1);
/** Of the height of their eyes as they stand: how much lower they are when their legs have given way. */
const SITS = 0.5;
/** Seconds in which they fall. */
const FALLS = 0.75;

export type Places = {
	around: Around;
	/**
	 * Where the middle of each thing is that there is to see; of what is in somebody's hands, about where, until they
	 * have been asked.
	 */
	where: ReadonlyMap<string, Matrix4>;
};

/** Of the height of somebody's eyes: how high up is what they have on; and metres from the ground to their eyes as they lie on it. */
const WORN = 0.9;
const LIES = 0.17;

/** How far somebody is from standing to sitting on the ground. */
function sunk({ startle }: PersonNow): number {
	if (startle?.how !== "down") return 0;
	const { since, rises, long } = startle;
	return (
		MathUtils.smoothstep(since, 0, FALLS) *
		(1 - MathUtils.smoothstep(since, rises, long))
	);
}

export function placing(
	plan: Pick<StagePlan, "marks" | "places" | "fixtures">,
	{
		groundAt,
		waterAt,
		bedAt = groundAt,
	}: Pick<StageDrawn, "groundAt" | "waterAt" | "bedAt">,
	people: ReadonlyMap<string, PersonDrawn>,
	things: ReadonlyMap<string, PropDrawn>,
) {
	const names = [...things.keys()];
	const prop = (name: string) => {
		const found = things.get(name);
		if (!found) throw new RangeError(`no such thing: ${name}`);
		return found;
	};

	/** The one place where it is worked out how a thing lies: whoever picks it up finds it just where it was seen. */
	function lying(name: string, lie: Lying, t: number): Matrix4 {
		if (lie.in !== undefined) {
			const { in: box, ...own } = lie;
			const { opens } = prop(box);
			if (!opens) throw new RangeError(`nothing can be in ${box}`);
			const [x, y, z] = opens.inside;
			const up = opens.floor ? prop(name).lies : 0;
			return lying(box, own, t).multiply(
				new Matrix4().makeTranslation(x, y + up, z),
			);
		}
		const { lies, floats } = prop(name);
		const {
			at: [x, z],
			yaw,
			afloat,
			high = 0,
		} = lie;
		const ground = (afloat ? bedAt : groundAt)(x, z) + high + lies;
		if (!afloat) {
			const stands = new Matrix4().compose(
				new Vector3(x, ground, z),
				new Quaternion().setFromEuler(new Euler(0, yaw, 0)),
				ONE,
			);
			return lie.over
				? stands.multiply(toppledBy(prop(name), lie.over))
				: stands;
		}
		// Each thing has a beat of its own.
		const beat = (2 * Math.PI * t) / BOB.long + names.indexOf(name) * 2.4;
		const water = waterAt(x, z) + floats + BOB.up * Math.sin(beat);
		return new Matrix4().compose(
			new Vector3(x, Math.max(ground, water), z),
			new Quaternion().setFromEuler(
				new Euler(
					BOB.lean * Math.sin(beat * 0.8 + 1),
					yaw,
					BOB.lean * Math.sin(beat * 0.6),
					"YXZ",
				),
			),
			ONE,
		);
	}
	/** On the stage, for what is so far before somebody's mark, or behind it if it is less than 0, and so high up. */
	const from = ({ at: [x, z], yaw }: PersonNow, far: number, up: number) => {
		const [a, b] = [x + far * Math.sin(yaw), z + far * Math.cos(yaw)];
		return new Vector3(a, groundAt(a, b) + up, b);
	};
	/** Before the breast of somebody who holds a thing. */
	const before = ({ at: [x, z], yaw }: PersonNow, eyes: number) =>
		new Matrix4()
			.makeRotationY(yaw)
			.setPosition(
				x + 0.35 * Math.sin(yaw),
				groundAt(x, z) + 0.65 * eyes,
				z + 0.35 * Math.cos(yaw),
			);

	return (scene: Scene, second: number): Places => {
		const where = new Map(
			[...scene.things].flatMap(([id, now]): [string, Matrix4][] => {
				// (What somebody has on they show themselves.)
				if (now.shut || now.worn !== undefined) return [];
				if (now.by === undefined) return [[id, lying(id, now, second)]];
				const holder = scene.people.get(now.by)!;
				return [[id, before(holder, people.get(now.by)!.eyes)]];
			}),
		);
		const around: Around = {
			groundAt,
			prop,
			lying: (name, lies) => lying(name, lies, second),
			worn(name, who, bowed) {
				const { fitted } = people.get(who) ?? {};
				if (!fitted) throw new RangeError(`${who} cannot have ${name} on`);
				return fitted(prop(name), bowed);
			},
			reach(who) {
				const { reach } = people.get(who)!;
				if (reach === undefined) throw new RangeError(`${who} has no arms`);
				return reach;
			},
			facing: (who) => scene.people.get(who)!.yaw,
			stature(who) {
				const { stature } = people.get(who)!;
				if (!stature) throw new RangeError(`${who} has no body`);
				return stature;
			},
			seen(name) {
				const wearer = scene.things.get(name)?.worn;
				const who = scene.people.get(wearer ?? name);
				if (who) {
					const { eyes } = people.get(wearer ?? name)!;
					// (What is round a neck is a little lower than their eyes.)
					const high = wearer === undefined ? eyes : WORN * eyes;
					const down = headDown(who, high);
					if (down) return from({ ...who, at: down.at }, 0, down.eyes);
					const flat = tipped(who);
					if (who.sits) {
						const { at, eyes } = headOf(who, high);
						return from({ ...who, at }, 0, eyes);
					}
					return from(
						who,
						-Math.sin(flat) * high,
						Math.cos(flat) * high * (1 - SITS * sunk(who)) +
							Math.sin(flat) * LIES * largeness(high),
					);
				}
				// (What is in a pocket is looked for at the breast of whoever has it there.)
				const it = scene.things.get(name);
				const kept = it?.shut && it.kept;
				const keeper = kept === undefined ? undefined : scene.people.get(kept);
				const thing = keeper
					? before(keeper, people.get(kept!)!.eyes)
					: where.get(name);
				// (Of what is alive it is the head that one looks at.)
				const lives = keeper ? undefined : things.get(name)?.lives;
				if (thing && lives)
					return new Vector3(...lives.head()).applyMatrix4(thing);
				if (thing) return new Vector3().setFromMatrixPosition(thing);
				const place = placeOf(plan, name);
				if (!place) throw new RangeError(`no such mark: ${name}`);
				const { at, afloat, high = 0 } = place;
				const height = (afloat ? waterAt : groundAt)(...at) + high;
				return new Vector3(at[0], height, at[1]);
			},
		};
		return { around, where };
	};
}
