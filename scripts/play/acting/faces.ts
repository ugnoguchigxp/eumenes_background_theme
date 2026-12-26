/**
 * What a face says, and how a mouth goes while somebody speaks. The makers of people shape a face for a mood; here each
 * is made once for somebody, and the difference to their own face is laid over it as far as the scene says, with what is
 * painted on it going the same way.
 */
import { BufferAttribute, type Mesh, type Object3D } from "three";
import { gently } from "../../../src/algorithms/vector";
import type { Mood, PersonNow } from "../../../src/play";
import { chewing } from "./chores";
import type { actor, Person, maker } from "./people";
import { startled } from "./startling";
import { eased } from "./turns";

/** The moods beside calm, which is somebody's own, as the makers of faces count them. */
const moods = [
	"glad",
	"laughing",
	"surprised",
	"angry",
	"troubled",
	"smirk",
	"sad",
	"relieved",
] as const;
const made: Record<(typeof moods)[number], Person["mood"]> = {
	glad: { smile: 0.75 },
	// (Laughing all out, the eyes are shut and their lines gone: from afar there is nobody there.)
	laughing: { laugh: 0.66, squint: 0.3 },
	surprised: { browsUp: 1, laugh: 0.46, pout: 0.9 },
	angry: { browsDown: 1, squint: 0.4 },
	troubled: { browsDown: -1.3, pout: 1, squint: 0.3 },
	smirk: { squint: 0.55, browsDown: 0.2 },
	// (Brows that are drawn up in the middle open the eyes, too: these are heavy.)
	sad: { browsDown: -1.4, smile: -0.9, pout: 0.35, squint: 1.6 },
	relieved: { smile: 0.7, squint: 1.35, browsUp: 0.5 },
};
/** What only the left side of a face does as well, for no maker of faces knows one side alone; and what only the right one does. */
const aside: Partial<
	Record<(typeof moods)[number], readonly [Person["mood"], Person["mood"]]>
> = {
	smirk: [{ smile: 2.3 }, { browsUp: 1.3, browsDown: -0.2 }],
};
/** Metres to either side of the middle of a face over which the one side goes over into the other. */
const SEAM = 0.012;
/** Which of these a face makes for what it is told to say: eyes that blaze are in an angry one. */
const faceFor = (mood: Mood) =>
	moods.indexOf(
		(mood === "blazing"
			? "angry"
			: mood === "smitten"
				? "glad"
				: mood) as (typeof moods)[number],
	);
/** The face that goes with what somebody does. */
const SHOWS: Partial<Record<string, (typeof moods)[number]>> = {
	laugh: "laughing",
	weep: "sad",
	relief: "relieved",
	search: "troubled",
	"face-palm": "troubled",
	"square-up": "angry",
	punch: "angry",
	kick: "angry",
	ready: "angry",
	slash: "angry",
	parry: "angry",
};
/** A mouth a little open and one drawn together: speaking goes between them, and to neither word. */
const mouths: Person["mood"][] = [{ laugh: 0.42 }, { pout: 0.45 }];

/** How much of each mood a face has, and after them of each of the two mouths. */
export function weights(
	{
		feels,
		says,
		startle,
		use,
		gesture,
	}: Pick<PersonNow, "feels" | "says" | "startle" | "use" | "gesture">,
	seed: number,
): number[] {
	const out = moods.map(() => 0);
	if (feels) {
		const how = gently(feels.how);
		const [before, mood] = [feels.before, feels.mood].map(faceFor) as [
			number,
			number,
		];
		if (before >= 0) out[before]! += 1 - how;
		if (mood >= 0) out[mood]! += how;
	}
	// (What they do shows in their face, but for what that is told to say.)
	const left = 1 - out.reduce((sum, it) => sum + it, 0);
	const does = gesture ?? use;
	const shows = does && SHOWS[does.how];
	if (startle)
		out[moods.indexOf("surprised")]! += startled(startle).face * left;
	else if (shows)
		out[moods.indexOf(shows)]! +=
			left *
			eased(does.since, 0, 0.45) *
			(1 - eased(does.since, does.long - 0.5, does.long));
	if (!says) return [...out, ...(use?.how === "eat" ? chewing(use) : [0, 0])];
	const { since: t, long } = says;
	const talks = gently(t / 0.1) * (1 - gently((t - (long - 0.2)) / 0.18)) || 0;
	const own = (seed % 19) * 0.73;
	// About as many openings as syllables, none quite like the one before.
	const open =
		0.5 -
		0.5 *
			Math.cos(
				2 * Math.PI * 4.1 * t + 1.3 * Math.sin(2 * Math.PI * 1.3 * t + own),
			);
	const wide = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.9 * t + 2 * own);
	const round = 0.5 + 0.3 * Math.sin(2 * Math.PI * 1.9 * t + own);
	return [...out, talks * open * wide, talks * (1 - open) * round];
}

/**
 * How far every corner of a face goes from their own for each of the moods and the two mouths: the moods from their
 * own face, the mouths from one that says nothing, so that a mouth moves and nothing else does.
 */
