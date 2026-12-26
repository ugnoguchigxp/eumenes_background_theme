/**
 * A stage that is a room, open on the side that one looks in from: its shapes and its light are worked out here in
 * the stage's own metres. What is the same for every room is here; what a room is built of, how it is lit and how
 * its stuffs look is said by each (./old-house, ./kitchen).
 */
import {
	BufferAttribute,
	BufferGeometry,
	Data3DTexture,
	DataTexture,
	DoubleSide,
	FloatType,
	Group,
	type IUniform,
	LinearFilter,
	LinearMipmapLinearFilter,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	NearestFilter,
	type Object3D,
	PerspectiveCamera,
	RepeatWrapping,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	Vector3,
} from "three";
import { randomOf } from "../algorithms/random";
import type { Atmosphere } from "../parts/climate/atmosphere";
import { drawAhead, pause } from "../parts/compile-ahead";
import type { Heap } from "../parts/household/pile";
import { CUBE, noiseCube } from "../parts/household/skin-glsl";
import { calm, createBackdropPost, type Finish } from "../parts/post";
import type { Shine } from "../parts/shine";
import type { StageCue } from "../parts/stage-light";
import { createSunShadows, type ShadowMap } from "../parts/sun-shadows";
import { createPrecipitation, roofOver } from "../parts/weather/precipitation";
import type { Hour, StagePlan } from "../play";
import type { MakeStage, Seen, Standing } from "../player/drawn";
import { createActors, type Surroundings } from "./actors";
import type { Top } from "./contact";
import { createSpotSheet } from "./spot-sheet";

type Rgb = readonly [number, number, number];
/** The light in a room and outside it. */
export type RoomLight = {
	outside: Atmosphere;
	/** What throws the shadows: the sun, or the moon at night. */
	shadowing: Atmosphere;
	sun: Rgb;
	strength: number;
	sunColour: Rgb;
	/** What the sky sends in at the openings, and what the room throws back of all that comes in. */
	open: Rgb;
	bounce: Rgb;
	/** How used to the light one's eyes are, and how bright it is out of doors. */
	exposure: number;
	outdoors: number;
	people: Pick<Atmosphere, "sunStrength" | "sunColour" | "skyAmbient">;
};
type Uniforms = Record<string, IUniform>;
/** What a room is built of: what is drawn, what throws shadows, and what one sees through, which is drawn last. */
export type RoomBuilt = {
	drawn: readonly Heap[];
	casting: readonly Heap[];
	clear?: readonly Heap[];
	/** Each with a shader of its own, and what values that reads besides those of the room. */
	laid?: readonly { heap: Heap; fragment: string; values: Uniforms }[];
	/** Seen from within alone, as a ceiling is: one looks down past it from above. */
	lids?: readonly Heap[];
	/** Of the wall that one looks in through: drawn only for an eye from which it is seen, and so not in the way of all others. */
	near?: {
		drawn: readonly Heap[];
		lids: readonly Heap[];
		seenFrom(eye: Seen["eye"]): boolean;
	};
	/** Things with a look of their own. */
	more?: readonly Object3D[];
	dispose?(): void;
};
export type Room<L extends RoomLight> = {
	/** What tells this room's programs from another's. */
	name: string;
	plan: StagePlan;
	/** The sun's map over it, and the middle of that. */
	shadow: ShadowMap;
	middle: Rgb;
	/** The table of its stuffs (../parts/household/kinds.ts). */
	stuffs(): Float32Array;
	/** What it can lie on besides the floor. */
	tops: readonly Top[];
	/** Where no rain falls. */
	dry: Parameters<typeof roofOver>[0];
	/** How its stuffs are drawn, and what is seen past its openings. */
	shaders: {
		room: { vertex: string; fragment: string };
		sky: { vertex: string; fragment: string; afterOpaque?: boolean };
	};
	/** Values of its own for them, which `set` has as they are at a second. */
	own: Uniforms;
	set(light: L, second: number): void;
	/** `turned`: how far each of what is built into the stage is in its second state. */
	light(hour: Hour, turned: ReadonlyMap<string, number>): L;
	/** So much of the sun's shadow on somebody is seen: under a roof they would else be all of one shade. */
	onPeople: number;
	/** `shared`: the values that all of its shaders read. */
	build(seed: number, shared: Uniforms): Promise<RoomBuilt>;
	finish?: Finish;
} & Pick<Surroundings, "beyond" | "floor" | "lamps">;

