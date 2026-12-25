import {
	BufferAttribute,
	BufferGeometry,
	Mesh,
	OrthographicCamera,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
	type Camera,
} from "three";
import {
	arch,
	vault,
	type Mesh as Shape,
	type Vault,
} from "../src/algorithms/vault";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import { defaultSceneryChoice } from "../src/parts/climate/choice";
import { common, groundNoise, landLight } from "../src/parts/climate/glsl";
import { createClimateUniforms } from "../src/parts/climate/three";
import { masonryGlsl } from "../src/parts/masonry/glsl";
import { createSceneSky } from "../src/parts/sky/three";

/** What each surface is made of, at `p` metres over it. */
const surfaces = {
	wall: "aged(ashlar(p, vec2(0.48, 0.21), 0.014, px), p, 1.0, px)",
	web: "ashlar(p, vec2(0.21, 0.135), 0.012, px)",
	rib: "ashlar(p, vec2(0.0, 0.31), 0.008, px)",
	rubble: "aged(rubble(p, px), p, 1.0, px)",
	slate: "aged(roofing(p, 0.0, px), p, 0.4, px)",
	shingle: "aged(roofing(p, 1.0, px), p, 0.4, px)",
	flags: "paving(p, vec2(0.5, 0.35), px)",
	setts: "paving(p, vec2(0.14, 0.11), px)",
} as const;
export type Surface = keyof typeof surfaces;

const [W, H] = [960, 540];
const renderer = new WebGLRenderer({ antialias: false });
const target = new WebGLRenderTarget(W, H, { samples: 4 });
const climate = createClimateUniforms();
const sky = createSceneSky(renderer);
climate.set(
	atmosphere(
		inputsOf(new Date(2026, 3, 10, 11), {
			...defaultSceneryChoice,
			time: "day",
			weather: "fine",
		}),
	),
	0,
);
/** Where the light comes from here: over the viewer's left shoulder, or low along what is looked at. */
const lamp = { value: new Vector3() };
const materials = Object.fromEntries(
	Object.entries(surfaces).map(([name, masonry]) => [
		name,
		new ShaderMaterial({
			uniforms: {
				...climate.uniforms,
				...sky.map,
				uShadowStrength: { value: 0 },
				uLamp: lamp,
			},
			vertexShader: /* glsl */ `
varying vec3 vAt; varying vec3 vN; varying vec2 vUv;
void main() {
	vec4 at = modelMatrix * vec4(position, 1.0);
	vAt = at.xyz;
	vN = mat3(modelMatrix) * normal;
	vUv = uv;
	gl_Position = projectionMatrix * viewMatrix * at;
}`,
			fragmentShader: /* glsl */ `
uniform float uShadowStrength;
${common} ${groundNoise} ${landLight} ${masonryGlsl}
uniform vec3 uLamp;
varying vec3 vAt; varying vec3 vN; varying vec2 vUv;
void main() {
	vec2 p = vUv;
	float px = max(length(dFdx(vAt)), length(dFdy(vAt)));
	Masonry stone = ${masonry};
	vec3 n = normalize(vN);
	n = reliefNormal(n, dFdx(vAt), dFdy(vAt), dFdx(stone.relief), dFdy(stone.relief), 0.9);
	vec3 light = vec3(0.55, 0.57, 0.6) * (0.75 + 0.25 * n.y) + vec3(1.0, 0.95, 0.86) * max(dot(n, uLamp), 0.0);
	gl_FragColor = vec4(pow(stone.colour * light, vec3(1.0 / 2.2)), 1.0);
}`,
		}),
	]),
) as Record<Surface, ShaderMaterial>;

