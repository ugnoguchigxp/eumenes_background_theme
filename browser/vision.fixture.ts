import {
	BufferGeometry,
	Color,
	Float32BufferAttribute,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Points,
	PointsMaterial,
	Scene,
	ShaderMaterial,
	OrthographicCamera,
	WebGLRenderTarget,
	WebGLRenderer,
} from "three";
import { metalLight } from "../src/parts/vision/metal";
import { createVisionPass, depthOf } from "../src/parts/vision/three";
import type { Vision } from "../src/parts/vision/kinds";

const [width, height] = [640, 360];

/**
 * An endless plain seen from high up, painted from two places a hair's breadth apart: the share
 * of the picture that is not the same, for each of the places along x.
 */
function crossings(vision: Exclude<Vision, "none">, places: number[]) {
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	renderer.setSize(width, height, false);
	const scene = new Scene();
	const ground = new Mesh(
		new PlaneGeometry(200_000, 200_000),
		new MeshBasicMaterial({ color: 0x808080 }),
	);
	ground.rotation.x = -Math.PI / 2;
	scene.add(ground);
	const camera = new PerspectiveCamera(50, width / height, 1, 60_000);
	camera.position.y = 900;
	camera.rotation.x = -0.5;
	camera.updateMatrixWorld();
	const source = new WebGLRenderTarget(width, height);
	source.depthTexture = depthOf(width, height);
	renderer.setRenderTarget(source);
	renderer.render(scene, camera);
	const pass = createVisionPass(renderer);
	const seenFrom = (x: number) => {
		const view = { camera, eye: [x, 900, 40], clock: 3 };
		pass.turnTo(vision, true, source, view);
		const made = pass.paint(vision, source, view);
		const pixels = new Uint8Array(width * height * 4);
		renderer.readRenderTargetPixels(made, 0, 0, width, height, pixels);
		return pixels;
	};
	const differences = places.map((x) => {
		const [before, after] = [seenFrom(x - 0.01), seenFrom(x + 0.01)];
		// A step or two of 255 is only rounding.
		const moved = before.filter((v, i) => Math.abs(v - after[i]!) > 2);
		return moved.length / before.length;
	});
	const light = seenFrom(places[0]!).reduce(
		(most, v, i) => (i % 4 === 1 ? Math.max(most, v) : most),
		0,
	);
	const error = renderer.getContext().getError();
	pass.dispose();
	source.dispose();
	renderer.dispose();
	return { differences, light, error };
}

/** How many points of a night sky with nothing but stars in it are light, before and once it is a manga's. */
function starsInInk() {
	const renderer = new WebGLRenderer();
	const scene = new Scene();
	scene.background = new Color(0x08080d);
	const places = Array.from({ length: 60 }, (_, i) => [
		((i % 10) - 4.5) * 9,
		(Math.floor(i / 10) - 2.5) * 7,
		-100,
	]);
	const stars = new BufferGeometry();
	stars.setAttribute("position", new Float32BufferAttribute(places.flat(), 3));
	scene.add(
		new Points(
			stars,
			new PointsMaterial({
				size: 2,
				sizeAttenuation: false,
				depthWrite: false,
			}),
		),
	);
	const camera = new PerspectiveCamera(50, width / height, 0.1, 1000);
	camera.updateMatrixWorld();
	const source = new WebGLRenderTarget(width, height);
	source.depthTexture = depthOf(width, height);
	renderer.setRenderTarget(source);
	renderer.render(scene, camera);
	const lightIn = (target: WebGLRenderTarget) => {
		const pixels = new Uint8Array(width * height * 4);
		renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
		return pixels.filter((v, i) => i % 4 === 1 && v > 100).length;
	};
	const pass = createVisionPass(renderer);
	const result = {
		before: lightIn(source),
		after: lightIn(pass.paint("manga", source, { camera, clock: 0 })),
	};
	pass.dispose();
	source.dispose();
	renderer.dispose();
	return result;
}
/** A strip of the actual GPU response, from -1 to +1 across a narrow light. */
function metalStrip() {
	const renderer = new WebGLRenderer();
	const target = new WebGLRenderTarget(512, 1);
	const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
	const scene = new Scene();
	const geometry = new PlaneGeometry(2, 2);
	const material = new ShaderMaterial({
		vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
		fragmentShader: /* glsl */ `
		${metalLight}
		void main() {
			float x = gl_FragCoord.x / 256.0 - 1.0;
			vec3 ray = normalize(vec3(x,0.0,1.0));
			float sharp = alloyPanel(vec3(0.0),ray,vec2(0.0),vec2(0.09,1.0),0.16*0.16);
			float soft = alloyPanel(vec3(0.0),ray,vec2(0.0),vec2(0.09,1.0),0.40*0.40);
			float a = radians(10.0);
			vec3 v = vec3(0.0,0.0,1.0);
			vec3 r = reflect(-v,vec3(sin(a),0.0,cos(a)));
			// Grazing eye and opposite light, including parallel and back-facing panels.
			vec3 edge = alloyLit(vec3(0.6), vec3(1.0,0.0,0.0), v,0.16,vec3(1.0),-v,vec3(1.0));
			float wrong = alloyPanel(vec3(0.0), vec3(1.0,0.0,0.0),vec2(0.0),vec2(1.0),0.1);
			wrong += alloyPanel(vec3(0.0),-v,vec2(0.0),vec2(1.0),0.1);
			bool ok = !any(isnan(edge)) && !any(isinf(edge)) && wrong == 0.0;
			gl_FragColor = vec4(sharp,soft,atan(r.x,r.z),ok ? 1.0 : 0.0);
		}`,
	});
	scene.add(new Mesh(geometry, material));
	renderer.setRenderTarget(target);
	renderer.render(scene, camera);
	const pixels = new Uint8Array(512 * 4);
	renderer.readRenderTargetPixels(target, 0, 0, 512, 1, pixels);
	function profile(channel: number) {
		const values = pixels.filter((_, i) => i % 4 === channel);
		const peak = Math.max(...values);
		return { peak, width: values.filter((value) => value > peak / 2).length };
	}
	const result = {
		sharp: profile(0),
		soft: profile(1),
		angle: ((pixels[2]! / 255) * 180) / Math.PI,
		finite: pixels[3] === 255,
		error: renderer.getContext().getError(),
	};
	geometry.dispose();
	material.dispose();
	target.dispose();
	renderer.dispose();
	return result;
}

declare global {
	interface Window {
		metalStrip: typeof metalStrip;
		crossings: typeof crossings;
		starsInInk: typeof starsInInk;
	}
}
window.metalStrip = metalStrip;
window.crossings = crossings;
window.starsInInk = starsInInk;
