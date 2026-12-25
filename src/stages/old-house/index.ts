/**
 * The earthen floor of an old farmhouse: all of it is worked out here, shapes and looks. What it is built of is in
 * ./house.ts and ./things.ts, drawn with the household's stuffs (../../parts/household) in the light of ./shaders.ts;
 * the plan of it that scripts go by is ./plan.ts.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	Data3DTexture,
	DataTexture,
	DoubleSide,
	FloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	NearestFilter,
	PerspectiveCamera,
	RepeatWrapping,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	Vector3,
	Vector4,
} from "three";
import { randomOf } from "../../algorithms/random";
import { drawAhead, pause } from "../../parts/compile-ahead";
import type { Heap } from "../../parts/household/pile";
import { CUBE, noiseCube } from "../../parts/household/skin-glsl";
import { createSunShadows } from "../../parts/sun-shadows";
import type { Time } from "../../play";
import type { MakeStage, Seen } from "../../player/drawn";
import { createActors } from "../actors";
import { build, fireOf } from "./build";
import { type Light, lightAt } from "./light";
import { oldHouse } from "./plan";
import {
	flameFragment,
	flameVertex,
	peopleGlsl,
	roomFragment,
	roomVertex,
	shadowMap,
	skyFragment,
	skyVertex,
	STANDING,
} from "./shaders";
import { houseTable } from "./stuffs";

/** The middle of the sun's shadows. */
const SHADOWS = new Vector3(0, 0.6, -1.4);
/** How far round itself somebody or something darkens what it stands on, in metres. */
const ROUND = 0.34;