function geometry({ position, normal, uv, index }: Shape, part?: number[]) {
	const made = new BufferGeometry();
	made.setAttribute("position", new BufferAttribute(position, 3));
	made.setAttribute("normal", new BufferAttribute(normal, 3));
	made.setAttribute("uv", new BufferAttribute(uv!, 2));
	made.setIndex(new BufferAttribute(part ? Uint32Array.from(part) : index, 1));
	return made;
}
/** A flat face, `u` and `v` its two sides in metres from the corner `at`. */
function face(at: Vector3, u: Vector3, v: Vector3) {
	const n = new Vector3().crossVectors(u, v).normalize();
	const corners = [
		at,
		at.clone().add(u),
		at.clone().add(u).add(v),
		at.clone().add(v),
	];
	const [a, b] = [u.length(), v.length()];
	return geometry({
		position: Float32Array.from(corners.flatMap((c) => c.toArray())),
		normal: Float32Array.from(corners.flatMap(() => n.toArray())),
		uv: Float32Array.from([0, 0, a, 0, a, b, 0, b]),
		index: Uint32Array.from([0, 1, 2, 0, 2, 3]),
		extra: {},
	});
}

function picture(scene: Scene, camera: Camera) {
	renderer.setRenderTarget(target);
	renderer.setClearColor(0x9aa3a8, 1);
	renderer.render(scene, camera);
	const pixels = new Uint8Array(W * H * 4);
	renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels);
	renderer.setRenderTarget(null);
	return pixels;
}
function shown(scene: Scene, camera: Camera) {
	const pixels = picture(scene, camera);
	const canvas = Object.assign(document.createElement("canvas"), {
		width: W,
		height: H,
	});
	const image = new ImageData(W, H);
	for (let y = 0; y < H; y++)
		image.data.set(
			pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4),
			y * W * 4,
		);
	canvas.getContext("2d")!.putImageData(image, 0, 0);
	return {
		url: canvas.toDataURL("image/webp", 0.9),
		error: renderer.getContext().getError(),
	};
}

/** A wall of it seen straight on, `metres` to the picture's width. */
function flat(surface: Surface, metres: number, shift = 0) {
	const high = (metres * H) / W;
	const scene = new Scene();
	const made = face(
		new Vector3(-metres, -high, 0),
		new Vector3(2 * metres, 0, 0),
		new Vector3(0, 2 * high, 0),
	);
	scene.add(new Mesh(made, materials[surface]));
	const camera = new OrthographicCamera(
		-metres / 2 + shift,
		metres / 2 + shift,
		high / 2,
		-high / 2,
		0.1,
		10,
	);
	camera.position.z = 5;
	camera.updateMatrixWorld();
	return { scene, camera, done: () => made.dispose() };
}

