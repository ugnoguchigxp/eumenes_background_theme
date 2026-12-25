/**
 * A shallow place in a river, where washing is done, in April: a grassy bank, a path down it to a flat stone, the
 * water, woods and hills. The parts of the house draw it (../../parts); the plan of it that scripts go by is
 * ./plan.ts.
 */
import {
	DoubleSide,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	Scene,
	Vector3,
	type WebGLRenderer,
} from "three";
import {
	type Atmosphere,
	atmosphere,
	inputsOf,
} from "../../parts/climate/atmosphere";
import { drawAhead } from "../../parts/compile-ahead";
import { calm, type Finish } from "../../parts/post";
import { createSunShadows } from "../../parts/sun-shadows";
import { closeTreeStock } from "../../parts/trees/stock";
import { createWeather } from "../../parts/weather/three";
import type { Time } from "../../play";
import type { MakeStage, Seen, StageDrawn, Standing } from "../../player/drawn";
import { createActors, type Steps } from "./actors";
import { sorts } from "./growing";
import { gridOf, standing, WATER } from "./land";
import { createBank, createShared, createTrees } from "./looks";
import { riverBank } from "./plan";
import { shadowMap } from "./shaders";
import { createWater } from "./water";

/** The middle of the land's shadows: what stands about the stone, and what throws a shadow there, lies round it. */
const SHADOWS = new Vector3(0, 0, -5);
/** A day in April. (Of the date only the moon and what grows hang on it.) */
const DAY = new Date(Date.UTC(2026, 3, 12, 3));

/** Where a night stands in the moon's month: just before it is full, so that there is light to act in. */
const MOON = 0.46;
/** So many times more than there is eyes make out at night that have got used to it: of the sky's light, and of the moon's. */
const used = { sky: 3, moon: 3 };

/** Round the stones, and where the bank meets them, it is dark. */
const finish: Finish = {
	...calm,
	shade: { strength: 0.4, wide: 0.5, reach: 30, even: true },
};

/** The light of a time of day: `outside` as it is, `day` as it is seen, and `shadowing` as shadows are thrown in it. */
function lightAt(time: Time) {
	const { month, ...inputs } = inputsOf(DAY, {
		time,
		season: "spring",
		weather: "clear",
	});
	const dark = time === "night";
	const outside = atmosphere({ ...inputs, month: dark ? MOON : month });
	const more = ([r, g, b]: Atmosphere["skyAmbient"]) => {
		const much = 1 + (used.sky - 1) * outside.night;
		return [r * much, g * much, b * much] as Atmosphere["skyAmbient"];
	};
	const day: Atmosphere = {
		...outside,
		skyAmbient: more(outside.skyAmbient),
		groundAmbient: more(outside.groundAmbient),
		sunStrength: outside.sunStrength * (dark ? used.moon : 1),
	};
	// (By day the sun throws them, and once that is down the moon.)
	return { outside, day, shadowing: dark ? { ...day, night: 0 } : day };
}

/** The stage; `steps`: how much of its light whoever is on it is given, if not all, to compare. */
export function riverBankWith(
	renderer: WebGLRenderer,
	{ seed }: Parameters<MakeStage>[1],
	steps: Steps,
): StageDrawn {
	const lights = new Map<Time, ReturnType<typeof lightAt>>();
	const scene = new Scene();
	const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 6000);
	const grid = gridOf();
	const groundAt = standing(grid);
	const light = createShared(renderer);
	const { shared, sky, unproject } = light;
	scene.add(...sky.meshes);
	const bank = createBank(scene, shared, seed, grid, groundAt);
	const water = createWater(scene, shared, grid);
	const shadows = createSunShadows(renderer, shared, shadowMap);
	const dark = new MeshBasicMaterial({ side: DoubleSide });
	for (const shape of bank.casts) {
		const cast = new Mesh(shape, dark);
		cast.frustumCulled = false;
		shadows.casters.add(cast);
	}
	const waterAt = () => WATER;
	const actors = createActors(renderer, scene, shadows.casters, shared, steps, {
		groundAt,
		waterAt,
	});
	const weather = createWeather(renderer, false, undefined, finish);
	let trees: ReturnType<typeof createTrees> | undefined;
	let gone = false;
	const origin = new Vector3();
	const turning = new Matrix4();

	function draw(
		{ eye, to, fov }: Seen,
		second: number,
		time: Time,
		standing?: readonly Standing[],
	) {
		const hour = lights.get(time) ?? lightAt(time);
		lights.set(time, hour);
		const { outside, day, shadowing } = hour;
		camera.position.set(...eye);
		camera.fov = fov;
		camera.updateProjectionMatrix();
		camera.lookAt(...to);
		camera.updateMatrixWorld();
		turning.extractRotation(camera.matrixWorld);
		unproject.copy(camera.projectionMatrixInverse).premultiply(turning);
		light.set(day, second);
		bank.keep(eye[0], eye[2]);
		if (trees) {
			trees.keep(eye[0], eye[2], SHADOWS);
			trees.kit.closeUp(camera);
			trees.kit.blow(day, second);
			trees.kit.paint("", second, false);
			for (const { mesh, caster } of trees.kit.draws) {
				if (!caster) continue;
				if (!caster.parent) shadows.casters.add(caster);
				caster.position.copy(mesh.position);
			}
		}
		actors.update(day, standing);
		if (shadows.aim(shadowing, SHADOWS, origin)) shadows.draw();
		sky.render({
			light: outside,
			ray: unproject,
			eye: [...eye],
			seed,
			clock: second,
			// (Else the clouds are drawn a little otherwise each time; they go on with the clock all the same.)
			still: true,
		});
		water.reflect(renderer, camera, sky.meshes);
		weather.render(scene, camera, day, second, {
			origin: [...eye],
			velocity: [0, 0, 0],
			speed: 0,
			dt: 0,
			still: false,
			tunnel: 0,
		});
	}

	return {
		actors: actors.group,
		groundAt,
		waterAt,
		async prepare() {
			if (!trees) {
				const stock = await closeTreeStock(sorts);
				if (gone) return;
				trees = createTrees(scene, renderer, shared, stock, seed, groundAt);
				const { season } = lightAt("day").day;
				trees.kit.season(season);
				bank.season(season);
			}
			for (const shot of Object.values(riverBank.shots)) {
				await drawAhead(renderer, () => draw(shot, 0, "day"));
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
			trees?.dispose();
			bank.dispose();
			water.dispose();
			shadows.dispose();
			dark.dispose();
			weather.dispose();
			light.dispose();
		},
	};
}

export const createRiverBank: MakeStage = (renderer, asked) =>
	riverBankWith(renderer, asked, { cast: true, shaded: true, lines: true });
