/**
 * What is swung while thunder falls is charged with it, as a god's hammer is, and so is a thing that it falls on: it is of
 * that element (../parts/elements) from when it is swung, or the thunder gathers, until a little after that has fallen.
 * When, follows from the timetable alone; how much of it is there at a second, from that second alone.
 */
import { Box3, Color, Group, type Material, Mesh, Vector3 } from "three";
import { createArcs } from "../parts/elements/arcs";
import { createElement } from "../parts/elements/three";
import { randomOf } from "../parts/random";
import { sceneAt, type Timetable } from "../play";
import type { PropDrawn } from "./drawn";

/** The spell that charges something. */
const CHARGES = "thunder";
/** The light of it on what stands near. */
const GIVES = [0.155, 0.178, 0.3] as const;
/** Seconds after it has fallen for which all of it stays, and those in which it goes then. */
const [STAYS, GOES] = [0.9, 1.4];

/** From when it comes, when all of it is there, and from when it goes. */
export type Charge = { from: number; full: number; until: number };

/** What is charged in a scene, and when. */
export function chargesOf(
	table: Timetable,
): ReadonlyMap<string, readonly Charge[]> {
	const charges = new Map<string, Charge[]>();
	for (const cast of table.casts.toSorted((a, b) => a.from - b.from)) {
		if (cast.how !== CHARGES) continue;
		const { from, on, lands = cast.leaves } = cast;
		const comes = new Map<string, number>();
		if (on !== undefined && table.things.has(on)) comes.set(on, from);
		for (const second of [from, lands])
			for (const { use } of sceneAt(table, second).people.values())
				if (use?.how === "swing")
					comes.set(use.what, Math.min(from, second - use.since));
		// What has called it once calls it again, for as long as somebody has it in their hands.
		const { things } = sceneAt(table, from);
		for (const what of charges.keys())
			if (things.get(what)?.by !== undefined && !comes.has(what))
				comes.set(what, from);
		for (const [what, begins] of comes) {
			const all = charges.get(what) ?? [];
			const last = all.at(-1);
			const until = lands + STAYS;
			if (last && begins < last.until + GOES)
				last.until = Math.max(last.until, until);
			else all.push({ from: begins, full: lands, until });
			charges.set(what, all);
		}
	}
	return charges;
}

const coloured = (it: Material): it is Material & { color: Color } =>
	"color" in it && it.color instanceof Color;
const eased = (from: number, to: number, at: number) => {
	const part = Math.min(
		1,
		Math.max(0, (at - from) / Math.max(to - from, 1e-6)),
	);
	return part * part * (3 - 2 * part);
};
/** How much of it there is at a second, 0 to 1. */
export const chargedAt = (all: readonly Charge[] = [], second: number) =>
	all.reduce(
		(most, { from, full, until }) =>
			Math.max(
				most,
				eased(from, full, second) * (1 - eased(until, until + GOES, second)),
			),
		0,
	);

/**
 * The same thing, that can be charged: with what plays about it then. It gets materials of its own, as others may be of
 * the same ones; until it is charged they look as those did.
 */
export function chargeable(thing: PropDrawn, seed = 1): PropDrawn {
	const { object } = thing;
	const own = new Map<Material, Material>();
	const wore = new Map<Mesh, Mesh["material"]>();
	const element = createElement("thunder", { amount: 0 });
	const round = new Group();
	round.matrixAutoUpdate = false;
	let arcs: ReturnType<typeof createArcs> | undefined;
	let gone = false;
	function ownOf(material: Material) {
		const old = own.get(material);
		if (old) return old;
		const made = material.clone();
		// (A copy forgets what else is done to its shader, and what that is told.)
		if (material.defines)
			made.defines = { ...made.defines, ...material.defines };
		if (Object.hasOwn(material, "onBeforeCompile"))
			made.onBeforeCompile = material.onBeforeCompile;
		if (Object.hasOwn(material, "customProgramCacheKey"))
			made.customProgramCacheKey = material.customProgramCacheKey;
		element.apply(made);
		own.set(material, made);
		return made;
	}
	function dress() {
		if (gone) return;
		const size = new Box3().setFromObject(object).getSize(new Vector3());
		element.set({ size: size.length() || 1 });
		arcs = createArcs(object, { chance: randomOf(seed, 77) });
		round.add(arcs.object);
		object.traverse((it) => {
			if (!(it instanceof Mesh)) return;
			const { material } = it;
			wore.set(it, material);
			it.material = Array.isArray(material)
				? material.map(ownOf)
				: ownOf(material);
		});
	}
	const ready = thing.ready?.then(dress);
	if (!ready) dress();
	// (Whoever waits for it is told; nobody may wait any more.)
	ready?.catch(() => {});
	return {
		...thing,
		...(ready && { ready }),
		charged: {
			set(seconds, amount) {
				element.set({ seconds, amount });
				// What is poured from it takes the colour of what that is as it runs.
				for (const [was, made] of own)
					if (coloured(was) && coloured(made)) made.color.copy(was.color);
				arcs?.set(seconds, amount);
			},
			round,
			gives: GIVES,
		},
		dispose() {
			gone = true;
			round.removeFromParent();
			arcs?.dispose();
			element.dispose();
			for (const [mesh, material] of wore) mesh.material = material;
			for (const made of own.values()) made.dispose();
			thing.dispose();
		},
	};
}
