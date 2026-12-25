import {
	DataArrayTexture,
	DoubleSide,
	Matrix4,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
} from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { skyFragment, skyVertex } from "../../parts/climate/glsl";
import { createClimateUniforms } from "../../parts/climate/three";
import { drawAhead, onlyPrepares } from "../../parts/compile-ahead";
import type { Finish } from "../../parts/post";
import { createHalfSky } from "../../parts/sky/half";
import { createSceneSky } from "../../parts/sky/three";
import { createSunShadows } from "../../parts/sun-shadows";
import type { TreeStock } from "../../parts/trees/stock";
import type { Look } from "../../parts/vision/kinds";
import type { Pose } from "../../parts/walking/walker";
import { createWeather } from "../../parts/weather/three";
import { islandShadowMap } from "./glsl";
import { createIsland, FAR } from "./island";
import type { Island, Shape } from "./load";
import { planted } from "./planting";
import { createSight } from "./sight";
import { tideAt } from "./tide";
import { createWoods } from "./woods";

/** Degrees from the top of the picture to its bottom. */
const FOV = 55;
const finish: Finish = {
	knee: 0.72,
	peak: 0.97,
	halvings: 4,
	glow: 1.2,
	veil: 0.02,
	shade: { strength: 0.5, wide: 0.6, reach: 420, even: true },
};
/** The shadows are drawn anew once the sun has gone so far (the cosine of a twentieth of a degree). */
const STAYS = Math.cos((0.05 * Math.PI) / 180);

export const createMontRenderer = (canvas: HTMLCanvasElement) =>
	new WebGLRenderer({
		canvas,
		// The post pass smooths the edges in its own target; the canvas only takes full-screen passes.
		antialias: false,
		alpha: false,
		powerPreference: "low-power",
	});