function geometryOf({ position, normal, on, index }: Heap) {
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("aNormal", new BufferAttribute(normal, 4, true));
	geometry.setAttribute("aOn", new BufferAttribute(on, 4));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** The stuffs' table and the noise that their looks are drawn from. */
function textures() {
	const stuffs = houseTable();
	const table = new DataTexture(
		stuffs,
		stuffs.length / 4,
		1,
		RGBAFormat,
		FloatType,
	);
	table.minFilter = table.magFilter = NearestFilter;
	table.needsUpdate = true;
	const noise = new Data3DTexture(
		noiseCube(randomOf(32, 5)) as Uint8Array<ArrayBuffer>,
		CUBE,
		CUBE,
		CUBE,
	);
	noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
	noise.minFilter = LinearMipmapLinearFilter;
	noise.magFilter = LinearFilter;
	noise.generateMipmaps = true;
	noise.needsUpdate = true;
	return { table, noise };
}

/** The values that the house's own shaders read. */
function values() {
	const colour = () => ({ value: new Vector3() });
	const number = () => ({ value: 0 });
	return {
		uStuff: { value: null as DataTexture | null },
		uNoise: { value: null as Data3DTexture | null },
		uShadowMap: { value: null as unknown },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: number(),
		uSunDir: colour(),
		uSunColour: colour(),
		uSunStrength: number(),
		uSkyAmbient: colour(),
		uGroundAmbient: colour(),
		uOpenLight: colour(),
		uBounce: colour(),
		uOutdoors: number(),
		uExposure: number(),
		uFireAt: colour(),
		uFire: colour(),
		uStanding: {
			value: Array.from({ length: STANDING }, () => new Vector4()),
		},
		uCount: number(),
		uUnproject: { value: new Matrix4() },
		uHorizon: colour(),
		uSkyTop: colour(),
		uClock: number(),
		uBurns: number(),
		uGlows: number(),
	};
}

/** How the flames go up and down about 1, at a second. */
const flickering = (second: number) =>
	1 +
	0.09 * Math.sin(second * 7.3) +
	0.06 * Math.sin(second * 13.1 + 1.7) +
	0.04 * Math.sin(second * 23.7 + 0.4);

function set(shared: ReturnType<typeof values>, light: Light, second: number) {
	const { outside } = light;
	shared.uSunDir.value.set(...light.sun);
	shared.uSunColour.value.set(...outside.sunColour);
	shared.uSunStrength.value = light.strength;
	shared.uSkyAmbient.value.set(...outside.skyAmbient).multiplyScalar(2.2);
	shared.uGroundAmbient.value.set(...outside.groundAmbient).multiplyScalar(1.6);
	shared.uOpenLight.value.set(...light.open);
	shared.uBounce.value.set(...light.bounce);
	shared.uExposure.value = light.exposure;
	shared.uOutdoors.value = light.outdoors;
	const flicker = flickering(second);
	shared.uFire.value.set(1.0, 0.46, 0.17).multiplyScalar(light.fire * flicker);
	shared.uHorizon.value.set(...outside.horizon);
	shared.uSkyTop.value.set(...outside.skyTop);
	shared.uClock.value = second % 3600;
	shared.uBurns.value = light.burns * flicker;
	shared.uGlows.value = 0.35 + 0.65 * light.burns;
}

export const createOldHouse: MakeStage = (renderer, { seed }) => {
	const scene = new Scene();
	const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 200);
	const shared = values();
	const fire = fireOf();
	shared.uFireAt.value.set(...fire.at);
	const shadows = createSunShadows(renderer, shared, shadowMap);
	const dark = new MeshBasicMaterial({ side: DoubleSide });
	// (Of the sun's shadow on somebody only a half is taken: under a roof they would else be all of one shade.)
	const onPeople = { value: 0 };
	const fireShown = { value: new Vector3() };
	const actors = createActors(
		renderer,
		scene,
		shadows.casters,
		{ ...shared, uShadowStrength: onPeople },
		{ cast: true, shaded: true, lines: true },
		{
			name: "old-house",
			shadow: shadowMap,
			beyond: 0.9,
			light: {
				glsl: peopleGlsl,
				uniforms: { uFireAt: shared.uFireAt, uFireShown: fireShown },
			},
		},
	);
	const room = new ShaderMaterial({
		uniforms: shared,
		vertexShader: roomVertex,
		fragmentShader: roomFragment,
		side: DoubleSide,
	});
	const sky = new ShaderMaterial({
		uniforms: shared,
		vertexShader: skyVertex,
		fragmentShader: skyFragment,
		depthWrite: false,
		depthTest: false,
	});
	const flame = new ShaderMaterial({
		uniforms: shared,
		vertexShader: flameVertex,
		fragmentShader: flameFragment,
		blending: AdditiveBlending,
		transparent: true,
		depthWrite: false,
		side: DoubleSide,
	});
	const made: { dispose(): void }[] = [room, sky, flame, dark];
	const lights = new Map<Time, Light>();
	const turning = new Matrix4();
	const at = new Vector3();
	const origin = new Vector3();
	let built: Promise<void> | undefined;
	let gone = false;

	async function make() {
		const { table, noise } = textures();
		shared.uStuff.value = table;
		shared.uNoise.value = noise;
		made.push(table, noise);
		await pause();
		const { drawn, casting, flames } = await build(seed, pause);
		if (gone) return;
		for (const heap of drawn) {
			const geometry = geometryOf(heap);
			const mesh = new Mesh(geometry, room);
			mesh.frustumCulled = false;
			scene.add(mesh);
			made.push(geometry);
		}
		for (const heap of casting) {
			const geometry = geometryOf(heap);
			const mesh = new Mesh(geometry, dark);
			mesh.frustumCulled = false;
			shadows.casters.add(mesh);
			made.push(geometry);
		}
		// What is behind everything, drawn before it.
		const behind = new BufferGeometry();
		behind.setAttribute(
			"position",
			new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
		);
		const backdrop = new Mesh(behind, sky);
		backdrop.frustumCulled = false;
		backdrop.renderOrder = -1;
		const burning = new Mesh(flames, flame);
		burning.frustumCulled = false;
		scene.add(backdrop, burning);
		made.push(behind, flames);
	}

	/** Tells the floor where everybody and everything stands. */
	function standing() {
		let count = 0;
		for (const one of actors.group.children) {
			if (!one.visible || count === STANDING) continue;
			at.setFromMatrixPosition(one.matrixWorld);
			shared.uStanding.value[count++]!.set(at.x, at.y, at.z, ROUND);
		}
		shared.uCount.value = count;
	}

	function draw({ eye, to, fov }: Seen, second: number, time: Time) {
		const light = lights.get(time) ?? lightAt(time);
		lights.set(time, light);
		camera.position.set(...eye);
		camera.fov = fov;
		camera.updateProjectionMatrix();
		camera.lookAt(...to);
		camera.updateMatrixWorld();
		turning.extractRotation(camera.matrixWorld);
		shared.uUnproject.value
			.copy(camera.projectionMatrixInverse)
			.premultiply(turning);
		set(shared, light, second);
		actors.update(light.people);
		fireShown.value.copy(shared.uFire.value).multiplyScalar(0.45);
		standing();
		if (shadows.aim(light.shadowing, SHADOWS, origin)) shadows.draw();
		onPeople.value = 0.5 * shared.uShadowStrength.value;
		renderer.render(scene, camera);
	}

	return {
		actors: actors.group,
		groundAt: () => 0,
		// (There is no water here: nothing floats.)
		waterAt: () => 0,
		async prepare() {
			built ??= make();
			await built;
			for (const shot of Object.values(oldHouse.shots)) {
				if (gone) return;
				await drawAhead(renderer, () => draw(shot, 0, "day"));
			}
		},
		resize(width, height, pixels) {
			renderer.setPixelRatio(pixels);
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
		},
		draw,
		dispose() {
			gone = true;
			actors.dispose();
			shadows.dispose();
			for (const it of made) it.dispose();
		},
	};
};
