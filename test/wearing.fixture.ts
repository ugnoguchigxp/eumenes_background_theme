/** Two of whom one puts something on the other, or on themselves: as they are played, but in numbers alone. */
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import {
	BufferAttribute,
	BufferGeometry,
	Group,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Vector3,
} from "three";
import { type Acted, acting } from "../scripts/play/acting/act";
import { builtOf } from "../scripts/play/acting/built";
import { castOf } from "../scripts/play/acting/index";
import { bent, dresser, moved } from "../scripts/play/acting/people";
import { onStage, wardrobe } from "../scripts/play/acting/wearing";
import { registered } from "../scripts/play/registered";
import { readModel } from "../scripts/people/model";
import { check, type StagePlan, timetables } from "../src/play";
import type { PersonDrawn, PropDrawn } from "../src/player";
import { setting } from "../src/player/scene";
import { models } from "../src/props/modelled/plans";
import { createVeil } from "../src/props/veil";

const file = `${import.meta.dir}/../scripts/people/people.bin`;
const model = readModel(await Bun.file(file).bytes());
export const { rig, dress } = dresser(model);
const fitting = wardrobe(model, rig);

await MeshoptDecoder.ready;
/** What is worn as it is, of its own file: its corners are all that counts. */
async function modelled(name: "necklace" | "comb"): Promise<() => PropDrawn> {
	const io = new NodeIO()
		.registerExtensions([
			EXTMeshoptCompression,
			EXTTextureWebP,
			KHRMeshQuantization,
		])
		.registerDependencies({ "meshopt.decoder": MeshoptDecoder });
	const assets = join(import.meta.dir, "../src/props/modelled/assets");
	const document = await io.read(join(assets, `${name}.glb`));
	const { size, grip, wears } = models[name];
	const half = size[1] / 2;
	const object = new Group();
	for (const node of document.getRoot().listNodes())
		for (const it of node.getMesh()?.listPrimitives() ?? []) {
			const geometry = new BufferGeometry();
			const [place, way] = ["POSITION", "NORMAL"].map((name) => {
				const from = it.getAttribute(name)!;
				const out = new Float32Array(from.getCount() * 3);
				for (let v = 0; v < from.getCount(); v++)
					out.set(from.getElement(v, []), v * 3);
				return new BufferAttribute(out, 3);
			}) as [BufferAttribute, BufferAttribute];
			geometry.setAttribute("position", place);
			geometry.setAttribute("normal", way);
			const index = it.getIndices()!.getArray()!;
			geometry.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
			geometry.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
			geometry.translate(0, -half, 0);
			object.add(new Mesh(geometry, new MeshBasicMaterial()));
		}
	const [x, y, z] = grip.palm;
	return () => ({
		object,
		grips: {
			left: { palm: [x, y - half, z], into: grip.into },
			right: { palm: [-x, y - half, z], into: [1, 0, 0] },
			thick: 0.12,
		},
		lies: half,
		floats: 0,
		wears: { on: wears },
		bulks: () => [],
		dispose() {},
	});
}
const make = {
	necklace: await modelled("necklace"),
	comb: await modelled("comb"),
	veil: () => createVeil(),
};
export type Worn = keyof typeof make;

/** Somebody who acts, and is only to be asked where all of them is. */
export function numbered(who: Record<string, unknown>) {
	const dressed = dress(castOf(who));
	const built = builtOf(rig, dressed);
	const wears = fitting(dressed);
	const act = acting(built, wears.of);
	const object = new Group();
	object.add(wears.object);
	let last: Acted | undefined;
	const drawn: PersonDrawn = {
		object,
		body: built.body,
		eyes: built.eyes,
		reach: built.reach,
		stand(now, second, around) {
			last = act(now, second, around);
			const { joints } = dressed.made;
			wears.set(now.wears, around.prop, joints, last.stance);
		},
		hands: (into) => into.copy(last!.holds ?? new Matrix4()),
		fits: wears.fits,
		fitted: (thing, bowed) => onStage(wears.of(thing), last!, bowed),
		bulks: () => [],
		head: () => ({ at: [0, 0, 0], round: 0.1, skin: 0.5 }),
		dispose() {},
	};
	return { dressed, built, wears, drawn, acted: () => last! };
}

