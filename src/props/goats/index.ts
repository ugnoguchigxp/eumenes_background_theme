/** The two goats that draw the wagon of the god of thunder, painted as those who ride in it are. The file is made by scripts/stage-props/goats.ts. */
import {
	type Bone,
	Color,
	Group,
	type Material,
	type Mesh,
	type MeshStandardMaterial,
	type Object3D,
	SkinnedMesh,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { V } from "../../algorithms/vector";
import { lined, METAL_SHADE, painted, SHADE } from "../cel";
import { goatOf, type Goes } from "./gait";

const file = new URL("./assets/goats.glb?no-inline", import.meta.url);

/** Where each of them stands, as seen from what they draw; the first is pale and the other dark. */
export type Team = { at: readonly [V, V] };
const COATS = [0xf1e8da, 0xa58d78] as const;

export type TeamDrawn = {
	object: Group;
	ready: Promise<void>;
	/** Has them go as they do after so many metres, with so many left. Says how far what lies on their withers has gone, up and on. */
	set(
		gone: number,
		left?: number,
		second?: number,
	): readonly (readonly [up: number, on: number])[];
	dispose(): void;
};

export function drawnTeam({ at }: Team): TeamDrawn {
	const object = new Group();
	const things: { dispose(): void }[] = [];
	let gone = false;
	let set: TeamDrawn["set"] = () => at.map(() => [0, 0] as const);
	let last: Parameters<TeamDrawn["set"]> = [0];
	const ready = (async () => {
		const answer = await fetch(file);
		if (!answer.ok) throw new Error(`goats: ${answer.status}`);
		const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
		const { scene } = await loader.parseAsync(await answer.arrayBuffer(), "");
		const line = lined();
		things.push(line);
		// (All of them before the first is painted.)
		const own = at.map((_, i) => (i ? clone(scene) : scene));
		const goats = own.map((own, i) => {
			own.position.set(...at[i]!);
			object.add(own);
			return drawn(own, COATS[i]!, line, things, !i);
		});
		set = (...now) => {
			last = now;
			return goats.map((it, i) => it(i, ...now));
		};
		set(...last);
		if (gone) for (const each of things) each.dispose();
	})();
	// (Whoever waits for it is told if it fails; that nobody waits is no error.)
	ready.catch(() => {});
	return {
		object,
		ready,
		set: (...now) => {
			last = now;
			return set(...now);
		},
		dispose() {
			gone = true;
			for (const each of things) each.dispose();
		},
	};
}

/** Paints one of them, and has it stand as it does. `first`: its shapes are its own, and the others have them from it. */
function drawn(
	own: Object3D,
	tint: number,
	line: Material,
	things: { dispose(): void }[],
	first: boolean,
) {
	const meshes: SkinnedMesh[] = [];
	own.traverse((it) => {
		if (it instanceof SkinnedMesh) meshes.push(it);
	});
	for (const mesh of meshes) {
		const { map, metalness, name } = mesh.material as MeshStandardMaterial;
		const material = painted({
			shade: metalness > 0.3 ? METAL_SHADE : SHADE,
			metal: metalness,
			...(name === "coat" && { colour: new Color(tint) }),
			...(map && { map }),
		});
		(mesh.material as Material).dispose();
		mesh.material = material;
		mesh.castShadow = mesh.receiveShadow = true;
		// (Its bones may have it anywhere: how far it reaches is not known from its corners.)
		mesh.frustumCulled = false;
		const round = new SkinnedMesh(mesh.geometry, line);
		round.bind(mesh.skeleton, mesh.bindMatrix);
		round.frustumCulled = false;
		mesh.parent!.add(round);
		things.push(material, mesh.skeleton);
		if (first) things.push(mesh.geometry, ...(map ? [map] : []));
	}
	const { bones } = (meshes[0] as Mesh & { skeleton: { bones: Bone[] } })
		.skeleton;
	const places = new Map<string, V>();
	const homes = new Map<string, Bone>();
	for (const bone of bones) {
		const over = places.get(bone.parent!.name) ?? ([0, 0, 0] as const);
		const { x, y, z } = bone.position;
		places.set(bone.name, [over[0] + x, over[1] + y, over[2] + z]);
		homes.set(bone.name, bone);
	}
	const goat = goatOf(Object.fromEntries(places));
	const [, high, on] = places.get("withers")!;
	const root = homes.get("root")!;
	const { y } = root.position;
	return (more: number, gone: number, left = Infinity, second = 0) => {
		const { turns, up, yoke }: Goes = goat(gone, left, second, more);
		for (const [name, turn] of Object.entries(turns))
			homes.get(name)!.rotation.set(...turn);
		root.position.y = y + up;
		return [yoke[0] - high, yoke[1] - on] as const;
	};
}
