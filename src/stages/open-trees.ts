/** The trees of a stage under the open sky: those near the eye whole, and the rest as their pictures. */
import {
	Float32BufferAttribute,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	type Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import { cardFragment, cardVertex, GOES } from "../parts/trees/far-glsl";
import { createTreeKit } from "../parts/trees/kit";
import type { TreeStock } from "../parts/trees/stock";
import { type Shared, shadowMap, WHOLE } from "./open-light";

/** So many metres out each tree is there by itself; beyond, the hills show a wood from afar. */
export const WOODS = 165;
const UNTIL = WHOLE + GOES + 1;
/** Metres from the middle of the shadows within which a tree may throw one into them. */
const CASTING = 34;

export type Tree = {
	/** Its kind, by its place in ../parts/trees/species.ts. */
	model: number;
	x: number;
	y: number;
	z: number;
	/** Metres high. */
	tall: number;
	turn: number;
	seed: number;
	shade: number;
};

/** `sorts`: all kinds that are among them. `sheds`: leaves and petals drift down from them. */
export type Trees = {
	list: readonly Tree[];
	sorts: readonly number[];
	sheds: boolean;
};

type Ground = (x: number, z: number) => number;
/** It stands in the ground with all of its foot, on a slope too. */
export const footAt = (ground: Ground, x: number, z: number) =>
	Math.min(
		...[0, 1, 2, 3].map((k) =>
			ground(x + 0.4 * Math.cos(k * 1.57), z + 0.4 * Math.sin(k * 1.57)),
		),
	) - 0.12;

/** The trees: those within WHOLE metres of the eye are built whole. They have to be in the stock. */
export function createTrees(
	scene: Scene,
	renderer: WebGLRenderer,
	shared: Shared,
	stock: TreeStock,
	{ list: trees, sorts, sheds }: Trees,
) {
	const kit = createTreeKit(scene, renderer, shared, stock, {
		roster: sorts,
		sheds,
		woods: shadowMap,
		finer: 2,
		until: UNTIL,
	});
	const cards = new InstancedBufferGeometry();
	cards.setAttribute(
		"position",
		new Float32BufferAttribute(
			[-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
			3,
		),
	);
	cards.setIndex([0, 1, 2, 0, 2, 3]);
	const at = new Float32Array(trees.length * 4);
	const kind = new Float32Array(trees.length * 4);
	trees.forEach(({ model, x, y, z, tall, turn, seed: own, shade }, k) => {
		at.set([x, y, z, tall], k * 4);
		// (The pictures go by the kit's own rows.)
		kind.set([sorts.indexOf(model), own, shade, turn], k * 4);
	});
	cards.setAttribute("aAt", new InstancedBufferAttribute(at, 4));
	cards.setAttribute("aKind", new InstancedBufferAttribute(kind, 4));
	cards.instanceCount = trees.length;
	const material = new ShaderMaterial({
		uniforms: {
			...shared,
			uHole: { value: new Vector4(1, 1, -1, -1) },
			uCardGone: { value: new Vector2(2 * WOODS, 2 * WOODS) },
		},
		vertexShader: cardVertex,
		fragmentShader: cardFragment(shadowMap),
		alphaToCoverage: true,
		defines: { MODELS: kit.count, GONE: "1" },
	});
	const far = new Mesh(cards, material);
	far.frustumCulled = false;
	scene.add(far);
	let listed = "";
	return {
		kit,
		/** Before each picture from `x`, `z`: which trees are whole. (Said anew for another place alone.) */
		keep(x: number, z: number, middle: Vector3) {
			const now = [x, z, middle.x, middle.z].join();
			if (now === listed) return;
			listed = now;
			const seen: number[] = [];
			const unseen: number[] = [];
			for (const { model, x: tx, y, z: tz, tall, ...own } of trees) {
				const whole = Math.hypot(tx - x, tz - z) < UNTIL + 0.5;
				if (!whole && Math.hypot(tx - middle.x, tz - middle.z) > CASTING)
					continue;
				(whole ? seen : unseen).push(
					model,
					tx,
					y,
					tz,
					tall / kit.heightOf(model),
					own.turn,
					own.seed,
					own.shade,
				);
			}
			kit.plant([...seen, ...unseen], x, z, {}, seen.length);
		},
		dispose() {
			kit.dispose();
			cards.dispose();
			material.dispose();
		},
	};
}
