/** The page that shows the island: runs in the browser (../manhattan.ts builds it into one file). */
import {
	BackSide,
	Color,
	DirectionalLight,
	FogExp2,
	InstancedMesh,
	Mesh,
	NeutralToneMapping,
	PCFShadowMap,
	PerspectiveCamera,
	PMREMGenerator,
	Raycaster,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	Vector2,
	Vector3,
	WebGLRenderer,
} from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { isWithin } from "../../src/algorithms/manhattan";
import { createManhattan } from "../../src/parts/manhattan/three";

const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;

async function bytesOf(id: string) {
	const packed = Uint8Array.from(atob(element(id).textContent.trim()), (c) =>
		c.charCodeAt(0),
	);
	const stream = new Blob([packed])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

const renderer = new WebGLRenderer({
	antialias: true,
	powerPreference: "high-performance",
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = NeutralToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.prepend(renderer.domElement);

const scene = new Scene();
const haze = new Color(0.55, 0.68, 0.8);
scene.fog = new FogExp2(haze, 0.000021);
const toSun = new Vector3(-0.62, 0.62, 0.48).normalize();
/** The sky from its edge to its top, and what lies under it. */
const domeOf = (low: Color, high: Color, below: Color, glow: number) =>
	new Mesh(
		new SphereGeometry(50e3, 48, 24),
		new ShaderMaterial({
			side: BackSide,
			depthWrite: false,
			uniforms: {
				low: { value: low },
				high: { value: high },
				below: { value: below },
				glow: { value: glow },
				toSun: { value: toSun },
			},
			vertexShader: `varying vec3 way;
void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
			fragmentShader: `varying vec3 way;
uniform vec3 low, high, below, toSun;
uniform float glow;
void main() {
	vec3 own = normalize(way);
	vec3 colour = mix(low, high, pow(smoothstep(0.0, 0.8, own.y), 0.7));
	float near = max(dot(own, toSun), 0.0);
	colour += vec3(1.0, 0.86, 0.66) * (0.22 * pow(near, 8.0) + glow * smoothstep(0.9994, 0.9998, near));
	gl_FragColor = vec4(mix(below, colour, smoothstep(-0.12, 0.0, own.y)), 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
		}),
	);
const sky = domeOf(
	haze,
	new Color(0.16, 0.34, 0.64),
	new Color(0.17, 0.2, 0.22),
	6,
);
sky.renderOrder = -4;
// What lights the shade is paler than the sky one sees: walls and streets throw light about too.
const around = new Scene();
around.add(
	domeOf(
		new Color(0.68, 0.72, 0.76),
		new Color(0.36, 0.44, 0.56),
		new Color(0.27, 0.26, 0.24),
		0,
	),
);
const light = new PMREMGenerator(renderer);
scene.environment = light.fromScene(around, 0, 10, 60e3).texture;
scene.environmentIntensity = 0.8;
scene.add(sky);
const sun = new DirectionalLight(new Color(1, 0.9, 0.76), 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(8192, 8192);
scene.add(sun, sun.target);

const camera = new PerspectiveCamera(40, 1, 1, 250e3);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.zoomToCursor = true;
controls.maxPolarAngle = 1.54;
controls.minDistance = 25;
controls.maxDistance = 26e3;

const island = createManhattan(await bytesOf("city"));
scene.add(island.group);

/** Where one looks from, to where, and how wide. */
const views: Record<string, [number[], number[], number]> = {
	whole: [[-9300, 6400, 1200], [900, 0, -2300], 58],
	length: [[-1700, 4300, 14200], [250, 0, 700], 42],
	south: [[-250, 900, 11800], [900, 0, 4200], 38],
	midtown: [[-2300, 850, 3900], [650, 130, 900], 38],
	park: [[-350, 620, 1500], [250, 0, -1900], 50],
	river: [[4600, 420, 3900], [900, 150, 1100], 36],
};
let walking = false;
/** Ends what is left of the last push. */
function halt() {
	controls.enableDamping = false;
	controls.update();
	controls.enableDamping = true;
}
function show(name: string) {
	const [from, to, fov] = views[name]!;
	walking = false;
	halt();
	renderer.toneMappingExposure = 1.25;
	controls.enabled = true;
	camera.fov = fov;
	camera.position.set(from[0]!, from[1]!, from[2]!);
	controls.target.set(to[0]!, to[1]!, to[2]!);
	fit();
	controls.update();
}

/** The nearest place in a road, some way from its edges, and which way one sees farthest along it. */
function roadNear(x: number, z: number) {
	const near = island.city.roads.filter(([outer]) =>
		outer!.some((_, i) =>
			i % 2 ? false : Math.hypot(outer![i]! - x, outer![i + 1]! - z) < 220,
		),
	);
	const holds = (px: number, pz: number) =>
		near.some((rings) => isWithin(rings, px, pz));
	const along = (x: number, z: number) => {
		let [best, far] = [0, 0];
		for (let i = 0; i < 72; i++) {
			const turn = (i / 36) * Math.PI;
			let off = 0;
			while (
				off < 200 &&
				holds(x + Math.sin(turn) * off, z - Math.cos(turn) * off)
			)
				off += 4;
			if (off > far) [best, far] = [turn, off];
		}
		return best;
	};
	for (let r = 0; r < 200; r += 4)
		for (let i = 0; i < Math.max(1, r / 2); i++) {
			const turn = (i / Math.max(1, r / 2)) * Math.PI * 2;
			const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
			if (
				holds(px, pz) &&
				[
					[4, 0],
					[-4, 0],
					[0, 4],
					[0, -4],
				].every(([a, b]) => holds(px + a!, pz + b!))
			)
				return [px, pz, along(px, pz)] as const;
		}
	return [x, z, 0] as const;
}

/** On foot: which way one looks. */
const gaze = { turn: 0, tilt: 0.12 };
const EYES = 1.7;
function stand(x: number, z: number, turn: number) {
	halt();
	walking = true;
	Object.assign(gaze, { turn, tilt: 0.12 });
	// (Down there it is darker: eyes get used to it.)
	renderer.toneMappingExposure = 1.8;
	controls.enabled = false;
	camera.fov = 64;
	camera.position.set(x, island.groundAt(x, z) + EYES, z);
	fit();
}
/** Dots to a point of the screen: fewer once it has turned out too slow. */
let fine = Math.min(devicePixelRatio, 2);
function fit() {
	camera.aspect = innerWidth / innerHeight;
	renderer.setPixelRatio(fine);
	renderer.setSize(innerWidth, innerHeight);
	camera.updateProjectionMatrix();
}

const held = new Set<string>();
// (While Command is held a Mac tells of no key let go.)
window.addEventListener("keydown", ({ key, metaKey, ctrlKey }) =>
	metaKey || ctrlKey ? held.clear() : held.add(key.toLowerCase()),
);
window.addEventListener("keyup", ({ key }) => held.delete(key.toLowerCase()));
addEventListener("blur", () => held.clear());
addEventListener("resize", fit);
renderer.domElement.addEventListener("pointermove", (event) => {
	if (!walking || !event.buttons) return;
	const slow = camera.fov / innerHeight / 57;
	gaze.turn += event.movementX * slow;
	gaze.tilt = Math.max(-1.4, Math.min(1.5, gaze.tilt + event.movementY * slow));
});
// A double click goes there: down to it from above, or to stand there with Shift held.
renderer.domElement.addEventListener("dblclick", (event) => {
	if (walking) return;
	const ray = new Raycaster();
	ray.setFromCamera(
		new Vector2(
			(event.clientX / innerWidth) * 2 - 1,
			1 - (event.clientY / innerHeight) * 2,
		),
		camera,
	);
	// (Trees, tanks and the houses of the other shores are looked through.)
	ray.far = 30e3;
	const [hit] = ray.intersectObjects(
		island.group.children.filter((own) => !(own instanceof InstancedMesh)),
		false,
	);
	if (!hit) return;
	const at = hit.point;
	if (event.shiftKey) return stand(...roadNear(at.x, at.z));
	halt();
	at.y = island.groundAt(at.x, at.z) + 10;
	const off = camera.position.clone().sub(controls.target).multiplyScalar(0.35);
	controls.target.copy(at);
	camera.position.copy(at).add(off);
});
for (const button of document.querySelectorAll<HTMLElement>("[data-view]"))
	button.onclick = () => {
		show(button.dataset.view!);
		button.blur();
	};
element("walk").onclick = () => {
	const { x, z } = walking ? camera.position : controls.target;
	stand(...roadNear(x, z));
	element("walk").blur();
};

/** The sun's shadows reach as far as one sees from near, and over all the island from far away. */
const lit = { x: Infinity, z: 0, reach: 0 };
function shade() {
	const way = camera.getWorldDirection(new Vector3());
	const high = Math.max(20, camera.position.y);
	const off = Math.min(
		walking ? 420 : 9000,
		way.y < -0.02 ? high / -way.y : Infinity,
	);
	const middle = camera.position.clone().addScaledVector(way, off);
	const reach =
		1.3 ** Math.ceil(Math.log(Math.max(500, off * 1.25)) / Math.log(1.3));
	if (
		reach === lit.reach &&
		Math.hypot(middle.x - lit.x, middle.z - lit.z) < reach * 0.12
	)
		return;
	Object.assign(lit, { x: middle.x, z: middle.z, reach });
	const dot = (reach * 2) / sun.shadow.mapSize.x;
	sun.target.position.set(middle.x, 0, middle.z);
	sun.position.copy(sun.target.position).addScaledVector(toSun, 20e3);
	const box = sun.shadow.camera;
	box.left = box.bottom = -reach;
	box.right = box.top = reach;
	box.near = 1000;
	box.far = 40e3;
	box.updateProjectionMatrix();
	sun.shadow.normalBias = dot * 1.1;
	sun.shadow.bias = -0.00004;
	renderer.shadowMap.needsUpdate = true;
}

function step(seconds: number) {
	const ahead =
		Number(held.has("w") || held.has("arrowup")) -
		Number(held.has("s") || held.has("arrowdown"));
	const aside =
		Number(held.has("d") || held.has("arrowright")) -
		Number(held.has("a") || held.has("arrowleft"));
	const fast = held.has("shift") ? 5 : 1;
	if (walking) {
		const way = new Vector3(Math.sin(gaze.turn), 0, -Math.cos(gaze.turn));
		const by = seconds * 9 * fast;
		camera.position.x += (way.x * ahead - way.z * aside) * by;
		camera.position.z += (way.z * ahead + way.x * aside) * by;
		camera.position.y =
			island.groundAt(camera.position.x, camera.position.z) + EYES;
		const flat = Math.cos(gaze.tilt);
		camera.lookAt(
			camera.position.x + way.x * flat,
			camera.position.y + Math.sin(gaze.tilt),
			camera.position.z + way.z * flat,
		);
	} else {
		const way = camera.getWorldDirection(new Vector3()).setY(0).normalize();
		const by = seconds * camera.position.y * 0.8 * fast;
		const move = way
			.clone()
			.multiplyScalar(ahead)
			.add(new Vector3(-way.z, 0, way.x).multiplyScalar(aside))
			.multiplyScalar(by);
		camera.position.add(move);
		controls.target.add(move);
		controls.update();
		camera.position.y = Math.max(
			camera.position.y,
			island.groundAt(camera.position.x, camera.position.z) + 3,
		);
	}
	const near = walking ? 0.3 : Math.max(1, camera.position.y * 0.05);
	if (Math.abs(near / camera.near - 1) > 0.1) {
		camera.near = near;
		camera.updateProjectionMatrix();
	}
	sky.position.set(camera.position.x, 0, camera.position.z);
	shade();
	renderer.render(scene, camera);
}

show("whole");
let last = performance.now();
let mean = 0;
let told = 0;
renderer.setAnimationLoop((now: number) => {
	const seconds = Math.min(0.1, (now - last) / 1000);
	last = now;
	step(seconds);
	mean += (seconds - mean) * 0.05;
	if (now - told < 500) return;
	told = now;
	if (mean > 1 / 28 && fine > 1 && document.hasFocus()) {
		fine = Math.max(1, fine * 0.85);
		fit();
	}
	element("said").textContent =
		`${island.city.buildings.length.toLocaleString()} 棟・毎秒 ${Math.round(1 / mean)} コマ`;
});
element("wait").remove();

/** For pictures: goes there, and tells how long a frame takes with and without new shadows. */
Object.assign(window, {
	look(from: number[] | string, to?: number[], fov = 40) {
		renderer.setAnimationLoop(null);
		if (typeof from === "string") show(from);
		else {
			views.asked = [from, to!, fov];
			show("asked");
		}
		return time();
	},
	walkAt(x: number, z: number, turn: number, tilt: number) {
		renderer.setAnimationLoop(null);
		stand(...roadNear(x, z));
		Object.assign(gaze, { turn, tilt });
		return time();
	},
});
function time() {
	const gl = renderer.getContext();
	const done = () =>
		gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
	const spent = (times: number, before = () => {}) => {
		done();
		const from = performance.now();
		for (let i = 0; i < times; i++) {
			before();
			step(0);
			done();
		}
		return (performance.now() - from) / times;
	};
	spent(3);
	return {
		still: spent(12),
		shadows: spent(4, () => (lit.reach = 0)),
		...renderer.info.render,
	};
}
