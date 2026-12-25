import {
	Mesh,
	Vector3,
	type BufferAttribute,
	type BufferGeometry,
	type Matrix4,
	type Object3D,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { V } from "../../parts/vector";

/** What the island and the abbey's rooms are made of (scripts/mont/pack.ts calls their shapes so). */
export const stuffs = [
	"land",
	"abbey",
	"rubble",
	"plaster",
	"slate",
	"shingle",
	"lead",
	"opening",
	"paved",
	"garden",
	"gold",
	"timber",
	"asphalt",
	"steel",
	"setts",
	"wood",
	"lamp",
	"glass",
	"boards",
	"vault",
	"shaft",
] as const;
export type Stuff = (typeof stuffs)[number];

/** A tree as the survey has it: its foot, how high it is and how wide its crown to one side, in metres. */
export type Crown = { foot: V; high: number; radius: number };
/**
 * All of one stuff that is shown and hidden together. Each corner knows how much of the sky's light comes to it (red),
 * which house it is of (green), and how much of the lamps' by night (blue).
 */
export type Shape = {
	stuff: Stuff;
	/** "" is always there. */
	group: string;
	geometry: BufferGeometry;
	matrix: Matrix4;
};
/** Two of the groups: the street as one passes it; until it is there, and from the bridge, its houses are plain. */
export const [STREET, PLAIN] = ["street", "plain"] as const;
/** What is known of the way beyond its places. Groups are bits, by their places in `groups`. */
export type Along = {
	groups: string[];
	/** The outsides of the abbey: they are shown wherever they are not `gone`, for they cast shadows; and the plain street. */
	outsides: string[];
	/** The parts of the way, and the number of the place each begins at. */
	parts: [name: string, first: number][];
	/** Those of them that have a roof over them. */
	roofed: string[];
	/** And those that no sun comes into. */
	deep: string[];
	/** What draws the eyes on some of them: x, y, z. */
	sights: Record<string, V>;
	/** Of each place, how much of the sky's light comes to the eyes, and of the lamps' by night: thousandths. */
	sky: number[];
	lamps: number[];
	/** Of every so many places which groups are seen from there. */
	every: number;
	seen: number[];
	/** Of each part of the way which outsides are gone. */
	gone: number[];
};
export type Island = {
	shapes: Shape[];
	/** Places on the visitor's way, about a metre apart. */
	route: V[];
	along: Along;
	crowns: Crown[];
};

/** The places in a list of them, in metres. */
function placesOf(list: Mesh) {
	const at = list.geometry.getAttribute("position") as BufferAttribute;
	const v = new Vector3();
	return Array.from({ length: at.count }, (_, k): V => {
		v.fromBufferAttribute(at, k).applyMatrix4(list.matrixWorld);
		return [v.x, v.y, v.z];
	});
}

/** What a file holds: it is packed with gzip, unless whoever has sent it says so and the browser has undone it by itself. */
async function unpacked(bytes: ArrayBuffer) {
	const [first, second] = new Uint8Array(bytes);
	if (first !== 0x1f || second !== 0x8b) return bytes;
	return new Response(
		new Response(bytes).body!.pipeThrough(new DecompressionStream("gzip")),
	).arrayBuffer();
}
async function read(bytes: ArrayBuffer) {
	const { scene } = await new GLTFLoader()
		.setMeshoptDecoder(MeshoptDecoder)
		.parseAsync(await unpacked(bytes), "");
	scene.updateMatrixWorld(true);
	return scene;
}
function shapesOf(scene: Object3D) {
	const shapes: Shape[] = [];
	scene.traverse((mesh) => {
		if (!(mesh instanceof Mesh)) return;
		// (three.js takes some signs out of names: what stands behind the stuff is told apart from it.)
		const { stuff, group } = mesh.userData as Partial<Shape>;
		if (stuff === undefined) return;
		if (!stuffs.includes(stuff)) throw new Error(`Nothing is made of ${stuff}`);
		shapes.push({
			stuff,
			group: group ?? "",
			geometry: mesh.geometry,
			matrix: mesh.matrixWorld,
		});
	});
	return shapes;
}

/** Reads the island's file. The caller disposes of its shapes. */
export async function readIsland(bytes: ArrayBuffer): Promise<Island> {
	const scene = await read(bytes);
	const [route, trees] = ["route", "trees"].map((name) => {
		const list = scene.getObjectByName(name);
		if (!(list instanceof Object) || !("geometry" in list))
			throw new Error(`The island has no ${name}`);
		return list as Mesh;
	}) as [Mesh, Mesh];
	const at = placesOf(trees);
	return {
		shapes: shapesOf(scene),
		route: placesOf(route),
		along: route.userData as Along,
		// (Two places to a tree: its foot, and its crown's radius beside there at its height.)
		crowns: Array.from({ length: at.length / 2 }, (_, k) => {
			const [foot, top] = [at[2 * k]!, at[2 * k + 1]!];
			return { foot, high: top[1] - foot[1], radius: top[0] - foot[0] };
		}),
	};
}
/** Reads one of the files that come after it: the street as one sees it from close by, or the abbey's rooms. */
export const readMore = async (bytes: ArrayBuffer) =>
	shapesOf(await read(bytes));

const files = {
	island: new URL("./assets/island.glb.gz?no-inline", import.meta.url),
	street: new URL("./assets/street.glb.gz?no-inline", import.meta.url),
	rooms: new URL("./assets/rooms.glb.gz?no-inline", import.meta.url),
};
async function fetched(name: keyof typeof files, signal: AbortSignal) {
	const answer = await fetch(files[name], { signal });
	if (!answer.ok) throw new Error(`The ${name}: ${answer.status}`);
	const bytes = await answer.arrayBuffer();
	signal.throwIfAborted();
	return bytes;
}
/** Nothing more is fetched or read once `signal` is aborted. */
export const loadIsland = async (signal: AbortSignal) =>
	readIsland(await fetched("island", signal));
export const loadMore = async (name: "street" | "rooms", signal: AbortSignal) =>
	readMore(await fetched(name, signal));
