import {
	type BufferGeometry,
	DataArrayTexture,
	DoubleSide,
	DynamicDrawUsage,
	Float32BufferAttribute,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	LinearFilter,
	LinearMipmapLinearFilter,
	Mesh,
	RGBAFormat,
	ShaderMaterial,
	Uint32BufferAttribute,
	UnsignedByteType,
} from "three";
import { type Cane, type CaneShape, caneShape, SPRAYS } from "./bamboo";
import {
	COARSE,
	leafCastFragment,
	leafCastVertex,
	leafFragment,
	leafVertex,
	stemCastFragment,
	stemCastVertex,
	stemFragment,
	stemVertex,
} from "./bamboo-glsl";
import { SPRAY, sprayPictures } from "./bamboo-pictures";

/** Metres from the eye that canes are drawn within, and throw shadows within. */
const SEEN = 96;
const CASTS = 34;
/** The eye goes no further before they are sorted anew by how far off they are. */
const SORTED = 1.5;

/** Room for so many canes in one draw: more than a grove has within `SEEN`. */
const ROOM = 1600;
const own = { aCane: 4, aBends: 4, aAge: 1 } as const;

function drawnFrom(
	lists: Readonly<Record<string, readonly [values: number[], size: number]>>,
	index: number[],
	shared: BufferGeometry,
) {
	const geometry = new InstancedBufferGeometry();
	for (const [name, [values, size]] of Object.entries(lists))
		geometry.setAttribute(name, new Float32BufferAttribute(values, size));
	geometry.setIndex(new Uint32BufferAttribute(index, 1));
	for (const name of Object.keys(own))
		geometry.setAttribute(name, shared.getAttribute(name));
	geometry.instanceCount = 0;
	return geometry;
}
const stemOf = ({ stem }: CaneShape, shared: BufferGeometry) =>
	drawnFrom(
		{
			position: [stem.position, 3],
			normal: [stem.normal, 3],
			aPart: [stem.part, 3],
		},
		stem.index,
		shared,
	);
const leavesOf = ({ leaves }: CaneShape, shared: BufferGeometry) =>
	drawnFrom(
		{
			position: [leaves.position, 3],
			aCorner: [leaves.corner, 2],
			aDown: [leaves.down, 3],
			aSide: [leaves.side, 3],
			aPart: [leaves.part, 4],
		},
		leaves.index,
		shared,
	);

/**
 * Bamboo for a garden's scene: `group` goes into it, `casters` among what throws shadows. `light` as for the garden's
 * own shaders (./three.ts), with `uniforms` for it. Its places count from the scene's origin, `base` on the land.
 */
