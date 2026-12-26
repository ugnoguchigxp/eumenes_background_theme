/**
 * A stage under the open sky, whatever lies on it: its sky, its light and its weather, the trees, the shadows, and those who act,
 * drawn in the order in which they need each other. The land itself, and what stands on it, each stage gives to it.
 */
import {
	type BufferGeometry,
	DoubleSide,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	Scene,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../parts/climate/atmosphere";
import { drawAhead } from "../parts/compile-ahead";
import type { Finish } from "../parts/post";
import type { Shine } from "../parts/shine";
import type { StageCue } from "../parts/stage-light";
import { createSunShadows } from "../parts/sun-shadows";
import { closeTreeStock } from "../parts/trees/stock";
import type { Over } from "../parts/weather/precipitation";
import { createWeather } from "../parts/weather/three";
import type { Hour } from "../play";
import type { Shot } from "../play/registered";
import type { MakeStage, Seen, StageDrawn, Standing } from "../player/drawn";
import { createActors, type Steps, type Surroundings } from "./actors";
import { lightAt, madeOut, type Own, perHour } from "./hours";
import { createOpenLight, type Shared, shadowMap } from "./open-light";
import { createTrees, type Trees } from "./open-trees";
import { createSpotSheet } from "./spot-sheet";

/** Nothing is turned. */
const none: ReadonlyMap<string, number> = new Map();
/** What it is made ready in. */
const FIRST: Hour = { time: "day", weather: "clear" };

/** What a stage puts on its scene, all of it made of what all shaders share. */
export type Land = {
	groundAt(x: number, z: number): number;
	waterAt(x: number, z: number): number;
	bedAt?(x: number, z: number): number;
	/** What throws shadows on it beside the trees and those who act. */
	casts: readonly BufferGeometry[];
	/** What moves while one watches, and throws a shadow where it is. */
	moving?: readonly Mesh[];
	/** Fetches what it is not shown without. */
	ready?(): Promise<void>;
	/** Its trees, asked for once those of their kinds are there. */
	trees(): Trees;
	/** Before the first picture, and whenever the season is another. */
	season?(season: number): void;
	/** Before each picture from `x`, `z`: what is to be seen from there. */
	keep?(x: number, z: number): void;
	/** Once the light of an hour is set: what of it the stage has otherwise, and the lights of its own. */
	light?(day: Atmosphere, second: number): void;
	/** Once the sky is drawn, before the picture: its water. */
	water?(seen: {
		eye: Seen["eye"];
		camera: PerspectiveCamera;
		second: number;
		day: Atmosphere;
		standing: readonly Standing[];
	}): void;
	treads?: StageDrawn["treads"];
	/** Under what stands there it neither rains nor snows. */
	over?: Over;
	/** Before each picture: how far its fixtures are turned, each by its name. */
	turn?(turned: ReadonlyMap<string, number>): void;
	dispose(): void;
};
export type Asked = {
	own: Own;
	finish: Finish;
	/** The middle of the shadows: what stands about those who act, and what throws a shadow there, lies round it. */
	middle: Vector3;
	/** How far one sees, as a part of how far one does out at sea; and to where anything is drawn at all, in metres. */
	clear: number;
	far: number;
	/** How high the grass grows, in metres. */
	grass: number;
	/** Those who act, as this ground has them. */
	surroundings: Omit<Surroundings, "shadow">;
	/** All that is made ready before it is shown. */
	shots: readonly Shot[];
	/** The kinds of its trees. */
	sorts: readonly number[];
	land(on: {
		scene: Scene;
		renderer: WebGLRenderer;
		shared: Shared;
		sky: ReturnType<typeof createOpenLight>["sky"];
		seed: number;
	}): Land;
};

/** The stage; `steps`: how much of its light whoever is on it is given, if not all, to compare. */
export function openStage(
	renderer: WebGLRenderer,
	{ seed }: Parameters<MakeStage>[1],
	steps: Steps,
	asked: Asked,
): StageDrawn {
	/** The light of an hour: `outside` as it is, `day` as it is seen, and on `people`, and `shadowing` as shadows are thrown in it. */
	const lights = perHour((hour: Hour) => {
		const { shade = 0 } = asked.own;
		const { outside, seen, people, least } = lightAt(hour, asked.own);
		// (What is built stands in that shade as people do, and is paler than they are.)
		const day = madeOut(seen, 0, 1.25 * shade);
		// (By day the sun throws them, and once that is down the moon.)
		const shadowing = hour.time === "night" ? { ...day, night: 0 } : day;
		return {
			outside,
			day,
			shadowing,
			people: madeOut(people, least, shade),
		};
	});
	const { middle } = asked;
	const scene = new Scene();
	const camera = new PerspectiveCamera(38, 16 / 9, 0.1, asked.far);
	const light = createOpenLight(renderer, asked);
	const { shared, sky, unproject } = light;
	scene.add(...sky.meshes);
	const land = asked.land({ scene, renderer, shared, sky, seed });
	const { groundAt, waterAt } = land;
	const shadows = createSunShadows(renderer, shared, shadowMap);
	const dark = new MeshBasicMaterial({ side: DoubleSide });
	for (const shape of land.casts) {
		const cast = new Mesh(shape, dark);
		cast.frustumCulled = false;
		shadows.casters.add(cast);
	}
	const moving = (land.moving ?? []).map((mesh) => {
		const cast = new Mesh(mesh.geometry, dark);
		cast.frustumCulled = false;
		shadows.casters.add(cast);
		return { mesh, cast };
	});
	const actors = createActors(
		renderer,
		scene,
		shadows.casters,
		shared,
		steps,
		{ ...asked.surroundings, shadow: shadowMap },
		{ groundAt, waterAt },
	);
	const spotSheet = createSpotSheet(scene, { groundAt });
	const weather = createWeather(renderer, false, undefined, asked.finish);
	let trees: ReturnType<typeof createTrees> | undefined;
	/** The one that the trees and the plants are in. */
	let season: number | undefined;
	let gone = false;
	const origin = new Vector3();
	const turning = new Matrix4();

	function draw(
		{ eye, to, fov }: Seen,
		second: number,
		hour: Hour,
		standing: readonly Standing[] = [],
		turned: ReadonlyMap<string, number> = none,
		shines?: readonly Shine[],
		cue?: StageCue,
	) {
		const { outside, day, shadowing, people } = lights(hour);
		camera.position.set(...eye);
		camera.fov = fov;
		camera.updateProjectionMatrix();
		camera.lookAt(...to);
		camera.updateMatrixWorld();
		turning.extractRotation(camera.matrixWorld);
		unproject.copy(camera.projectionMatrixInverse).premultiply(turning);
		light.set(day, second);
		land.light?.(day, second);
		land.turn?.(turned);
		for (const { mesh, cast } of moving) {
			cast.position.copy(mesh.position);
			cast.quaternion.copy(mesh.quaternion);
		}
		if (season !== day.season && trees) {
			({ season } = day);
			trees.kit.season(season);
			land.season?.(season);
		}
		land.keep?.(eye[0], eye[2]);
		if (trees) {
			trees.keep(eye[0], eye[2], middle);
			trees.kit.closeUp(camera);
			trees.kit.blow({ ...day, always: true }, second);
			trees.kit.paint("", second, false);
			for (const { mesh, caster } of trees.kit.draws) {
				if (!caster) continue;
				if (!caster.parent) shadows.casters.add(caster);
				caster.position.copy(mesh.position);
			}
		}
		actors.update(people, standing, shines, cue?.light);
		spotSheet.lay(cue?.spot);
		if (shadows.aim(shadowing, middle, origin)) shadows.draw();
		sky.render({
			light: outside,
			ray: unproject,
			eye: [...eye],
			seed,
			clock: second,
			// (Else the clouds are drawn a little otherwise each time; they go on with the clock all the same.)
			still: true,
		});
		land.water?.({ eye, camera, second, day, standing });
		weather.render(
			scene,
			camera,
			day,
			second,
			{
				origin: [...eye],
				velocity: [0, 0, 0],
				speed: 0,
				dt: 0,
				still: false,
				clocked: true,
				tunnel: 0,
				...(land.over && { over: land.over }),
			},
			undefined,
			cue?.grade,
		);
	}

	return {
		actors: actors.group,
		air: actors.air,
		groundAt,
		waterAt,
		...(land.bedAt && { bedAt: land.bedAt }),
		...(land.treads && { treads: land.treads }),
		async prepare(progress, hours = []) {
			if (!trees) {
				const stock = await closeTreeStock(asked.sorts);
				if (gone) return;
				trees = createTrees(scene, renderer, shared, stock, land.trees());
			}
			if (gone) return;
			await land.ready?.();
			if (gone) return;
			progress?.(1);
			for (const [index, shot] of asked.shots.entries()) {
				await drawAhead(renderer, () => draw(shot, 0, FIRST));
				if (gone) return;
				progress?.(index + 2);
			}
			for (const hour of hours) {
				if (hour.weather === FIRST.weather) continue;
				await drawAhead(renderer, () => draw(asked.shots[0]!, 0, hour));
				if (gone) return;
			}
		},
		resize(width, height, pixels) {
			renderer.setPixelRatio(pixels);
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
			weather.resize(width, height, pixels);
		},
		draw,
		dispose() {
			gone = true;
			actors.dispose();
			spotSheet.dispose();
			trees?.dispose();
			land.dispose();
			shadows.dispose();
			dark.dispose();
			weather.dispose();
			light.dispose();
		},
	};
}
