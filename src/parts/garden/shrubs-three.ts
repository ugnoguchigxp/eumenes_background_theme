import {
	DoubleSide,
	DynamicDrawUsage,
	Float32BufferAttribute,
	Frustum,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	Matrix4,
	Mesh,
	type PerspectiveCamera,
	ShaderMaterial,
	Sphere,
	Uint32BufferAttribute,
	Vector3,
} from "three";
import { smooth } from "../vector";
import { dome, type Shrub, shrubSorts, sprigs } from "./shrubs";
import {
	LEAVES,
	leavesFragment,
	leavesVertex,
	shrubCastFragment,
	shrubCastVertex,
	skinFragment,
	skinVertex,
} from "./shrubs-glsl";

/** Metres from the eye that a shrub is drawn with all its skins, with fewer, and at all; and that it throws a shadow. */
const CLOSE = 19;
const SEEN = 84;
const CASTS = 32;
/** Room for so many in one draw. */
const ROOM = 900;
/** How many tips of twigs one has at the most; and how many boughs, further off, what grows wild. */
const SPRIGS = 7000;
const BOUGHS = 190;
const own = { aAt: 4, aSize: 4, aSort: 2 } as const;

/**
 * Shrubs for a garden's scene: `group` goes into it, `casters` among what throws shadows. `light` as for the garden's own
 * shaders (./three.ts), with `uniforms` for it. Their places are the land's; the scene's origin is at `base` on it.
 */
export function createShrubs(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: { x: number; y: number };
}) {
	const { light, base } = options;
	const uniforms = { ...options.uniforms, uBloom: { value: 0 } };
	const material = (vertexShader: string, fragmentShader: string) =>
		new ShaderMaterial({ uniforms, vertexShader, fragmentShader });
	const skins = material(skinVertex, skinFragment(light));
	const [leaves, boughs] = [SPRIGS, BOUGHS].map((many, clumps) => {
		const one = material(leavesVertex, leavesFragment(light));
		one.side = DoubleSide;
		one.defines = { SPRIGS: `${many}.0`, CLUMPS: clumps };
		return one;
	}) as [ShaderMaterial, ShaderMaterial];
	// (Its leaves' edges are as smooth as the picture's own samples make them.)
	for (const one of [skins, leaves, boughs]) one.alphaToCoverage = true;
	const casting = material(shrubCastVertex, shrubCastFragment);
	casting.side = DoubleSide;

	/** Those of one distance: what each is, and all that is drawn from that. */
	const lot = (
		drawn: readonly (readonly [
			{ corner: number[]; leaf?: number[]; index: number[] },
			ShaderMaterial,
		])[],
	) => {
		const lists = Object.entries(own).map(([name, size]) => {
			const one = new InstancedBufferAttribute(
				new Float32Array(ROOM * size),
				size,
			);
			one.setUsage(DynamicDrawUsage);
			return [name, one] as const;
		});
		const meshes = drawn.map(([{ corner, leaf, index }, of]) => {
			const geometry = new InstancedBufferGeometry();
			geometry.setAttribute("position", new Float32BufferAttribute(corner, 3));
			if (leaf)
				geometry.setAttribute("aLeaf", new Float32BufferAttribute(leaf, 4));
			for (const [name, one] of lists) geometry.setAttribute(name, one);
			geometry.setIndex(new Uint32BufferAttribute(index, 1));
			geometry.instanceCount = 0;
			const mesh = new Mesh(geometry, of);
			mesh.frustumCulled = false;
			mesh.visible = false;
			return mesh;
		});
		let many = 0;
		const [at, size, sort] = lists.map(([, one]) => one) as [
			InstancedBufferAttribute,
			InstancedBufferAttribute,
			InstancedBufferAttribute,
		];
		return {
			meshes,
			clear() {
				many = 0;
			},
			add(one: Shrub) {
				if (many === ROOM) return;
				at.setXYZW(
					many,
					one.at[0] - base.x,
					one.at[1],
					one.at[2] - base.y,
					one.turn,
				);
				size.setXYZW(many, one.wide, one.deep, one.high, one.seed % 61);
				sort.setXY(many++, shrubSorts.indexOf(one.sort), one.wild ? 1 : 0);
			},
			done() {
				for (const [, one] of lists) one.needsUpdate = true;
				for (const mesh of meshes) {
					mesh.geometry.instanceCount = many;
					mesh.visible = many > 0;
				}
			},
		};
	};
	const near = lot([[sprigs(SPRIGS), leaves]]);
	const close = lot([[dome(22, 9, [1, 0.72, 0.42, 0]), skins]]);
	/** (All leaves by now: of its skins none but the innermost is left.) */
	const leafy = lot([[dome(22, 9, [0]), skins]]);
	const far = lot([[dome(12, 5, [0.6, 0]), skins]]);
	const rough = lot([
		[dome(12, 5, [0]), skins],
		[sprigs(BOUGHS), boughs],
	]);
	const casts = lot([[dome(12, 5, [0]), casting]]);
	const group = new Group();
	const lots = [near, leafy, close, far, rough, casts];
	group.add(...lots.slice(0, -1).flatMap(({ meshes }) => meshes));

	const stands = new Set<readonly Shrub[]>();
	let under: readonly Shrub[] = [];
	const frustum = new Frustum();
	const seen = new Matrix4();
	const about = new Sphere(new Vector3(), 1);
	return {
		group,
		casters: casts.meshes,
		/** Has these stand there; answers how to take them away. */
		stand(shrubs: readonly Shrub[]) {
			stands.add(shrubs);
			return () => {
				stands.delete(shrubs);
			};
		},
		/** What grows under the wood's trees by now. */
		grow(shrubs: readonly Shrub[]) {
			under = shrubs;
		},
		/** Before each picture from `camera`, in the `season` (../climate/atmosphere.ts). */
		light(season: number, camera: PerspectiveCamera) {
			// (From April to June, not all at once.)
			uniforms.uBloom.value =
				smooth(0.15, 0.55, season) * smooth(1.35, 0.95, season);
			frustum.setFromProjectionMatrix(
				seen.multiplyMatrices(
					camera.projectionMatrix,
					camera.matrixWorldInverse,
				),
			);
			const eye = camera.matrixWorld.elements;
			const [x, z] = [eye[12]! + base.x, eye[14]! + base.y];
			for (const one of lots) one.clear();
			for (const shrubs of [...stands, under])
				for (const one of shrubs) {
					const off = Math.hypot(one.at[0] - x, one.at[2] - z);
					if (off > SEEN) continue;
					if (off < CASTS) casts.add(one);
					about.center.set(
						one.at[0] - base.x,
						one.at[1] + one.high / 2,
						one.at[2] - base.y,
					);
					// (With some to spare: what the water throws back is seen from below it.)
					about.radius = Math.max(one.wide, one.high) + 1;
					if (!frustum.intersectsSphere(about)) continue;
					if (off < LEAVES[1]) near.add(one);
					if (one.wild && off > LEAVES[0]) rough.add(one);
					else {
						const up = eye[13]! - one.at[1] - one.high / 2;
						const all = Math.hypot(off, up) < LEAVES[0];
						(all ? leafy : off < CLOSE ? close : far).add(one);
					}
				}
			for (const one of lots) one.done();
		},
		dispose() {
			stands.clear();
			under = [];
			for (const { meshes } of lots)
				for (const mesh of meshes) mesh.geometry.dispose();
			for (const one of [skins, leaves, boughs, casting]) one.dispose();
		},
	};
}
