/** The snow that lies on a square when it snows, and what its wet ground throws back when it rains. */
import {
	BufferAttribute,
	BufferGeometry,
	DataTexture,
	FloatType,
	HalfFloatType,
	DataUtils,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LinearFilter,
	Matrix4,
	Mesh,
	type Object3D,
	type PerspectiveCamera,
	RGBAFormat,
	type Scene,
	ShaderMaterial,
	type Texture,
	type WebGLRenderer,
} from "three";
import type { GroundPlan, Land } from "../algorithms/grounds";
import { snowOn } from "../algorithms/snow";
import { random } from "../algorithms/value-noise";
import type { Atmosphere } from "../parts/climate/atmosphere";
import type { Over } from "../parts/weather/precipitation";
import { lampsGlsl } from "../parts/grounds/lamps";
import {
	coatFragment,
	coatVertex,
	overheadGlsl,
	splashFragment,
	splashVertex,
} from "../parts/grounds/lying";
import { createMirror } from "./mirror";
import { lighting, type Shared } from "./open-light";
import { HALF, overheadOf, type Walks } from "./open-overhead";
import { puddleMap } from "./open-puddles";
import { createTreads } from "./open-treads";

export const overhead = overheadGlsl(HALF);
/** The wet ground is rough: what it throws back is drawn with so many times fewer texels to a side. */
const COARSER = 4;
/** So many drops are thrown up again at once, at the most. */
const SPLASHES = 1400;
/** Into how small pieces a face is cut that people walk on, in metres; and how near to that it lies. */
const [CUT, WALKED] = [0.24, 0.2] as const;

/** What of a bridge goes up, and has snow of its own. */
type Leaf = { mesh: Mesh; x: number; y: number; z: number };

