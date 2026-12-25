/**
 * What a spell is: one function that has it cast from a place to a place, and one table of what may be asked of it
 * (../plans.ts). What is seen of it hangs on the second alone, whatever was drawn before: it may be stopped, turned back
 * and looked at from anywhere. Metres; y is up.
 */
import { Group } from "three";
import { placed, seeded } from "../../algorithms/limits";
import { type Asked, understood, type Values } from "../../algorithms/values";
import { add, length, mix, sub, type V } from "../../algorithms/vector";
import type { Shine } from "../../parts/shine";
import { GOES_OUT, type SpellPlan, type Times, timesOf } from "../plans";
import { createTools, type Now, type Tools } from "./tools";

/** Where one is cast. */
export type Where = {
	/** Where it gathers: before the hand of whoever casts it. */
	from: V;
	/** What it is cast at, as the breast of somebody. If it is not said it is held up, and goes out again. */
	to?: V | undefined;
	/** Where what comes of it lies, if it changes one thing into another; on the ground under `to` if it is not said. */
	into?: V | undefined;
	/** Metres by which it is reckoned how long it flies, if whoever asks has reckoned already: else as many as there are. */
	far?: number | undefined;
	/** How high the ground is; 0 if it is not said. It is asked once. */
	ground?: ((x: number, z: number) => number) | undefined;
	/** The light of the sky there, as a screen shows it, for what gives none itself; that of noon if it is not said. */
	sky?: V | undefined;
	/** What is left open is drawn from it: another seed, other sparks. */
	seed?: number | undefined;
};
export type Spell = Times & {
	/** All that is seen of it. */
	object: Group;
	/** Of that, what is solid, and is lit and throws shadows as other things do: whoever lights such things apart may take it out. */
	solid: Group;
	/** Has it be as it is so many seconds after it began to gather. */
	set(second: number): void;
	/** The light that it throws then on what is round it, or keeps from it. */
	light(second: number): Shine;
	dispose(): void;
};

const NOON: V = [0.72, 0.76, 0.8];

/** How far it is with what it does, at a second. */
function nowAt(
	second: number,
	{ leaves, lands, ends }: Times,
	gathers: number,
	from: V,
	to: V,
): Now {
	const there = second > 0 && second < ends;
	const out = lands === undefined ? (second - leaves) / GOES_OUT : 0;
	const gather = Math.min(1, Math.max(0, second / gathers));
	const fly =
		lands === undefined
			? 0
			: Math.min(1, Math.max(0, (second - leaves) / (lands - leaves)));
	const after = lands === undefined ? 0 : Math.max(0, second - lands);
	// (It hangs in the air a little uneasily, and is thrown in a low bow.)
	const sways = 0.012 * Math.sin(second * 5) * (1 - fly);
	const goes = fly ** 1.25;
	const at = [0, 1, 2].map((i) => mix(from[i]!, to[i]!, goes)) as never as V;
	return {
		second,
		there,
		gather: gather * (1 - Math.min(1, Math.max(0, out))),
		fly,
		after,
		at: add(at, [0, sways + 0.1 * Math.sin(Math.PI * fly), 0]),
	};
}

export function spell<const T extends Values>(
	plan: SpellPlan<T>,
	draw: (tools: Tools<Asked<T>>) => void,
) {
	return Object.assign(
		({
			from,
			to,
			into,
			far = to && length(sub(to, from)),
			ground = () => 0,
			sky = NOON,
			seed = 0,
			...asked
		}: Where & Partial<Asked<T>>): Spell => {
			seeded(seed);
			for (const place of [from, ...(to ? [to] : []), ...(into ? [into] : [])])
				place.forEach((v, i) => placed(`${"xyz"[i]} of a place`, v));
			const own = understood(plan.values, asked);
			const times = timesOf(plan, to && far);
			const end = to ?? from;
			const object = new Group();
			const tools = createTools(object, {
				asked: own,
				size: (own as { size: number }).size,
				from,
				to: end,
				into,
				held: !to,
				ground,
				sky,
				seed,
			});
			draw(tools);
			const now = (second: number) =>
				nowAt(second, times, plan.gathers, from, end);
			tools.set(now(-1));
			return {
				...times,
				object,
				solid: tools.solid,
				set: (second) => tools.set(now(second)),
				light: (second) => tools.lit(now(second)),
				dispose() {
					object.removeFromParent();
					tools.solid.removeFromParent();
					tools.dispose();
				},
			};
		},
		plan,
	);
}
/** A spell as those see it who do not know which it is: what they ask of it is looked at when it is cast. */
export type Casting = ((
	asked: Where & Readonly<Record<string, unknown>>,
) => Spell) &
	SpellPlan;