export const floor: StagePlan = {
	version: 1,
	means: "A flat floor",
	marks: {
		here: { means: "", at: [0, 0], spot: [0, 0.6] },
		beside: { means: "", at: [0.95, 0], spot: [0.95, 0.6] },
	},
	ways: [{ between: ["here", "beside"] }],
	reach: [["here", "beside"]],
	streams: {},
	shots: {
		wide: { means: "", eye: [0, 1.5, 5], to: [0, 1, 0], fov: 40 },
		medium: { means: "", eye: [0, 1.5, 3], to: [0, 1, 0], fov: 30 },
		above: { means: "", eye: [0, 8, 1], to: [0, 0, 0], fov: 40 },
	},
	opening: "wide",
};
type Event = Record<string, unknown>;
/** (Who has been one of them before is not made anew: nobody remembers what they were asked for before.) */
const known = new Map<string, ReturnType<typeof numbered>>();
function castAs(part: "one" | "two", who: Record<string, unknown>) {
	const key = `${part} ${JSON.stringify(who)}`;
	const own = known.get(key) ?? numbered(who);
	known.set(key, own);
	return own;
}
/** `one` is at `here`, and `two` beside them; what there is begins as `at` says. */
export function dressedUp(
	pair: [Record<string, unknown>, Record<string, unknown>],
	events: readonly Event[],
	at: Partial<Record<Worn, string>>,
	groundAt: (x: number, z: number) => number = () => 0,
) {
	const cast = { one: castAs("one", pair[0]), two: castAs("two", pair[1]) };
	const ids = Object.keys(at) as Worn[];
	const things = new Map(ids.map((id) => [id as string, make[id]()]));
	for (const { drawn } of Object.values(cast))
		drawn.fits!([...things.values()]);
	const all = { ...registered, stages: { floor } };
	const judged = check(
		{
			format: 2,
			title: "",
			seed: 1,
			cast: ["one", "two"].map((id) => ({ id, name: "", person: {} })),
			props: ids.map((id) => ({ id, name: "", prop: id })),
			scenes: [
				{
					id: "s1",
					title: "",
					stage: "floor",
					time: "day",
					begins: { at: { one: "here", two: "beside", ...at } },
					beats: events.map((event, i) => ({
						id: `b${i}`,
						events: [{ id: `e${i}`, ...event }],
					})),
				},
			],
		},
		all,
	);
	if (!judged.work || judged.faults.length)
		throw new Error(JSON.stringify(judged.faults));
	const [table] = timetables(judged, all, {
		bodies: { one: cast.one.built.body, two: cast.two.built.body },
	});
	const { set } = setting({
		table: table!,
		plan: floor,
		stage: { groundAt, waterAt: groundAt },
		people: new Map(Object.entries(cast).map(([id, it]) => [id, it.drawn])),
		things,
	});
	const span = (i: number) => {
		const moves = [...table!.people.values()].flatMap(({ moves }) => moves);
		const from = table!.events.find(({ id }) => id === `e${i}`)!.from;
		// (They turn to each other first.)
		return moves.find((it) => it.from >= from && it.act !== "walk")!;
	};
	return { cast, things, table: table!, set, span };
}
export const middle = (place: Matrix4) =>
	new Vector3().setFromMatrixPosition(place);

export type Played = ReturnType<typeof dressedUp>;
type Who = "one" | "two";
export const sides = ["left", "right"] as const;
type Side = (typeof sides)[number];

/** Where somebody's palm is on the stage. */
export function palm({ cast }: Played, who: Who, side: Side) {
	const { bones, root } = cast[who].acted();
	return cast[who].built.hands[side].palm
		.clone()
		.applyQuaternion(bones.turn(`${side}_hand`))
		.add(bones.at(`${side}_hand`))
		.applyMatrix4(root);
}
/** What is seen of what somebody has on, in their own frame. */
export function wornBy({ cast }: Played, who: Who) {
	const all = new Set<BufferGeometry>();
	cast[who].wears.object.traverse((it) => {
		if (it instanceof Mesh && it.parent!.visible) all.add(it.geometry);
	});
	return [...all].map((it) => ({
		at: it.getAttribute("position").array as Float32Array,
		index: Uint32Array.from(it.getIndex()!.array),
	}));
}
/** Their skin and clothes as they stand, in the same frame. */
export function bodyOf({ cast }: Played, who: Who) {
	const { dressed, acted } = cast[who];
	const { made, clothes, skin } = dressed;
	const bones = moved(rig, made.joints, acted().stance);
	return [{ ...made, index: skin }, ...clothes].map((it) => ({
		at: bent(it.at, it, bones),
		index: Uint32Array.from(it.index),
	}));
}
/** Whatever is more than it may be, and whose that is: none is right. */
export const above = (
	most: number,
	all: readonly (readonly [string, number])[],
) =>
	all
		.filter(([, much]) => !(much <= most))
		.map(([who, much]) => `${who}: ${much.toFixed(4)}`);