export function shapes(make: ReturnType<typeof maker>, person: Person) {
	const of = (mood: Person["mood"]) => make({ ...person, mood }).at;
	const own = of(person.mood);
	const still = of({});
	const from = (at: Float32Array, base: Float32Array) =>
		at.map((it, i) => it - base[i]!);
	/** That much of a face more on its one side, and that much on the other. */
	const sided = (name: (typeof moods)[number], all: Float32Array) => {
		const more = aside[name]?.map((mood) => from(of(mood), still));
		if (!more) return all;
		const [left, right] = more as [Float32Array, Float32Array];
		return all.map((it, i) => {
			const part = gently((still[i - (i % 3)]! / SEAM + 1) / 2);
			return it + part * left[i]! + (1 - part) * right[i]!;
		});
	};
	return [
		...moods.map((name) => sided(name, from(of(made[name]), own))),
		...mouths.map((mouth) => from(of(mouth), still)),
	];
}

type Actor = ReturnType<typeof actor>;
type Numbers = { toArray(): number[]; fromArray(all: number[]): unknown };
/** All numbers of what the painting goes by, uniform by uniform. */
function read(uniforms: Record<string, { value: unknown }>) {
	const out = new Map<string, number[]>();
	for (const [name, { value }] of Object.entries(uniforms)) {
		if (typeof value === "number") out.set(name, [value]);
		else if (Array.isArray(value))
			out.set(
				name,
				value.flatMap((it: Numbers) => it.toArray()),
			);
		else if (value && "toArray" in (value as object))
			out.set(name, (value as Numbers).toArray());
	}
	return out;
}
function write(uniform: { value: unknown }, numbers: number[]) {
	const { value } = uniform;
	if (typeof value === "number") uniform.value = numbers[0];
	else if (Array.isArray(value)) {
		const each = numbers.length / value.length;
		for (const [i, it] of (value as Numbers[]).entries())
			it.fromArray(numbers.slice(i * each, (i + 1) * each));
	} else (value as Numbers).fromArray(numbers);
}

/**
 * The lines of the face, as the makers paint them for each mood, and in between. `at` are the corners that their own
 * face has: what is painted sticks to the skin, and goes where that goes. Only the line of the lashes (`rim`) stays at
 * the edge of the lids, wherever `differ`, what `shapes` made, has them go.
 */
function painting(
	one: Actor,
	person: Person,
	at: Float32Array,
	differ: readonly Float32Array[],
) {
	const { uniforms } = one.paints.flat.skin;
	const worn = (mood: Person["mood"], by?: Float32Array) => {
		const lids = by && at.map((it, i) => it + by[i]!);
		one.paints.wear({ ...person, mood }, at, undefined, lids);
		return read(uniforms);
	};
	const faces = moods.map((name, i) => worn(made[name], differ[i]));
	const still = worn({});
	const talk = mouths.map((it, i) => worn(it, differ[moods.length + i]));
	// (Last their own, so that it is painted so until something else is said.)
	const own = worn(person.mood);
	const changing = [...own.keys()].filter((key) =>
		[...faces, ...talk, still].some((it) =>
			it.get(key)!.some((n, i) => n !== own.get(key)![i]),
		),
	);
	return (much: readonly number[]) => {
		for (const key of changing) {
			const base = own.get(key)!;
			const out = [...base];
			for (const [i, face] of faces.entries())
				if (much[i])
					for (const [k, n] of face.get(key)!.entries())
						out[k]! += much[i]! * (n - base[k]!);
			// Where speaking changes a line at all, it goes over to the mouth that is said.
			for (const [i, mouth] of talk.entries()) {
				const part = much[moods.length + i]!;
				const to = mouth.get(key)!;
				if (!part || to.every((n, k) => n === still.get(key)![k])) continue;
				for (const [k, n] of to.entries())
					// (Lids go as far from where a mood has them as they would from a still face.)
					out[k]! +=
						part * (n - (key === "rim" ? still.get(key)![k]! : out[k]!));
			}
			write(uniforms[key]!, out);
		}
	};
}

/**
 * Has somebody who is shown make faces: what `shapes` made of them is laid over theirs. Says what sets the face, with
 * the eyes so far shut, at every picture.
 */
export function facing(
	one: Actor,
	person: Person,
	at: Float32Array,
	differ: readonly Float32Array[],
) {
	const meshes: Mesh[] = [];
	one.group.traverse((it: Object3D) => {
		const { geometry } = it as Mesh;
		if (geometry?.morphAttributes.position) meshes.push(it as Mesh);
	});
	const added = differ.map((it) => new BufferAttribute(it, 3));
	const shared = new Set(meshes.map(({ geometry }) => geometry));
	for (const geometry of shared) {
		geometry.morphAttributes.position!.push(...added);
		// (What is kept of its shapes on the graphics card is made anew.)
		geometry.dispose();
	}
	// The eyes' own balls do not shut.
	const lidded = new Set(
		meshes.filter(({ material }) => material !== one.paints.eye),
	);
	const paint = painting(one, person, at, differ);
	return (blink: number, much: readonly number[]) => {
		const shut = blink * (1 - 0.6 * (much[moods.indexOf("laughing")] ?? 0));
		one.blink(shut);
		for (const mesh of meshes)
			mesh.morphTargetInfluences = [lidded.has(mesh) ? shut : 0, ...much];
		paint(much);
	};
}
