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
		const [before, after] = [seenFrom(x - 1e-4), seenFrom(x + 1e-4)];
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

/**
 * A floor seen from right above, over a line at which the patterns turn back: how much the columns of the picture on
 * both sides of it differ, and how much any two that lie side by side do at the most.
 */
function mirrored(vision: Exclude<Vision, "none">, high: number) {
	const renderer = new WebGLRenderer();
	renderer.setSize(width, height, false);
	const scene = new Scene();
	const floor = new Mesh(
		new PlaneGeometry(50, 50),
		new MeshBasicMaterial({ color: 0x808080 }),
	);
	floor.rotation.x = -Math.PI / 2;
	scene.add(floor);
	const camera = new PerspectiveCamera(40, width / height, 0.1, 100);
	camera.position.y = high;
	camera.rotation.x = -Math.PI / 2;
	camera.updateMatrixWorld();
	const source = new WebGLRenderTarget(width, height);
	source.depthTexture = depthOf(width, height);
	renderer.setRenderTarget(source);
	renderer.render(scene, camera);
	const pass = createVisionPass(renderer);
	const view = { camera, eye: [0.63 * 2048, high, 40], clock: 50 };
	pass.turnTo(vision, true, source, view);
	const pixels = new Uint8Array(width * height * 4);
	renderer.readRenderTargetPixels(
		pass.paint(vision, source, view),
		0,
		0,
		width,
		height,
		pixels,
	);
	const steps = Array.from({ length: width - 1 }, (_, x) => {
		let sum = 0;
		for (let y = 0; y < height; y++)
			sum += Math.abs(
				pixels[(y * width + x) * 4 + 1]! - pixels[(y * width + x + 1) * 4 + 1]!,
			);
		return sum / height;
	});
	const [middle] = steps.splice(width / 2 - 1, 1);
	const error = renderer.getContext().getError();
	pass.dispose();
	source.dispose();
	renderer.dispose();
	return { middle: middle!, most: Math.max(...steps), error };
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

/** Change just the sign. Its reflection belongs directly below it on a level floor. */
function metalReflection() {
	const renderer = new WebGLRenderer();
	const scene = new Scene();
	const floor = new Mesh(
		new PlaneGeometry(50, 50),
		new MeshBasicMaterial({ color: 0x777777 }),
	);
	floor.rotation.x = -Math.PI / 2;
	const sign = new Mesh(new PlaneGeometry(1.35, 1.2), new MeshBasicMaterial());
	sign.position.set(0.95, 1.2, -6);
	scene.add(floor, sign);
	const camera = new PerspectiveCamera(60, width / height, 0.1, 100);
	camera.position.y = 1.2;
	camera.updateMatrixWorld();
	const source = new WebGLRenderTarget(width, height);
	source.depthTexture = depthOf(width, height);
	const pass = createVisionPass(renderer);
	const image = sign.position.clone();
	image.y = -image.y;
	image.project(camera);
	const read = (target: WebGLRenderTarget, x: number) => {
		const pixel = new Uint8Array(4);
		renderer.readRenderTargetPixels(
			target,
			Math.floor(((1 + x) * width) / 2),
			Math.floor(((1 + image.y) * height) / 2),
			1,
			1,
			pixel,
		);
		return Array.from(pixel);
	};
	// Match the luma of the two signs so only the hue distinguishes them.
	const show = (red: number, blue: number) => {
		const green = (0.3 - 0.2126 * red - 0.0722 * blue) / 0.7152;
		sign.material.color.setRGB(red, green, blue);
		renderer.setRenderTarget(source);
		renderer.render(scene, camera);
		const made = pass.paint("metal", source, { camera, clock: 0 });
		return {
			floor: read(source, image.x),
			below: read(made, image.x),
			away: read(made, -image.x),
		};
	};
	const red = show(1, 0.015);
	const blue = show(0.015, 1);
	const again = show(1, 0.015);
	const error = renderer.getContext().getError();
	for (const mesh of [floor, sign]) {
		mesh.geometry.dispose();
		mesh.material.dispose();
	}
	pass.dispose();
	source.dispose();
	renderer.dispose();
	return { red, blue, again, error };
}

declare global {
	interface Window {
		metalReflection: typeof metalReflection;
		metalStrip: typeof metalStrip;
		crossings: typeof crossings;
		mirrored: typeof mirrored;
		starsInInk: typeof starsInInk;
	}
}
window.metalReflection = metalReflection;
window.metalStrip = metalStrip;
window.crossings = crossings;
window.mirrored = mirrored;
window.starsInInk = starsInInk;
