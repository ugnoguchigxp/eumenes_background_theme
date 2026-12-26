/** One floor in the sun, by itself, where floors are looked at: drawn as ../../src/parts/floors has it, in the light of three.js. */
import {
	BackSide,
	Color,
	DirectionalLight,
	DoubleSide,
	Group,
	Mesh,
	MeshStandardMaterial,
	PCFShadowMap,
	PerspectiveCamera,
	PMREMGenerator,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	WebGLRenderer,
} from "three";
import { BufferAttribute, BufferGeometry } from "three";
import type { V } from "../../src/algorithms/vector";
import {
	floored,
	floorGeometry,
	floorValues,
} from "../../src/parts/floors/three";
import { stuffOf } from "../../src/parts/household/kinds";
import type { Part } from "../../src/things/kit/thing";
import { floor } from "../../src/things/floor";

export type FloorValues = Readonly<Record<string, number | string>>;
export type From = { eye: V; to: V; fov?: number };

/** The sky as a gradient, with houses along the horizon: what is smooth or wet has them in it. */
const skyFragment = /* glsl */ `
varying vec3 vWay;
void main() {
	vec3 d = normalize(vWay);
	vec3 c = mix(vec3(0.62, 0.65, 0.68), vec3(0.24, 0.34, 0.48), pow(clamp(d.y, 0.0, 1.0), 0.55));
	float a = atan(d.x, -d.z) * 2.6;
	float top = 0.12 + 0.24 * fract(sin(floor(a) * 12.9898) * 43758.5453);
	if (d.y < top * step(0.1, fract(a))) c = vec3(0.13, 0.125, 0.13);
	if (d.y < 0.0) c = vec3(0.2, 0.19, 0.175);
	gl_FragColor = vec4(c * 1.25, 1.0);
}`;
function surroundings(renderer: WebGLRenderer) {
	const scene = new Scene();
	const sky = new Mesh(
		new SphereGeometry(10, 48, 32),
		new ShaderMaterial({
			side: BackSide,
			vertexShader:
				"varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
			fragmentShader: skyFragment,
		}),
	);
	scene.add(sky);
	const maker = new PMREMGenerator(renderer);
	const { texture } = maker.fromScene(scene, 0.004);
	maker.dispose();
	return texture;
}

export function createFloorBench(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({
		canvas,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;
	renderer.setClearColor("#8b9096");
	const scene = new Scene();
	scene.environment = surroundings(renderer);
	scene.environmentIntensity = 0.75;
	const camera = new PerspectiveCamera(34, 16 / 9, 0.02, 60);
	const sun = new DirectionalLight("#fff0d8", 2.6);
	sun.position.set(-4.2, 3.4, -2.6);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = 0.004;
	scene.add(sun);
	const shown = new Group();
	scene.add(shown);
	let gone: { dispose(): void }[] = [];
	const clear = () => {
		for (const it of gone) it.dispose();
		gone = [];
		shown.clear();
	};
	const rgb = (name: Part["stuff"]) =>
		stuffOf(name).colour.map((c) => c / 255) as never as V;
	function put({ stuff, shape, laid }: Part) {
		const { rough, metal, thin } = stuffOf(stuff);
		const material = new MeshStandardMaterial({
			roughness: rough,
			metalness: metal ? 1 : 0,
			color: new Color().setRGB(...rgb(stuff), "srgb"),
			...(thin && { side: DoubleSide }),
		});
		let geometry: BufferGeometry;
		if (laid) {
			const values = floorValues(laid.surface, laid.tones.map(rgb));
			floored(material, laid.surface, values.uniforms);
			geometry = floorGeometry(shape);
			gone.push(values);
		} else {
			geometry = new BufferGeometry();
			geometry.setAttribute("position", new BufferAttribute(shape.position, 3));
			geometry.setAttribute("normal", new BufferAttribute(shape.normal, 3));
			geometry.setIndex(new BufferAttribute(shape.index, 1));
		}
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = mesh.receiveShadow = true;
		shown.add(mesh);
		gone.push(geometry, material);
	}
	/** From where all of it is seen, if nothing else is said. */
	let own: From = { eye: [0, 1, 2], to: [0, 0, 0] };
	const look = ({ eye, to, fov = 34 }: From) => {
		camera.position.set(...eye);
		camera.fov = fov;
		camera.lookAt(...to);
		camera.updateProjectionMatrix();
	};
	return {
		renderer,
		make(values: FloorValues, seed = 0) {
			clear();
			const made = floor(values as never, seed);
			made.parts.forEach(put);
			const [wide, high, long] = made.size;
			const far = Math.hypot(wide, long);
			own = {
				eye: [far * 0.5, high + far * 0.68, far * 1.12],
				to: [0, high * 0.35, far * 0.05],
			};
			const half = far * 0.62;
			Object.assign(sun.shadow.camera, {
				left: -half,
				right: half,
				top: half,
				bottom: -half,
			});
			sun.shadow.camera.updateProjectionMatrix();
			return made.size;
		},
		size(wide: number, high: number) {
			renderer.setSize(wide, high, false);
			camera.aspect = wide / high;
		},
		draw(from?: From) {
			look(from ?? own);
			renderer.render(scene, camera);
		},
		/** Milliseconds of the graphics card for a picture: the mean of many, waited for at the end. */
		time(from: From | undefined, many: number) {
			const gl = renderer.getContext();
			const one = new Uint8Array(4);
			const wait = () =>
				gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
			look(from ?? own);
			for (let i = 0; i < 4; i++) renderer.render(scene, camera);
			wait();
			const began = performance.now();
			for (let i = 0; i < many; i++) renderer.render(scene, camera);
			wait();
			return (performance.now() - began) / many;
		},
		dispose: clear,
	};
}