const page = {
	/** Bays of a vault on their ribs and arches, over a paved floor and a wall. */
	hall(
		bay: Vault,
		eye: [number, number, number],
		to: [number, number, number],
	) {
		const [A, B] = bay.size;
		const spring = 3.6;
		const scene = new Scene();
		const made: BufferGeometry[] = [];
		const put = (
			own: BufferGeometry,
			surface: Surface,
			x = 0,
			y = 0,
			z = 0,
			turn = 0,
		) => {
			made.push(own);
			const mesh = new Mesh(own, materials[surface]);
			mesh.position.set(x, y, z);
			mesh.rotation.y = turn;
			scene.add(mesh);
		};
		const whole = vault(bay, 1);
		const of = (wanted: (part: number) => boolean) =>
			geometry(
				whole,
				[...whole.index].filter((_, i) =>
					wanted(whole.extra.part!.data[whole.index[i - (i % 3)]!]!),
				),
			);
		const [web, ribs] = [of((part) => part === 0), of((part) => part > 0)];
		const { sides = [bay.rise, bay.rise] } = bay;
		const moulding = bay.kind === "ribbed" ? "roll" : "plain";
		const [over, beside] = [0, 1].map((k) =>
			geometry(
				arch({
					span: bay.size[k]!,
					rise: sides[k]!,
					wide: 0.42,
					deep: 0.3,
					moulding,
				}),
			),
		) as [BufferGeometry, BufferGeometry];
		for (let i = 0; i < 4; i++)
			for (let k = 0; k < 2; k++) {
				const [x, z] = [(i + 0.5) * A, (k + 0.5) * B];
				put(web, "web", x, spring, z);
				if (ribs.index!.count) put(ribs, "rib", x, spring, z);
			}
		for (let i = 0; i < 4; i++)
			for (let k = 0; k <= 2; k++)
				put(over, "rib", (i + 0.5) * A, spring, k * B);
		// (A barrel runs on over them: it stands on no arch along its sides.)
		for (let i = 0; i <= 4 && bay.kind !== "barrel"; i++)
			for (let k = 0; k < 2; k++)
				put(beside, "rib", i * A, spring, (k + 0.5) * B, Math.PI / 2);
		const shaft = (r: number, low: number, high: number) => {
			const N = 20;
			const at: number[] = [];
			const normal: number[] = [];
			const uv: number[] = [];
			const index: number[] = [];
			for (let i = 0; i <= N; i++)
				for (const y of [low, high]) {
					const a = (2 * Math.PI * i) / N;
					at.push(r * Math.cos(a), y, r * Math.sin(a));
					normal.push(Math.cos(a), 0, Math.sin(a));
					uv.push(a * r, y);
				}
			for (let i = 0; i < N; i++)
				index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
			return geometry({
				position: Float32Array.from(at),
				normal: Float32Array.from(normal),
				uv: Float32Array.from(uv),
				index: Uint32Array.from(index),
				extra: {},
			});
		};
		const [thin, thick] = [
			shaft(0.33, 0, spring),
			shaft(0.46, spring - 0.35, spring),
		];
		for (let i = 0; i <= 4; i++)
			for (let k = 0; k <= 2; k++) {
				put(thin, "rib", i * A, 0, k * B);
				put(thick, "rib", i * A, 0, k * B);
			}
		put(
			face(
				new Vector3(0, 0, 2 * B),
				new Vector3(4 * A, 0, 0),
				new Vector3(0, 0, -2 * B),
			),
			"flags",
		);
		put(
			face(
				new Vector3(0, 0, -0.25),
				new Vector3(4 * A, 0, 0),
				new Vector3(0, spring + bay.rise, 0),
			),
			"wall",
		);
		put(
			face(
				new Vector3(0, 0, 2 * B),
				new Vector3(0, 0, -2 * B),
				new Vector3(0, spring + bay.rise, 0),
			),
			"wall",
		);
		const camera = new PerspectiveCamera(62, W / H, 0.05, 200);
		camera.position.set(...eye);
		camera.lookAt(...to);
		camera.updateMatrixWorld();
		lamp.value.set(0.55, -0.35, 0.6).normalize();
		const out = shown(scene, camera);
		for (const own of new Set([...made, beside])) own.dispose();
		return out;
	},
	flat(surface: Surface, metres: number) {
		lamp.value.set(-0.62, 0.55, 0.42).normalize();
		const { scene, camera, done } = flat(surface, metres);
		const out = shown(scene, camera);
		done();
		return out;
	},
	/** A street or a roof that goes off into the distance. */
	along(surface: Surface, slope: number) {
		lamp.value.set(-0.5, 0.75, -0.2).normalize();
		const scene = new Scene();
		const made = face(
			new Vector3(-30, 0, 0),
			new Vector3(60, 0, 0),
			new Vector3(0, 80 * slope, -80),
		);
		scene.add(new Mesh(made, materials[surface]));
		const camera = new PerspectiveCamera(55, W / H, 0.05, 300);
		camera.position.set(0, 1.6, 0);
		camera.lookAt(1.5, 1 + 8 * slope, -8);
		camera.updateMatrixWorld();
		const out = shown(scene, camera);
		made.dispose();
		return out;
	},
	/** The mean colour of a wall of it, in 0 to 255, and how much the picture changes where the eye moves by a third of a picture element. */
	seen(surface: Surface, metres: number) {
		lamp.value.set(0, 0, 1);
		const [first, second] = [0, metres / W / 3].map((shift) => {
			const { scene, camera, done } = flat(surface, metres, shift);
			const pixels = picture(scene, camera);
			done();
			return pixels;
		}) as [Uint8Array, Uint8Array];
		const mean = [0, 0, 0];
		let stirred = 0;
		for (let i = 0; i < first.length; i++) {
			if (i % 4 === 3) continue;
			mean[i % 4]! += first[i]! / (W * H);
			stirred += Math.abs(first[i]! - second[i]!) / (3 * W * H);
		}
		return { mean, stirred, error: renderer.getContext().getError() };
	},
};
export type MasonryPage = typeof page;
declare global {
	interface Window {
		masonry: MasonryPage;
	}
}
window.masonry = page;
