import {
	DoubleSide,
	Matrix4,
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
} from "three";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import type { SceneryChoice } from "../src/parts/climate/choice";
import {
	common,
	groundNoise,
	landLight,
	skyAlong,
} from "../src/parts/climate/glsl";
import { createClimateUniforms } from "../src/parts/climate/three";
import { composed, farOf, type Look, looks } from "../src/parts/garden/compose";
import { placeAt, veranda } from "../src/parts/garden/kinds";
import { loadGarden } from "../src/parts/garden/load";
import { createSceneGarden } from "../src/parts/garden/three";
import { mountainKinds } from "../src/parts/mountains";
import { createSceneMountains } from "../src/parts/mountains/three";
import { randomOf } from "../src/parts/random";
import { createHalfSky } from "../src/parts/sky/half";
import { createSceneSky } from "../src/parts/sky/three";
import {
	createSunShadows,
	shadowGlsl,
	type ShadowMap,
} from "../src/parts/sun-shadows";
import { createTreeKit } from "../src/parts/trees/kit";
import { Kind, species } from "../src/parts/trees/species";
import { closeTreeStock } from "../src/parts/trees/stock";
import { createWeather } from "../src/parts/weather/three";

/** The court lies before one who looks along -z, as the rain's shelter wants it. */
const place = placeAt([0, 0, 0], -Math.PI / 2);
const map: ShadowMap = {
	size: 2048,
	half: 19,
	away: 60,
	far: 130,
	soft: 0.05,
	lift: 0.02,
	bias: 0.012,
};
const light = `${common}\n${groundNoise}\n${shadowGlsl(map)}\n${landLight}`;
/** Eyes at a man's height over the boards, 1.1 m from their edge. */
const EYE = veranda.up + 1.6;
const BACK = -1.1;

type View = {
	/** Where one stands along the veranda, which way one looks (0: straight out, more to the right), and how far down. */
	right: number;
	turn: number;
	down: number;
	/** Metres from the veranda's edge, and up, if not at its usual place. */
	away?: number;
	up?: number;
};
type Setting = Pick<SceneryChoice, "time" | "season" | "weather"> & {
	/** The sun stands there, `up` and `round` in degrees (0: over the court's far wall), whatever the time is. */
	sun?: readonly [up: number, round: number];
};
type State = View & Setting & { still?: boolean };