/** The light is as the room's own shader gives it, which knows of large corners; those of small things come on top. */
const inRoom: Finish = {
	...calm,
	peak: 1,
	glow: 0,
	asDrawn: true,
	shade: { strength: 0.35, wide: 0.3, reach: 45, even: true },
};
/** What it is made ready in. */
const FIRST: Hour = { time: "day", weather: "clear" };
const NONE: ReadonlyMap<string, number> = new Map();

function geometryOf({ position, normal, on, index }: Heap) {
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("aNormal", new BufferAttribute(normal, 4, true));
	geometry.setAttribute("aOn", new BufferAttribute(on, 4));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** The stuffs' table and the noise that their looks are drawn from. */
function textures(stuffs: Float32Array) {
	const table = new DataTexture(
		stuffs as Float32Array<ArrayBuffer>,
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

/** The values that the shaders of every room read. */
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
		uUnproject: { value: new Matrix4() },
		uHorizon: colour(),
		uSkyTop: colour(),
		uClock: number(),
		uWet: number(),
		uCover: number(),
	};
}
function set(
	shared: ReturnType<typeof values>,
	light: RoomLight,
	second: number,
) {
	const { outside } = light;
	shared.uSunDir.value.set(...light.sun);
	shared.uSunColour.value.set(...light.sunColour);
	shared.uSunStrength.value = light.strength;
	shared.uSkyAmbient.value.set(...outside.skyAmbient).multiplyScalar(2.2);
	shared.uGroundAmbient.value.set(...outside.groundAmbient).multiplyScalar(1.6);
	shared.uOpenLight.value.set(...light.open);
	shared.uBounce.value.set(...light.bounce);
	shared.uExposure.value = light.exposure;
	shared.uOutdoors.value = light.outdoors;
	shared.uHorizon.value.set(...outside.horizon);
	shared.uSkyTop.value.set(...outside.skyTop);
	shared.uClock.value = second % 3600;
	shared.uWet.value = outside.wet;
	shared.uCover.value = outside.cover;
}

const groundAt = () => 0;
/** (There is no water in a room: nothing floats.) */
const waterAt = () => 0;

/** `room`: makes another for each stage, with values of its own. */
export const roomStage =
	<L extends RoomLight>(room: () => Room<L>): MakeStage =>
	(renderer, { seed }) => {
		const its = room();
		const { plan, shaders, own } = its;
		const scene = new Scene();
		const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 200);
		const shared = values();
		const uniforms = { ...shared, ...own };
		const shadows = createSunShadows(renderer, shared, its.shadow);
		const dark = new MeshBasicMaterial({ side: DoubleSide });
		const onPeople = { value: 0 };
		const actors = createActors(
			renderer,
			scene,
			shadows.casters,
			{ ...shared, uShadowStrength: onPeople },
			{ cast: true, shaded: true, lines: true },
			{
				name: its.name,
				shadow: its.shadow,
				beyond: its.beyond,
				floor: its.floor,
				...(its.lamps && { lamps: its.lamps }),
			},
			{ groundAt, waterAt, tops: its.tops },
		);
		const spotSheet = createSpotSheet(scene, { groundAt, tops: its.tops });
		const drawnWith = (more: ConstructorParameters<typeof ShaderMaterial>[0]) =>
			new ShaderMaterial({
				uniforms,
				vertexShader: shaders.room.vertex,
				fragmentShader: shaders.room.fragment,
				...more,
			});
		const materials = {
			drawn: drawnWith({ side: DoubleSide }),
			lids: drawnWith({}),
			clear: drawnWith({
				side: DoubleSide,
				transparent: true,
				depthWrite: false,
			}),
		};
		const sky = new ShaderMaterial({
			uniforms,
			vertexShader: shaders.sky.vertex,
			fragmentShader: shaders.sky.fragment,
			depthWrite: false,
			depthTest: !!shaders.sky.afterOpaque,
		});
		const post = createBackdropPost(renderer, undefined, its.finish ?? inRoom);
		const falling = createPrecipitation();
		const made: { dispose(): void }[] = [
			...Object.values(materials),
			sky,
			dark,
			post,
			falling,
		];
		const turning = new Matrix4();
		/** From a place of the room to one of the picture: how deep something is that is not where its face is. */
		const uFloorSeen = { value: new Matrix4() };
		const origin = new Vector3();
		const middle = new Vector3(...its.middle);
		const near = new Group();
		let seenFrom: NonNullable<RoomBuilt["near"]>["seenFrom"] = () => false;
		let built: Promise<void> | undefined;
		let gone = false;

		async function make() {
			const { table, noise } = textures(its.stuffs());
			shared.uStuff.value = table;
			shared.uNoise.value = noise;
			made.push(table, noise);
			await pause();
			const all = await its.build(seed, uniforms);
			made.push({ dispose: () => all.dispose?.() });
			if (gone) return all.dispose?.();
			const put = (
				to: Object3D,
				kind: keyof typeof materials,
				heaps: readonly Heap[] = [],
			) => {
				for (const heap of heaps) {
					if (!heap.index.length) continue;
					const geometry = geometryOf(heap);
					const mesh = new Mesh(geometry, materials[kind]);
					mesh.frustumCulled = false;
					to.add(mesh);
					made.push(geometry);
				}
			};
			for (const kind of ["drawn", "lids", "clear"] as const)
				put(scene, kind, all[kind]);
			for (const kind of ["drawn", "lids"] as const)
				put(near, kind, all.near?.[kind]);
			scene.add(near);
			seenFrom = all.near?.seenFrom ?? seenFrom;
			for (const { heap, fragment, values } of all.laid ?? []) {
				const geometry = geometryOf(heap);
				const material = new ShaderMaterial({
					uniforms: { ...uniforms, ...values, uFloorSeen },
					vertexShader: shaders.room.vertex,
					fragmentShader: fragment,
				});
				const mesh = new Mesh(geometry, material);
				mesh.frustumCulled = false;
				scene.add(mesh);
				made.push(geometry, material);
			}
			for (const heap of all.casting) {
				const geometry = geometryOf(heap);
				const mesh = new Mesh(geometry, dark);
				mesh.frustumCulled = false;
				shadows.casters.add(mesh);
				made.push(geometry);
			}
			// A detailed sky at the far plane only needs shading where the room and the landscape leave a gap.
			const behind = new BufferGeometry();
			behind.setAttribute(
				"position",
				new BufferAttribute(
					new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
					3,
				),
			);
			const backdrop = new Mesh(behind, sky);
			backdrop.frustumCulled = false;
			backdrop.renderOrder = sky.depthTest ? 2 : -1;
			scene.add(backdrop, ...(all.more ?? []));
			made.push(behind);
		}

		function draw(
			{ eye, to, fov }: Seen,
			second: number,
			hour: Hour,
			standing?: readonly Standing[],
			turned = NONE,
			shines?: readonly Shine[],
			cue?: StageCue,
		) {
			const light = its.light(hour, turned);
			camera.position.set(...eye);
			near.visible = seenFrom(eye);
			camera.fov = fov;
			camera.updateProjectionMatrix();
			camera.lookAt(...to);
			camera.updateMatrixWorld();
			turning.extractRotation(camera.matrixWorld);
			shared.uUnproject.value
				.copy(camera.projectionMatrixInverse)
				.premultiply(turning);
			uFloorSeen.value.multiplyMatrices(
				camera.projectionMatrix,
				camera.matrixWorldInverse,
			);
			set(shared, light, second);
			its.set(light, second);
			actors.update(light.people, standing, shines, cue?.light);
			spotSheet.lay(cue?.spot);
			if (shadows.aim(light.shadowing, middle, origin)) shadows.draw();
			onPeople.value = its.onPeople * shared.uShadowStrength.value;
			const show = () => {
				renderer.render(scene, camera);
				falling.render(renderer, camera, light.outside, second, {
					origin: eye,
					velocity: [0, 0, 0],
					speed: 0,
					dt: 0,
					still: false,
					clocked: true,
					roof: roofOver(its.dry, eye),
				});
			};
			post.render(show, {
				bloomStrength: 0,
				bloomThreshold: 1,
				...(cue?.grade && { grade: cue.grade }),
				view: { camera, clock: second },
			});
		}

		return {
			actors: actors.group,
			air: actors.air,
			groundAt,
			waterAt,
			async prepare(progress) {
				built ??= make().catch((reason: unknown) => {
					// (What had to be fetched and did not come may come the next time.)
					built = undefined;
					throw reason;
				});
				await built;
				if (gone) return;
				progress?.(1);
				for (const [index, shot] of Object.values(plan.shots).entries()) {
					await drawAhead(renderer, () => draw(shot, 0, FIRST));
					if (gone) return;
					progress?.(index + 2);
				}
			},
			resize(width, height, pixels) {
				renderer.setPixelRatio(pixels);
				renderer.setSize(width, height, false);
				camera.aspect = width / height;
				post.resize(width, height, pixels);
			},
			draw,
			dispose() {
				gone = true;
				actors.dispose();
				spotSheet.dispose();
				shadows.dispose();
				for (const it of made) it.dispose();
			},
		};
	};