export function createBamboo(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: { x: number; y: number };
}) {
	const { light, base } = options;
	const sprays = new DataArrayTexture(sprayPictures(), SPRAY, SPRAY, SPRAYS);
	sprays.format = RGBAFormat;
	sprays.type = UnsignedByteType;
	sprays.minFilter = LinearMipmapLinearFilter;
	sprays.magFilter = LinearFilter;
	sprays.generateMipmaps = true;
	sprays.needsUpdate = true;
	const uniforms = {
		...options.uniforms,
		uCaneSprays: { value: sprays },
		uWind: { value: 0 },
		uPixel: { value: 0.001 },
	};
	const material = (
		vertexShader: string,
		fragmentShader: string,
		leafy: boolean,
	) =>
		new ShaderMaterial({
			uniforms,
			vertexShader,
			fragmentShader,
			...(leafy && { side: DoubleSide }),
		});
	const stems = material(stemVertex, stemFragment(light), false);
	const leaves = material(leafVertex, leafFragment(light), true);
	leaves.alphaToCoverage = true;
	stems.alphaToCoverage = true;
	const stemCaster = material(stemCastVertex, stemCastFragment, true);
	const leafCaster = material(leafCastVertex, leafCastFragment, true);

	const group = new Group();
	/** The canes of one distance: what each is, and all that is drawn from that. */
	const lot = (
		shape: CaneShape,
		materials: readonly [ShaderMaterial, ShaderMaterial],
	) => {
		const shared = new InstancedBufferGeometry();
		for (const [name, size] of Object.entries(own)) {
			const attribute = new InstancedBufferAttribute(
				new Float32Array(ROOM * size),
				size,
			);
			attribute.setUsage(DynamicDrawUsage);
			shared.setAttribute(name, attribute);
		}
		const meshes = [
			new Mesh(stemOf(shape, shared), materials[0]),
			new Mesh(leavesOf(shape, shared), materials[1]),
		];
		for (const mesh of meshes) {
			mesh.frustumCulled = false;
			mesh.visible = false;
		}
		return {
			meshes,
			set(canes: readonly Cane[]) {
				const many = Math.min(ROOM, canes.length);
				const [at, bends, age] = Object.keys(own).map((name) =>
					shared.getAttribute(name),
				) as [
					InstancedBufferAttribute,
					InstancedBufferAttribute,
					InstancedBufferAttribute,
				];
				for (let k = 0; k < many; k++) {
					const { at: foot, size, lean, turn, seed, age: old } = canes[k]!;
					at.setXYZW(k, foot[0] - base.x, foot[1], foot[2] - base.y, size);
					bends.setXYZW(k, lean[0], lean[1], turn, seed);
					age.setX(k, old);
				}
				for (const one of [at, bends, age]) one.needsUpdate = true;
				for (const mesh of meshes) {
					mesh.geometry.instanceCount = many;
					mesh.visible = many > 0;
				}
			},
		};
	};
	const [fine, coarse] = [caneShape(5, true), caneShape(5, false)];
	const near = lot(fine, [stems, leaves]);
	const far = lot(coarse, [stems, leaves]);
	const casts = lot(coarse, [stemCaster, leafCaster]);
	group.add(...near.meshes, ...far.meshes);

	const groves = new Set<readonly Cane[]>();
	let sortedAt: readonly [number, number] | undefined;
	return {
		group,
		casters: casts.meshes,
		/** Has a grove stand there, its canes' places on the land; answers how to take it away. */
		stand(canes: readonly Cane[]) {
			groves.add(canes);
			sortedAt = undefined;
			return () => {
				groves.delete(canes);
				sortedAt = undefined;
			};
		},
		stale() {
			sortedAt = undefined;
		},
		/** Before each picture: where on the land the eye is. */
		keep([x, z]: readonly [number, number]) {
			if (sortedAt && Math.hypot(x - sortedAt[0], z - sortedAt[1]) < SORTED)
				return;
			sortedAt = [x, z];
			const lists: [Cane[], Cane[], Cane[]] = [[], [], []];
			for (const canes of groves)
				for (const one of canes) {
					const off = Math.hypot(one.at[0] - x, one.at[2] - z);
					if (off < CASTS) lists[2].push(one);
					// (Where one is drawn the one way or the other they look alike: ./bamboo-glsl.ts.)
					if (off < COARSE + SORTED) lists[0].push(one);
					else if (off < SEEN) lists[1].push(one);
				}
			near.set(lists[0]);
			far.set(lists[1]);
			casts.set(lists[2]);
		},
		light({ wind }: { wind: number }, pixel: number) {
			// (Given in metres a second.)
			uniforms.uWind.value = Math.min(1, wind / 12);
			uniforms.uPixel.value = pixel;
		},
		/** How many canes are drawn, near by and further off, for tests. */
		get drawn() {
			return [near, far].map(
				({ meshes }) =>
					(meshes[0]!.geometry as InstancedBufferGeometry).instanceCount,
			);
		},
		dispose() {
			groves.clear();
			for (const { meshes } of [near, far, casts])
				for (const mesh of meshes) mesh.geometry.dispose();
			for (const one of [stems, leaves, stemCaster, leafCaster, sprays])
				one.dispose();
		},
	};
}
