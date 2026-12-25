import {
	DoubleSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	PlaneGeometry,
	ShaderMaterial,
	Vector4,
	type PerspectiveCamera,
	type Scene,
	type WebGLRenderer,
} from "three";
import type { ShadowMap } from "../../parts/sun-shadows";
import {
	cardCastFragment,
	cardCastVertex,
	cardFragment,
	cardVertex,
	GOES,
} from "../../parts/trees/far-glsl";
import { createTreeKit } from "../../parts/trees/kit";
import type { TreeStock } from "../../parts/trees/stock";
import { montTrees, type Planted } from "./planting";

/** Metres from the eye within which a tree stands there itself, and not its picture; less far, where more than so many would. */
const [WHOLE, LEAST, MANY] = [45, 5, 3] as const;
const UNTIL = WHOLE + GOES + 1;
/** They are listed anew after so many metres, and once one has turned so far: those behind one are left out. */
const [LISTED, TURNED] = [2, 0.2] as const;
/** A crown reaches no further from its trunk than so much of the tree's height. */
const CROWN = 0.6;
/** The season's pictures of the trees change by such steps; so their shadows are drawn anew then. */
const STEPS = 40;

/** The angle between two ways on the ground, in radians. */
const between = (a: number, b: number) =>
	Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/**
 * Where `camera` stands, which way it looks, seen from above, and how far to each side of that it sees, in radians: the more,
 * the more it looks up or down.
 */
export function lookOf(camera: PerspectiveCamera) {
	const e = camera.matrixWorld.elements;
	const steep = Math.min(1, Math.abs(e[9]!));
	const up = Math.tan((camera.fov * Math.PI) / 360);
	return {
		x: camera.position.x,
		z: camera.position.z,
		way: Math.atan2(-e[10]!, -e[8]!),
		wide: Math.atan2(
			up * camera.aspect,
			Math.max(0, Math.sqrt(1 - steep * steep) - up * steep),
		),
	};
}
type Look = ReturnType<typeof lookOf>;
/** Whether the trees are to be listed anew for one who looked like `from` when they were last. */
export const movedOn = (from: Look, now: Look) =>
	Math.hypot(now.x - from.x, now.z - from.z) > LISTED ||
	between(now.way, from.way) + Math.max(0, now.wide - from.wide) > TURNED;
/** Whether a tree `off` metres away may be seen until then. */
export function mayBeSeen(
	{ x, z, way, wide }: Look,
	tree: Pick<Planted, "x" | "z" | "tall">,
	off: number,
) {
	const reach = tree.tall * CROWN + LISTED;
	return (
		off < reach ||
		between(Math.atan2(tree.z - z, tree.x - x), way) <
			wide + TURNED + Math.asin(reach / off)
	);
}

/** The trees on the rock, whole near by and as pictures of themselves further off. What casts their shadows goes into `casters`. */
export function createWoods(
	renderer: WebGLRenderer,
	scene: Scene,
	uniforms: Record<string, { value: unknown }>,
	casters: Scene,
	map: ShadowMap,
	stock: TreeStock,
	trees: readonly Planted[],
) {
	const kit = createTreeKit(scene, renderer, uniforms, stock, {
		woods: map,
		finer: 2,
		until: UNTIL,
		sprigs: 0.15,
		roster: montTrees,
	});
	const quad = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
	const all = new InstancedBufferGeometry();
	all.setAttribute("position", quad.getAttribute("position"));
	all.setIndex(quad.index);
	for (const [name, numbers] of [
		["aAt", trees.flatMap((t) => [t.x, t.y, t.z, t.tall])],
		[
			"aKind",
			trees.flatMap((t) => [
				montTrees.indexOf(t.model),
				t.seed,
				t.shade,
				t.turn,
			]),
		],
	] as const)
		all.setAttribute(
			name,
			new InstancedBufferAttribute(Float32Array.from(numbers), 4),
		);
	all.instanceCount = trees.length;
	const defines = { MODELS: kit.count };
	const nowhere = new Vector4(1e9, 1e9, 1e9, 1e9);
	const whole = { value: WHOLE as number };
	const pictures = new ShaderMaterial({
		uniforms: {
			...uniforms,
			uCardNear: whole,
			uHole: { value: nowhere },
		},
		vertexShader: cardVertex,
		fragmentShader: cardFragment(map),
		alphaToCoverage: true,
		defines,
	});
	const cast = new ShaderMaterial({
		uniforms,
		vertexShader: cardCastVertex,
		fragmentShader: cardCastFragment,
		side: DoubleSide,
		defines,
	});
	for (const [material, into] of [
		[pictures, scene],
		[cast, casters],
	] as const) {
		const mesh = new Mesh(all, material);
		mesh.frustumCulled = false;
		into.add(mesh);
	}
	let listed: Look | undefined;
	let at = Number.NaN;
	return {
		/** Before each picture: the season's leaves, and which trees are so near that they stand there. Returns whether their shadows have changed. */
		ready(
			camera: PerspectiveCamera,
			season: number,
			clock: number,
			still: boolean,
		) {
			const now = Math.round(season * STEPS) / STEPS;
			const turned = now !== at;
			if (turned) kit.season((at = now));
			const look = lookOf(camera);
			if (!listed || movedOn(listed, look)) {
				listed = look;
				const { x, z } = look;
				const off = trees.map((t) => Math.hypot(t.x - x, t.z - z));
				const last = [...off].sort((a, b) => a - b)[MANY] ?? WHOLE;
				whole.value = Math.max(LEAST, Math.min(WHOLE, last - GOES));
				const until = whole.value + GOES + 1 + LISTED;
				const near = trees.filter(
					(t, k) => off[k]! < until && mayBeSeen(look, t, off[k]!),
				);
				kit.plant(
					near.flatMap((t) => [
						t.model,
						t.x,
						t.y,
						t.z,
						t.tall / kit.heightOf(t.model),
						t.turn,
						t.seed,
						t.shade,
					]),
					x,
					z,
					{ about: LISTED },
				);
			}
			kit.paint("", clock, still);
			kit.closeUp(camera);
			return turned;
		},
		dispose() {
			kit.dispose();
			quad.dispose();
			all.dispose();
			pictures.dispose();
			cast.dispose();
		},
	};
}
