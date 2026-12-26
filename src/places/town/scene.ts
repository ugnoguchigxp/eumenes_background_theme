import {
	DataArrayTexture,
	DoubleSide,
	Matrix4,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { skyFragment, skyVertex } from "../../parts/climate/glsl";
import { createClimateUniforms } from "../../parts/climate/three";
import { drawAhead } from "../../parts/compile-ahead";
import type { Side } from "../../parts/town/kinds";
import type { SceneTown } from "../../parts/town/town";
import type { Finish } from "../../parts/post";
import type { PostGrade } from "../../parts/stage-light";
import { createHalfSky } from "../../parts/sky/half";
import { createSceneSky, type SceneSky } from "../../parts/sky/three";
import type { Shone } from "../../parts/sun-shadows";
import type { Look } from "../../parts/vision/kinds";
import type { Roof } from "../../parts/weather/precipitation";
import { createWeather } from "../../parts/weather/three";
import type { Street } from "./street";
import type { Pose } from "../../parts/walking/walker";

/**
 * Degrees from the top of the picture to its bottom: less than in open country, for the boards to
 * crowd one before the other. An upright picture shows as much as there, or its sides were lost.
 */
export const cityFov = (aspect: number) =>
	46 + 9 * Math.min(1, Math.max(0, (1.3 - aspect) / 0.5));
/** Which town the road leads through: what draws it, and how its pictures are finished. */
export type TownView<D extends string> = {
	create(
		renderer: WebGLRenderer,
		heaven: SceneSky,
		road: Street<D>,
	): Omit<SceneTown<D>, "light" | "people"> & {
		/** For whoever comes into it, where somebody can. */
		people?: Shone;
		/** Where it is still reading some of what it draws: kept once that is there. */
		loaded?: Promise<unknown>;
		/** Goes on, a little at a time, with what would take the first picture of a road too long: kept once that is there, or its road is `gone`. */
		ahead?(gone: () => boolean): Promise<unknown>;
		/** What roof is over one at `s`, `keep` metres right of the road's middle, whose eye is `up` over it. */
		roofAt?(s: number, keep: number, up: number): Roof | undefined;
		/** Under a roof of its own: 0 to 1, how much of the sun falls on one who walks there. */
		sunny?: () => number;
		/** The light on one who walks there, where it is not that of the sky: in a house between gardens. */
		on?(light: Atmosphere): Atmosphere;
		/** As a town's; what the weather is out of doors may show under its roof too, and water what `camera` sees in it. */
		light(
			light: Atmosphere,
			clock: number,
			place: Vector3,
			forward: Vector3,
			outdoors: Atmosphere,
			camera: PerspectiveCamera,
		): void;
	};
	finish: Readonly<Finish>;
	/** Degrees from the top of the picture to its bottom, by its width to its height. */
	fov(aspect: number): number;
	/** What the light and the air of the open country come to there, for the sky too and for one who walks there. */
	mood?(light: Atmosphere): Atmosphere;
	/**
	 * It is all under a roof of its own: no sky is drawn over it. What the hour and the weather out
	 * of doors come to for its streets, and for one who walks there.
	 */
	enclosed?: Readonly<
		Record<
			"street" | "figure",
			(light: Atmosphere, sunny?: number) => Atmosphere
		>
	>;
};
/** The scene's origin is moved to the walker after this many metres, so the numbers stay small. */
const REBASE = 1500;

/** A town seen from one of its streets, under the sky and in its weather. */
export function createCityScene<D extends string>(
	renderer: WebGLRenderer,
	first: Street<D>,
	{ create, finish, fov, mood, enclosed }: TownView<D>,
	look?: Readonly<Look>,
) {
	let road = first;
	const scene = new Scene();
	const camera = new PerspectiveCamera(fov(1), 1, 0.2, 1600);
	camera.rotation.order = "YXZ";
	const heaven = createSceneSky(renderer);
	const climate = createClimateUniforms();
	// (No far mountains: the towers stand before them.)
	const nothing = new DataArrayTexture(new Uint8Array(12), 1, 1, 3);
	nothing.needsUpdate = true;
	const skyUniforms = {
		...heaven.map,
		...climate.uniforms,
		uUnproject: { value: new Matrix4() },
		uHaze: { value: 0 },
		uRidgeSea: { value: 1 },
		uRidgeSide: { value: 1 },
		uSkyline: { value: nothing },
		uSkylineShown: { value: 0 },
		uTravel: { value: 0 },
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
	if (!enclosed) scene.add(...sky.meshes);
	const city = create(renderer, heaven, road);
	scene.add(city.group);
	const weather = createWeather(renderer, false, look, finish);

	const base: [number, number] = [0, 0];
	const forward = new Vector3();
	const turning = new Matrix4();
	const ray = skyUniforms.uUnproject.value;
	const roofOver = (s: number, [x, y, z]: Pose["eye"]) => {
		if (!city.roofAt) return;
		const at = road.at(s);
		const keep =
			(z - at.z) * Math.cos(at.heading) - (x - at.x) * Math.sin(at.heading);
		return city.roofAt(s, keep, y - at.y);
	};
	let ready = false;
	let raising = false;
	let disposed = false;
	let stays = false;
	/** How many roads were left before they were ready. */
	let left = 0;
	function draw(
		pose: Pose,
		clock: number,
		outside: Atmosphere,
		still: boolean,
		dt = 0,
		grade?: PostGrade,
	) {
		const light = enclosed?.street(outside) ?? mood?.(outside) ?? outside;
		const { eye, walked } = pose;
		if (Math.hypot(eye[0] - base[0], eye[2] - base[1]) > REBASE) {
			base[0] = Math.round(eye[0] / 100) * 100;
			base[1] = Math.round(eye[2] / 100) * 100;
			city.rebase(...base);
		}
		road.forget(walked);
		camera.position.set(eye[0] - base[0], eye[1], eye[2] - base[1]);
		// three.js looks down −z; the walk's yaw turns from +x towards +z.
		camera.rotation.set(pose.pitch, -pose.yaw - Math.PI / 2, pose.roll);
		camera.updateMatrixWorld();
		camera.getWorldDirection(forward);
		ray
			.copy(camera.projectionMatrixInverse)
			.premultiply(turning.extractRotation(camera.matrixWorld));
		climate.set(light, clock);
		skyUniforms.uHaze.value = light.haze;
		city.keep(walked, [eye[0], eye[2]], still);
		// (The sky's own numbers first: the city is lit by its map.)
		if (!enclosed)
			sky.render({ light, ray, eye, seed: road.seed, clock, still });
		city.light(light, clock, camera.position, forward, outside, camera);
		weather.render(
			scene,
			camera,
			light,
			clock,
			{
				origin: eye,
				velocity: pose.velocity,
				speed: pose.speed,
				dt,
				still,
				tunnel: city.coveredAt(walked),
				clocked: stays,
				roof: roofOver(walked, eye),
			},
			// The boards' signs are only painted on them.
			[0, 0.5],
			grade,
		);
	}
	return {
		people: city.people,
		/** (They count from there until one is far from it.) */
		settle(x: number, z: number) {
			city.rebase(...([base[0], base[1]] = [x, z]));
			stays = true;
		},
		/** Degrees from the top of the picture to its bottom, for one who looks closer than the walk does. */
		lens(degrees: number) {
			camera.fov = degrees;
			camera.updateProjectionMatrix();
		},
		resize(w: number, h: number, pixels: number) {
			const [width, height] = [w, h].map((n) => Math.max(1, Math.round(n)));
			renderer.setPixelRatio(pixels);
			renderer.setSize(width!, height!, false);
			camera.aspect = width! / height!;
			camera.fov = fov(camera.aspect);
			camera.updateProjectionMatrix();
			weather.resize(width!, height!, pixels);
		},
		/** Whether the card has made all it needs to draw the city. */
		get ready() {
			return ready;
		},
		/** Has the card make it, while the page goes on, for a picture in `light` from `first`. */
		raise(
			done: () => void,
			failed: (reason?: unknown) => void,
			light: Atmosphere,
			first: Pose,
		) {
			if (raising) return;
			raising = true;
			const before = left;
			const gone = () => disposed || left !== before;
			const make = async () => {
				if (!gone())
					await drawAhead(renderer, () => draw(first, 0, light, true));
			};
			// (What there is first, while the rest is still read or made.)
			void (async () => {
				await make();
				if (city.loaded) {
					await city.loaded;
					await make();
				}
				if (!gone()) await city.ahead?.(gone);
			})().then(
				() => {
					if (gone()) return;
					ready = true;
					done();
				},
				(error: unknown) => {
					if (!gone()) failed(error);
				},
			);
		},
		/** One picture from `pose`, in `light`, at `clock` seconds; with `still` all of the city is made at once. */
		draw,
		/** The light and the weather on one who walks there, as they are in there. */
		on: (light: Atmosphere) =>
			city.on?.(light) ??
			enclosed?.figure(light, city.sunny?.()) ??
			mood?.(light) ??
			light,
		/** What the walls on the `side` throw on one who walks there. */
		lightAt: (s: number, side: Side) => city.lightAt(s, side),
		/** Lets the old streets go and draws `next` from the next picture on. */
		restart(next: Street<D>) {
			road = next;
			city.along(road);
			if (!city.ahead) return;
			// (It is raised anew.)
			ready = raising = false;
			left++;
		},
		dispose() {
			disposed = true;
			city.dispose();
			sky.dispose();
			weather.dispose();
			nothing.dispose();
		},
	};
}
export type CityScene<D extends string> = ReturnType<typeof createCityScene<D>>;