const page = {
	/** `bare`: nothing lies in its sand. */
	async start(size: [number, number], seed: number, look: Look, bare = false) {
		const [w, h] = size;
		const renderer = new WebGLRenderer({ antialias: false });
		renderer.setPixelRatio(1);
		renderer.setSize(w, h, false);
		document.body.append(renderer.domElement);
		const scene = new Scene();
		const camera = new PerspectiveCamera(55, w / h, 0.1, 6000);
		camera.rotation.order = "YXZ";
		const heaven = createSceneSky(renderer);
		const climate = createClimateUniforms();
		const shared: Record<string, { value: any }> = {
			...heaven.map,
			...climate.uniforms,
			uBase: { value: [0, 0] },
			uShadowMap: { value: null },
			uShadowMatrix: { value: new Matrix4() },
			uShadowStrength: { value: 0 },
		};
		const unproject = new Matrix4();
		const mountains = createSceneMountains(
			renderer,
			[{ kind: mountainKinds.range, seed: 41, cells: 512 }],
			() => {},
		);
		// (First those that stand near, of which there are none here, then the far ones.)
		await new Promise<void>((done, failed) => {
			let left = 2;
			mountains.raise(() => --left || done(), failed);
		});
		const sky = createHalfSky(
			renderer,
			heaven,
			new ShaderMaterial({
				uniforms: {
					...shared,
					uUnproject: { value: unproject },
					uHaze: { value: 0 },
					uSnowLine: { value: 9000 },
					...mountains.skyline.uniforms,
					uRidgeSea: { value: 0 },
					uRidgeSide: { value: 1 },
				},
				vertexShader: /* glsl */ `
					uniform mat4 uUnproject;
					varying vec3 vRay;
					varying vec2 vScreen;
					void main() {
						vScreen = position.xy;
						vec4 far = uUnproject * vec4(position.xy, 1.0, 1.0);
						vRay = far.xyz / far.w;
						gl_Position = vec4(position.xy, 0.9999, 1.0);
					}`,
				fragmentShader: /* glsl */ `
					${common}
					varying vec2 vScreen;
					varying vec3 vRay;
					${skyAlong}
					void main() { gl_FragColor = skyAlong(normalize(vRay)); }`,
				side: DoubleSide,
			}),
		);
		scene.add(...sky.meshes);

		// The land without, that the trees stand on.
		const land = new Mesh(
			new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2),
			new ShaderMaterial({
				uniforms: shared,
				vertexShader: /* glsl */ `varying vec3 vAt;
					void main() {
						vAt = position;
						vAt.y = -0.06;
						gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
					}`,
				fragmentShader: /* glsl */ `varying vec3 vAt; ${light}
					void main() {
						vec3 way = cameraPosition - vAt;
						float far = length(way);
						vec3 n = vec3(0.0, 1.0, 0.0);
						vec3 all = litWith(n, shadowAt(vAt, n));
						gl_FragColor = vec4(fogged(weathered(vec3(0.25, 0.28, 0.16) * all, n, way / far, all, 0.9), far, way / far), 1.0);
					}`,
			}),
		);
		scene.add(land);

		const garden = createSceneGarden({
			uniforms: shared,
			light,
			shapes: await loadGarden(),
		});
		const set = looks.findIndex(
			({ theme, fence, bed }) =>
				theme === look.theme && fence === look.fence && bed === look.bed,
		);
		if (set < 0) throw new Error("no such garden");
		const own = composed(set, seed);
		if (bare) Object.assign(own, { groups: [], trees: [], bushes: [] });
		const laid = garden.lay(place, {
			garden: own,
			more: {
				things: own.lanterns.map(({ model, right, away, ground }) => ({
					model,
					at: place(right, ground, away),
					along: [1, 0, 0] as const,
					up: [0, 1, 0] as const,
					moss: 0.5,
					seed: 11,
				})),
			},
		});
		scene.add(laid.group);

		const roster = [Kind.trainedPine, Kind.maple, Kind.cedar, Kind.pine].map(
			(kind) => species.findIndex((s) => s.kind === kind),
		) as [number, number, number, number];
		const [trained, maple, cedar, pine] = roster;
		const stock = await closeTreeStock(roster);
		const kit = createTreeKit(scene, renderer, shared, stock, {
			roster,
			sheds: true,
		});
		const trees = own.trees.flatMap(({ sort, right, away, ground, size }) => [
			{ trained, maple, pine, cedar }[sort],
			...place(right, ground, away),
			size,
			right > 0 ? Math.PI : 0,
			7,
			1,
		]);
		// A low wood behind the garden, that opens towards the hills, and thickets at both ends of the veranda.
		const random = randomOf(seed, 5);
		const stand = (right: number, away: number, tall: number, k: number) => {
			const chance = random();
			const model = chance < 0.5 ? cedar : chance < 0.92 ? pine : maple;
			trees.push(
				model,
				...place(right, -0.1, away),
				(model === cedar ? 0.34 : 0.42) * tall * (0.8 + 0.4 * random()),
				random() * 6.3,
				k * 13,
				0.9 + 0.2 * random(),
			);
		};
		for (let k = 0; k < 90; k++) {
			const right = -50 + (100 * (k + 0.8 * random())) / 90;
			const side = Math.min(1, Math.abs(right - 2) / 16);
			stand(
				right,
				farOf(set) + 2 + 4 * (k % 3) + 3 * random(),
				0.75 + 0.75 * side,
				k,
			);
		}
		for (let k = 0; k < 40; k++)
			stand(
				(k % 2 ? 1 : -1) * (29 + 7 * random()),
				-10 + (19 * (k + random())) / 40,
				0.55,
				90 + k,
			);
		const shadows = createSunShadows(renderer, shared, map);
		for (const mesh of laid.casters) {
			const caster = new Mesh(
				mesh.geometry,
				new ShaderMaterial({
					vertexShader:
						"void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
					fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
					side: DoubleSide,
				}),
			);
			caster.frustumCulled = false;
			shadows.casters.add(caster);
		}
		const weather = createWeather(renderer, false);
		weather.resize(w, h, 1);
		const middle = new Vector3(...place(0, 1, 4));
		const turning = new Matrix4();

		function draw(state: State, clock: number, dt = 0) {
			const day = atmosphere(inputsOf(new Date(2026, 3, 12, 9), state));
			if (state.sun) {
				const [up, round] = state.sun.map((v) => (v * Math.PI) / 180) as [
					number,
					number,
				];
				const [x, y, z] = [
					Math.sin(round) * Math.cos(up),
					Math.sin(up),
					-Math.cos(round) * Math.cos(up),
				];
				Object.assign(day, { sun: [x, y, z] });
			}
			const { right, turn, down, away = BACK, up = EYE } = state;
			camera.position.set(...place(right, up, away));
			camera.rotation.set(-down, -turn, 0);
			camera.updateMatrixWorld();
			turning.extractRotation(camera.matrixWorld);
			unproject.copy(camera.projectionMatrixInverse).premultiply(turning);
			climate.set(day, clock);
			kit.season(day.season);
			kit.plant(trees, camera.position.x, camera.position.z, { about: 2 });
			kit.closeUp(camera);
			kit.blow(day, clock, state.still ?? true);
			kit.paint("", clock, true);
			for (const { mesh, caster } of kit.draws) {
				if (!caster) continue;
				if (!caster.parent) shadows.casters.add(caster);
				caster.position.copy(mesh.position);
			}
			if (shadows.aim(day, middle, new Vector3())) shadows.draw();
			mountains.skyline.come(clock, true);
			sky.render({
				light: day,
				ray: unproject,
				eye: camera.position.toArray(),
				seed: 3,
				clock,
				still: state.still ?? true,
			});
			weather.render(scene, camera, day, clock, {
				origin: camera.position.toArray(),
				velocity: [0, 0, 0],
				speed: 0,
				dt,
				still: state.still ?? true,
				roof: {
					way: [0, -1],
					ahead: veranda.over - away,
					behind: 2,
					left: 1e3,
					right: 1e3,
					up: 2.3,
				},
			});
		}
		const sand = laid.ground.material;
		const gl = renderer.getContext();
		const read = () => {
			const pixels = new Uint8Array(w * h * 4);
			gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
			return pixels;
		};
		Object.assign(window, { gardenDraw: { draw, read, renderer, sand, w, h } });
		return own.groups.map(({ right, away, stones }) => ({
			right,
			away,
			stones: stones.length,
		}));
	},
	shot(state: State) {
		const { draw, renderer } = window.gardenDraw;
		draw(state, 20);
		draw(state, 20);
		return {
			url: renderer.domElement.toDataURL("image/png"),
			error: renderer.getContext().getError(),
		};
	},
	/** Milliseconds a picture takes, each waited for: the middle one of `many`. */
	time(state: State, many: number) {
		const { draw, read } = window.gardenDraw;
		const all: number[] = [];
		for (let k = 0; k < many + 3; k++) {
			const began = performance.now();
			draw(
				{ ...state, right: state.right + k * 0.04, still: false },
				20 + k / 24,
				1 / 24,
			);
			read();
			if (k > 2) all.push(performance.now() - began);
		}
		return all.sort((a, b) => a - b)[many >> 1]!;
	},
	/**
	 * How the raked sand is told apart in a box of the picture, `x0`, `y0`, `x1`, `y1` from its lower left corner, 0 to 1:
	 * how much lighter its ridges are than its troughs, for how light it is, as the light goes up each column.
	 */
	relief(
		state: State,
		[x0, y0, x1, y1]: readonly [number, number, number, number],
	) {
		const { draw, read, w, h } = window.gardenDraw;
		draw(state, 20);
		const pixels = read();
		const shares: number[] = [];
		for (let x = Math.floor(x0 * w); x < x1 * w; x += 3) {
			const column: number[] = [];
			for (let y = Math.floor(y0 * h); y < y1 * h; y++) {
				const at = (y * w + x) * 4;
				column.push(pixels[at]! + pixels[at + 1]! + pixels[at + 2]!);
			}
			const mean = column.reduce((sum, v) => sum + v, 0) / column.length;
			column.sort((a, b) => a - b);
			const part = (share: number) =>
				column[Math.floor((column.length - 1) * share)]!;
			shares.push((part(0.9) - part(0.1)) / mean);
		}
		return shares.sort((a, b) => a - b)[shares.length >> 1]!;
	},
	/**
	 * How a band of the picture flickers over `many` pictures, `step` metres to the right and up from one to the next:
	 * how much the mean of `block` by `block` pixels differs from that of the pictures before and after, in steps of 255. What only
	 * passes by differs little; what comes and goes from one picture to the next differs by all of it.
	 * `band`: from where to where up the picture, 0 to 1. `raw`: the furrows drawn as they are, however fine.
	 */
	flicker(
		state: State,
		many: number,
		[right, up]: readonly [number, number],
		band: readonly [number, number],
		raw = false,
		block = 8,
	) {
		const { draw, read, sand, w, h } = window.gardenDraw;
		const faded = sand.fragmentShader;
		if (raw) {
			sand.fragmentShader = faded.replace(
				"vec4 seen = exp(-",
				"vec4 seen = exp(-0.0 * ",
			);
			if (sand.fragmentShader === faded) throw new Error("not found");
			sand.needsUpdate = true;
		}
		const across = Math.floor(w / block);
		const from = Math.floor((band[0] * h) / block);
		const down = Math.floor((band[1] * h) / block) - from;
		const means: Float32Array[] = [];
		for (let k = 0; k < many; k++) {
			draw(
				{
					...state,
					right: state.right + k * right,
					up: (state.up ?? EYE) + k * up,
				},
				20,
			);
			const pixels = read();
			const mean = new Float32Array(across * down);
			for (let y = 0; y < down * block; y++)
				for (let x = 0; x < across * block; x++) {
					const at = ((y + from * block) * w + x) * 4;
					mean[Math.floor(y / block) * across + Math.floor(x / block)]! +=
						(pixels[at]! + pixels[at + 1]! + pixels[at + 2]!) /
						(3 * block * block);
				}
			means.push(mean);
		}
		sand.fragmentShader = faded;
		sand.needsUpdate = raw;
		const all: number[] = [];
		for (let k = 1; k < many - 1; k++)
			means[k]!.forEach((mean, i) =>
				all.push(Math.abs(mean - (means[k - 1]![i]! + means[k + 1]![i]!) / 2)),
			);
		all.sort((a, b) => a - b);
		const share = (part: number) => all[Math.floor(all.length * part)]!;
		return { usual: share(0.5), most: share(0.95) };
	},
};
type Drawing = {
	draw(state: State, clock: number, dt?: number): void;
	read(): Uint8Array;
	renderer: WebGLRenderer;
	/** What the ground is drawn with. */
	sand: ShaderMaterial;
	w: number;
	h: number;
};
declare global {
	interface Window {
		garden: typeof page;
		gardenDraw: Drawing;
	}
}
window.garden = page;