export function createLying(
	scene: Scene,
	shared: Shared,
	{
		plan,
		walks,
		land,
		town,
		clear,
		leaves,
	}: {
		plan: Pick<GroundPlan, "seed" | "scenery">;
		walks: Walks;
		land: Land;
		town: BufferGeometry;
		/** What of it is of glass. */
		clear?: BufferGeometry;
		leaves: readonly Leaf[];
	},
) {
	const seen = overheadOf(walks, land, town, clear);
	const map = new DataTexture(
		Uint16Array.from(seen.data, (v) => DataUtils.toHalfFloat(v)),
		seen.cells,
		seen.cells,
		RGBAFormat,
		HalfFloatType,
	);
	map.minFilter = map.magFilter = LinearFilter;
	map.needsUpdate = true;
	/** Nothing is thrown back: for while that itself is drawn. */
	const blank = new DataTexture(
		new Float32Array(4),
		1,
		1,
		RGBAFormat,
		FloatType,
	);
	blank.needsUpdate = true;
	/** Where its puddles are: worked out once it rains. */
	const puddled = { value: blank as Texture };
	const treads = createTreads(shared);
	const back = { value: blank as Texture };
	const where = { value: new Matrix4() };
	Object.assign(shared, {
		uOverhead: { value: map },
		uDeep: { value: plan.scenery.snow },
		uPuddles: { value: plan.scenery.puddles },
		uPuddled: puddled,
		uRain: { value: 0 },
		uWetBack: back,
		uWetSeen: where,
	});
	const looks = (stays: { value: number }) =>
		new ShaderMaterial({
			uniforms: Object.assign({ ...shared }, { uStays: stays }),
			vertexShader: coatVertex,
			fragmentShader: coatFragment(lighting, lampsGlsl, overhead),
		});
	const coats: {
		mesh: Mesh<BufferGeometry, ShaderMaterial>;
		stays: { value: number };
	}[] = [];
	/** Made once it snows, as it gets ready for that: many a work has none. */
	function lay() {
		const deep = plan.scenery.snow;
		if (deep <= 0 || coats.length) return;
		const put = (
			geometry: BufferGeometry,
			[x, high, z]: readonly [x: number, y: number, z: number],
			onto: Object3D,
		) => {
			const gone = (px: number, y: number, pz: number) =>
				seen.trodden(px + x, y + high, pz + z);
			const { index, attributes } = geometry;
			const own = snowOn(
				{
					shape: { position: attributes.position!.array, index: index!.array },
					deep,
					kept: (px, y, pz) =>
						(1 - seen.roofed(px + x, y + high, pz + z)) *
						(1 - 0.92 * gone(px, y, pz)),
					cut: (px, y, pz) =>
						Math.abs(px + x) < HALF - 1 &&
						Math.abs(pz + z) < HALF - 1 &&
						(Math.abs(y + high - land.stands(px + x, pz + z)) < WALKED ||
							gone(px, y, pz) > 0)
							? CUT
							: 8,
				},
				plan.seed,
			);
			const shape = new BufferGeometry();
			shape.setAttribute("position", new BufferAttribute(own.position, 3));
			shape.setAttribute("normal", new BufferAttribute(own.normal, 3));
			shape.setAttribute("aLift", new BufferAttribute(own.extra.lift!.data, 3));
			shape.setIndex(new BufferAttribute(own.index, 1));
			const stays = { value: 1 };
			const mesh = new Mesh(shape, looks(stays));
			mesh.frustumCulled = false;
			mesh.renderOrder = 1;
			onto.add(mesh);
			coats.push({ mesh, stays });
		};
		put(town, [0, 0, 0], scene);
		for (const { mesh, x, y, z } of leaves) put(mesh.geometry, [x, y, z], mesh);
	}

	const splashes = splashing(plan.seed, shared);
	scene.add(splashes);
	let mirror: ReturnType<typeof createMirror> | undefined;
	return {
		over: {
			map,
			from: [-HALF, 0, -HALF],
			size: [2 * HALF, 2 * HALF],
		} satisfies Over,
		/** Once the light of an hour is set. */
		set({ rain, cover, wet }: Atmosphere) {
			shared.uRain!.value = rain;
			if (cover > 0) lay();
			for (const { mesh } of coats) mesh.visible = cover > 0;
			splashes.visible = rain > 0.01;
			if (wet > 0.01 && plan.scenery.puddles > 0 && puddled.value === blank)
				puddled.value = puddleMap(plan, land);
			if (wet > 0.05 && cover < 0.5)
				mirror ??= createMirror(scene, { soft: true });
		},
		/** It slides off what is tilted: `much` of a bridge that goes up is open. */
		tilt(much: number) {
			for (const { stays } of coats.slice(1))
				stays.value = Math.max(0, 1 - 4 * much);
		},
		/** Before the picture: what the ground throws back, but for what is `hidden` then. */
		reflect(
			renderer: WebGLRenderer,
			camera: PerspectiveCamera,
			{ wet, cover }: Atmosphere,
			hidden: readonly Object3D[],
			/** What else is drawn before the picture, without any of it. */
			others: () => void,
		) {
			back.value = blank;
			const drawn = mirror && wet > 0.05 && cover < 0.5;
			// (What shines in what shines is not to be seen, and would be worked out for each of them.)
			if (drawn) shared.uWet!.value = 0;
			if (drawn)
				mirror!.draw(renderer, camera, { level: 0, coarser: COARSER }, [
					...hidden,
					splashes,
				]);
			others();
			if (!drawn) return;
			shared.uWet!.value = wet;
			back.value = mirror!.texture;
			where.value.copy(mirror!.seen);
		},
		splashes,
		treads,
		dispose() {
			for (const { mesh } of [...coats, { mesh: splashes }]) {
				mesh.removeFromParent();
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
			mirror?.dispose();
			treads.dispose();
			puddled.value.dispose();
			map.dispose();
			blank.dispose();
		},
	};
}

function splashing(seed: number, shared: Shared) {
	const next = random(seed + 77);
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(
			new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
			3,
		),
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	geometry.setAttribute(
		"aSeed",
		new InstancedBufferAttribute(
			Float32Array.from({ length: SPLASHES * 4 }, next),
			4,
		),
	);
	geometry.instanceCount = SPLASHES;
	const mesh = new Mesh(
		geometry,
		new ShaderMaterial({
			uniforms: shared,
			vertexShader: splashVertex(overhead),
			fragmentShader: splashFragment(lighting, lampsGlsl),
			transparent: true,
			depthWrite: false,
		}),
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = 30;
	mesh.visible = false;
	return mesh;
}