/** The island in its bay, under the sky and in the weather. */
export function createMontScene(
	renderer: WebGLRenderer,
	island: Island,
	stock: TreeStock,
	seed: number,
	look?: Readonly<Look>,
) {
	const scene = new Scene();
	const camera = new PerspectiveCamera(FOV, 1, 0.3, FAR * 1.5);
	camera.rotation.order = "YXZ";
	const heaven = createSceneSky(renderer);
	const climate = createClimateUniforms();
	// (No far mountains: the land there is as level as the bay.)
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
	scene.add(...sky.meshes);
	const shared: Record<string, { value: unknown }> = {
		...heaven.map,
		...climate.uniforms,
		uShadowMap: { value: null },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
		uUsed: { value: 1 },
		uTide: { value: 0 },
	};
	const shadows = createSunShadows(renderer, shared, islandShadowMap);
	const shapes = createIsland(island.along, shared, shadows.casters);
	shapes.add(island.shapes)();
	const { group, middle } = shapes;
	scene.add(group);
	const sight = createSight(island.along);
	/** How far the way has been walked, as places on it: metres, but for what they lie apart. */
	const places = [0];
	island.route.slice(1).forEach(([x, , z], k) => {
		const [a, , c] = island.route[k]!;
		places.push(places[k]! + Math.hypot(x - a, z - c));
	});
	const placeAt = (walked: number) => {
		let [low, high] = [0, places.length - 1];
		while (low < high) {
			const between = (low + high + 1) >> 1;
			if (places[between]! <= walked) low = between;
			else high = between - 1;
		}
		return low;
	};
	const woods = createWoods(
		renderer,
		scene,
		shared,
		shadows.casters,
		islandShadowMap,
		stock,
		planted(island.crowns, island.route),
	);
	const weather = createWeather(renderer, false, look, finish);

	const turning = new Matrix4();
	const ray = skyUniforms.uUnproject.value;
	const origin = new Vector3();
	const sun = new Vector3();
	const cast = new Vector3();
	let ready = false;
	/** Whether what casts the shadows has changed while there were none to draw. */
	let again = false;
	let raising = false;
	let disposed = false;
	let last: Parameters<typeof draw> | undefined;

	/** One picture from `pose`, in `light`, at `clock` seconds. */
	function draw(
		pose: Pose,
		clock: number,
		light: Atmosphere,
		still: boolean,
		dt = 0,
	) {
		const { eye } = pose;
		last = [pose, clock, light, still];
		camera.position.set(...eye);
		// three.js looks down −z; the walk's yaw turns from +x towards +z.
		camera.rotation.set(pose.pitch, -pose.yaw - Math.PI / 2, pose.roll);
		camera.updateMatrixWorld();
		ray
			.copy(camera.projectionMatrixInverse)
			.premultiply(turning.extractRotation(camera.matrixWorld));
		climate.set(light, clock);
		const place = placeAt(pose.walked);
		const others = shapes.show(sight.groupsAt(place));
		shapes.nearFirst(camera.position);
		const tide = tideAt(light);
		shared.uTide!.value = tide;
		shapes.flood(tide);
		const [r, g, b] = light.skyAmbient;
		shared.uUsed!.value = sight.used(
			place,
			0.3 * r + 0.6 * g + 0.1 * b,
			light.night * light.lit,
			dt,
			still,
		);
		skyUniforms.uHaze.value = light.haze;
		// (What is out of sight now, or not there by night, is made ready with the rest: one comes to it without a stop.)
		const ahead = onlyPrepares(renderer);
		const shut = sight.shut(place);
		for (const mesh of sky.meshes) mesh.visible = !shut;
		if (!shut || ahead) sky.render({ light, ray, eye, seed, clock, still });
		// (Panes and lamps mirror it in the rooms too.)
		else heaven.update(light.sky);
		const changed = woods.ready(camera, light.season, clock, still);
		sun.set(...light.sun).normalize();
		again ||= changed || others;
		const lit = shadows.aim(light, middle, origin);
		if (ahead) {
			shadows.draw();
			// (Asked for, and not drawn.)
			again = true;
		} else if (lit && (again || sun.dot(cast) < STAYS)) {
			shadows.draw();
			cast.copy(sun);
			again = false;
		}
		weather.render(scene, camera, light, clock, {
			origin: eye,
			velocity: pose.velocity,
			speed: pose.speed,
			dt,
			still,
			tunnel: sight.roof(place),
		});
	}
	return {
		resize(w: number, h: number, pixels: number) {
			const [width, height] = [w, h].map((n) => Math.max(1, Math.round(n))) as [
				number,
				number,
			];
			renderer.setPixelRatio(pixels);
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			weather.resize(width, height, pixels);
		},
		/** Has the card make the street as one passes it, or the abbey's rooms, while the page goes on: they are seen once they are there. */
		async add(more: readonly Shape[]) {
			const shown = shapes.add(more);
			// (No time goes by in it: the eyes do not grow used to anything, and the rain stays where it is.)
			const now = last;
			if (now) await drawAhead(renderer, () => draw(...now));
			if (disposed) return;
			shown();
			// (What has come throws its shadow too.)
			again = true;
		},
		/**
		 * How many of the files that come later one cannot do without there: none out on the bridge, the first, the street, where
		 * its floor is walked on, and the second, the rooms, where the abbey's outside is gone.
		 */
		needs: (walked: number) => sight.needs(placeAt(walked)),
		/** What light there is about one in the last picture. */
		get about() {
			return sight.about;
		},
		/** Whether the card has made all it needs. */
		get ready() {
			return ready;
		},
		/** Has the card make it, while the page goes on, for a picture from `pose` in `light`. */
		raise(
			pose: Pose,
			light: Atmosphere,
			done: () => void,
			failed: (reason: unknown) => void,
		) {
			if (raising) return;
			raising = true;
			drawAhead(renderer, () => draw(pose, 0, light, true)).then(
				() => {
					if (disposed) return;
					ready = true;
					done();
				},
				(error: unknown) => {
					if (!disposed) failed(error);
				},
			);
		},
		draw,
		dispose() {
			disposed = true;
			shapes.dispose();
			woods.dispose();
			shadows.dispose();
			sky.dispose();
			weather.dispose();
			nothing.dispose();
		},
	};
}
export type MontScene = ReturnType<typeof createMontScene>;
