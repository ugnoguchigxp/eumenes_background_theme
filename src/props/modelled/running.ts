/** What runs once it has come open by itself: it turns, and its coils light up one after the other. By the seconds that it has run alone. */
import { Group, Matrix4 } from "three";
import type { V } from "../../algorithms/vector";
import type { Grinds } from "./grinding";

export type Runs = {
	/** It turns about the line towards those who watch through this. */
	at: V;
	/** How many times a second, with the clock as they see it, or against it if less than 0. */
	turns: number;
	/** How far before it, in parts of a turn, that is which it runs after: of the parts `lit-0`, `lit-1`, … from the top on with the clock the one is seen where it is. */
	after?: { lit: number; by: number };
	/** Copper grinds on it, and throws sparks. */
	grinds?: Grinds;
};
/** Seconds in which it comes to turn as fast as that. */
const COMES = 1.4;

/** How many turns it has made after so many seconds. */
export const turned = ({ turns }: Runs, seconds: number) => {
	const t = Math.max(0, seconds);
	return turns * (t - COMES * (1 - Math.exp(-t / COMES)));
};
/** Which of what is lit in turn is so, if it runs. */
export function litNow(runs: Runs, seconds: number): number | undefined {
	const { after, turns } = runs;
	if (!after || seconds <= 0) return undefined;
	const at = turned(runs, seconds) + Math.sign(turns) * after.by;
	const step = Math.round(at * after.lit) % after.lit;
	return (step + after.lit) % after.lit;
}

const PARTS = /^lit-\d$/;
export const isRunning = (name: string) => PARTS.test(name);

export type Running = {
	object: Group;
	groupOf(name: string): Group;
	set(seconds: number): void;
};
/** `lid`: what turns. `middle`: where the middle of the whole is in its file. */
export function running(runs: Runs, lid: Group, middle: V): Running {
	const object = new Group();
	const groups = new Map<string, Group>();
	const [x, y, z] = runs.at.map((it, i) => it - middle[i]!) as [
		number,
		number,
		number,
	];
	return {
		object,
		groupOf(name) {
			const known = groups.get(name);
			if (known) return known;
			const made = new Group();
			made.visible = false;
			groups.set(name, made);
			object.add(made);
			return made;
		},
		set(seconds) {
			lid.matrix
				.makeRotationZ(-2 * Math.PI * turned(runs, seconds))
				.setPosition(x, y, z)
				.multiply(new Matrix4().makeTranslation(-x, -y, -z));
			lid.matrixWorldNeedsUpdate = true;
			const now = `lit-${litNow(runs, seconds)}`;
			for (const [name, group] of groups) group.visible = name === now;
		},
	};
}
