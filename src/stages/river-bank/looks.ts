/** What the bank is drawn with: the parts, the light they share, and all that stands on it. */
import {
	DoubleSide,
	Float32BufferAttribute,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Matrix4,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { skyFragment, skyVertex } from "../../parts/climate/glsl";
import { createNoiseMap } from "../../parts/climate/noise-map";
import { createClimateUniforms } from "../../parts/climate/three";
import { createGrass } from "../../parts/grass/three";
import { createMeadowUniforms } from "../../parts/grass/uniforms";
import { createSceneRocks, geometryOf } from "../../parts/rocks/three";
import { createHalfSky } from "../../parts/sky/half";
import { createSceneSky } from "../../parts/sky/three";
import { cardFragment, cardVertex, GOES } from "../../parts/trees/far-glsl";
import { createTreeKit } from "../../parts/trees/kit";
import type { TreeStock } from "../../parts/trees/stock";
import { plantAt } from "../../parts/undergrowth/kinds";
import { createSceneUndergrowth } from "../../parts/undergrowth/three";
import { createCanopy } from "../../parts/woodland/canopy";
import { createGround } from "./ground";
import { meadowAt, plantsOf, rocksOf, sorts, treesOf } from "./growing";
import type { Grid } from "./land";
import { lightingPlants, shadowMap, weathered, WOODS } from "./shaders";

/** Nearer than this a tree is built whole; further off its picture stands for it. */
const WHOLE = 42;
const UNTIL = WHOLE + GOES + 1;
/** Metres from the middle of the shadows within which a tree may throw one into them. */
const CASTING = 34;
/** The grass is counted from here, whatever it is seen from: it is as good in every shot. It grows so high, in metres. */
const MEADOW = { eye: [-1, 1], forward: [-0.3, -1], high: 0.36 } as const;

type Shared = Record<string, { value: any }>;

/** The values that all shaders here read. */
export function createShared(renderer: WebGLRenderer) {
	const heaven = createSceneSky(renderer);
	const climate = createClimateUniforms();
	const meadow = createMeadowUniforms({ beds: false });
	const shared: Shared = {
		...heaven.map,
		...climate.uniforms,
		...meadow.uniforms,
		uWaves: { value: 0 },
		uBase: { value: [0, 0] },
		uCardNear: { value: WHOLE },
		uShadowMap: { value: null },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
		uFlowering: { value: new Vector3() },
		uSilver: { value: new Vector2() },
		uShaded: { value: 0 },
		uNoiseMap: { value: createNoiseMap() },
		uCanopy: { value: createCanopy() },
	};
	const skyUniforms = {
		...shared,
		uUnproject: { value: new Matrix4() },
		uHaze: { value: 0 },
		uRidgeSea: { value: 0 },
		uRidgeSide: { value: 1 },
		// (No mountains stand beyond the hills.)
		uSkyline: { value: null },
		uSkylineShown: { value: 0 },
		uTravel: { value: new Vector2() },
	};
	const sky = createHalfSky(
		renderer,
		heaven,
		new ShaderMaterial({
			uniforms: skyUniforms,
			vertexShader: skyVertex,
			fragmentShader: skyFragment,
			side: DoubleSide,
		}),
	);
	return {
		shared,
		sky,
		unproject: skyUniforms.uUnproject.value,
		set(day: Atmosphere, clock: number) {
			climate.set(day, clock);
			meadow.set(day);
			// (Grazed and mown, as a bank is that people use; young as it is in April.)
			shared.uGrassHeight!.value = MEADOW.high;
			const [white, violet, yellow] = (
				["white", "violet", "yellow"] as const
			).map((name) => plantAt(name, day.season).flowering);
			shared.uFlowering!.value.set(white, violet, yellow);
			const silver = plantAt("silver", day.season);
			shared.uSilver!.value.set(
				Math.max(silver.flowering, silver.withered),
				silver.height,
			);
			shared.uWaves!.value = day.waves;
			// The air of a river's valley is thicker than out at sea: the hills stand back in it.
			shared.uFogDistance!.value = day.visibility * 0.72;
			skyUniforms.uHaze.value = day.haze;
		},
		dispose() {
			shared.uNoiseMap!.value.dispose();
			shared.uCanopy!.value.dispose();
			meadow.dispose();
			sky.dispose();
		},
	};
}

/** The trees: those within WHOLE metres of the eye are built whole. They have to be in the stock. */
export function createTrees(
	scene: Scene,
	renderer: WebGLRenderer,
	shared: Shared,
	stock: TreeStock,
	seed: number,
	ground: (x: number, z: number) => number,
) {
	const trees = treesOf(seed, ground);
	const kit = createTreeKit(scene, renderer, shared, stock, {
		roster: sorts,
		sheds: true,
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

/** The ground, the rocks and all low plants. */
export function createBank(
	scene: Scene,
	shared: Shared,
	seed: number,
	grid: Grid,
	groundAt: (x: number, z: number) => number,
) {
	const ground = createGround(shared, grid);
	const rocks = createSceneRocks({
		uniforms: shared,
		light: weathered(0.16),
	});
	const lie = rocksOf(seed, groundAt);
	scene.add(...ground.meshes, rocks.place(lie));
	const undergrowth = createSceneUndergrowth({
		uniforms: shared,
		light: lightingPlants,
	});
	const plants = [...plantsOf(seed, groundAt, lie)].map(
		([name, list]) => [name, undergrowth.place(name, list)] as const,
	);
	for (const [, { patches }] of plants)
		scene.add(...patches.map(({ mesh }) => mesh));
	const grass = createGrass({
		uniforms: shared,
		verge: 0.01,
		shadow: shadowMap,
	});
	scene.add(grass.mesh);
	ground.meadow.set(...MEADOW.eye);
	/** What throws shadows on the land beside the trees and the actors. */
	const casts = [geometryOf(lie), ground.stone.geometry] as const;
	return {
		casts,
		season: (season: number) => undergrowth.season(season),
		/** Before each picture from `x`, `z`. */
		keep(x: number, z: number) {
			for (const [name, group] of plants) undergrowth.show(group, name, x, z);
			grass.update({
				...MEADOW,
				base: [0, 0],
				ground: (gx, gz, into) => meadowAt(groundAt, gx, gz, into),
			});
		},
		dispose() {
			casts[0].dispose();
			ground.dispose();
			rocks.dispose();
			for (const [, group] of plants) undergrowth.clear(group);
			undergrowth.dispose();
			grass.dispose();
		},
	};
}
