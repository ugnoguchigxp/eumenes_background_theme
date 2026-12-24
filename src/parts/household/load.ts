/** Reads the things of a household. */
import {
	InstancedMesh,
	Matrix4,
	Mesh,
	Vector3,
	type BufferAttribute,
	type MeshStandardMaterial,
	type Object3D,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { stuffNumber, type StuffName } from "./kinds";
import { otherFiles } from "./other-files";
import type { Part, Thing } from "./pile";
import { roomFiles } from "./room-files";

const files = { ...roomFiles, ...otherFiles };
export type ThingName = keyof typeof files;
export const thingNames = Object.keys(files) as ThingName[];

/** Millimetres to a step of a place on cloth (scripts/household/pack.ts). */
const CLOTH = 0.5;

/** One shape of it as it stands at one place, in metres. */
function partOf(mesh: Mesh, at: Matrix4): Omit<Part, "names"> {
	const { geometry } = mesh;
	const [place, facing, cloth] = ["position", "normal", "uv"].map(
		(name) => geometry.getAttribute(name) as BufferAttribute | undefined,
	);
	const corners = geometry.getIndex()!.array;
	const material = mesh.material as MeshStandardMaterial;
	const stuff = stuffNumber[material.name as StuffName];
	if (stuff === undefined) throw new Error(`No stuff ${material.name}`);
	/** Its shapes share one list of corners: only this one's are taken. */
	const taken = new Map<number, number>();
	const index = new Uint32Array(corners.length);
	corners.forEach((corner, i) => {
		let there = taken.get(corner);
		if (there === undefined) taken.set(corner, (there = taken.size));
		index[i] = there;
	});
	// (One half of a pair is the other in a mirror: there its faces go round the other way.)
	if (at.determinant() < 0)
		for (let i = 0; i < index.length; i += 3)
			[index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
	/** Where one thing of a file is of cloth, the others have places on it too, all of them nought. */
	const isCloth =
		!!cloth && [...taken.keys()].some((i) => cloth.getX(i) || cloth.getY(i));
	const count = taken.size;
	const [position, normal, on] = [0, 1, 2].map(
		() => new Float32Array(count * 3),
	) as [Float32Array, Float32Array, Float32Array];
	const v = new Vector3();
	const scale = new Vector3().setFromMatrixScale(mesh.matrixWorld);
	for (const [from, to] of taken) {
		v.fromBufferAttribute(place!, from);
		// The place on the thing that its look is drawn by: before it is set down, in millimetres.
		if (isCloth)
			on.set([cloth.getX(from) * CLOTH, cloth.getY(from) * CLOTH], to * 3);
		else
			on.set(
				[v.x * scale.x * 1000, v.y * scale.y * 1000, v.z * scale.z * 1000],
				to * 3,
			);
		v.applyMatrix4(at).toArray(position, to * 3);
		v.fromBufferAttribute(facing!, from)
			.transformDirection(at)
			.toArray(normal, to * 3);
	}
	return { stuff, position, normal, on, index };
}

/** What a file holds, as numbers. */
export async function readThing(bytes: ArrayBuffer): Promise<Thing> {
	const { scene } = await new GLTFLoader()
		.setMeshoptDecoder(MeshoptDecoder)
		.parseAsync(bytes, "");
	scene.updateMatrixWorld(true);
	const parts: Part[] = [];
	const marks: Record<string, [number, number, number]> = {};
	const one = new Matrix4();
	/** Its own name, and those of what it belongs to: a pair's halves are `left` and `right`. */
	const namesOf = (node: Object3D | null): string[] =>
		node && node !== scene ? [node.name, ...namesOf(node.parent)] : [];
	scene.traverse((node) => {
		if (!(node instanceof Mesh)) {
			if (!node.children.length)
				marks[node.name] = new Vector3()
					.setFromMatrixPosition(node.matrixWorld)
					.toArray();
			return;
		}
		const names = namesOf(node);
		const add = (at: Matrix4) => parts.push({ ...partOf(node, at), names });
		if (node instanceof InstancedMesh)
			for (let i = 0; i < node.count; i++) {
				node.getMatrixAt(i, one);
				add(one.clone().premultiply(node.matrixWorld));
			}
		else add(node.matrixWorld);
	});
	scene.traverse((node) => {
		if (node instanceof Mesh) node.geometry.dispose();
	});
	return { parts, marks };
}

export type Household = Readonly<Record<ThingName, Thing>>;
/** Fetches all the things there are. */
export async function loadHousehold(): Promise<Household> {
	const read = thingNames.map(async (name) => {
		const answer = await fetch(files[name]);
		if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
		return [name, await readThing(await answer.arrayBuffer())] as const;
	});
	return Object.fromEntries(await Promise.all(read)) as Household;
}
