import {
	Box3,
	Mesh,
	MeshNormalMaterial,
	NoColorSpace,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Vector3,
	type MeshStandardMaterial,
	type Object3D,
} from "three";
import type { SkinName } from "./skins";
import {
	dispose,
	geometryOf,
	inView,
	load,
	materialsOf,
	meshesOf,
	render,
	renderer,
	shown,
	skin,
	vertexAt,
	webp,
	type Sent,
} from "./stage";

/**
 * Seen from two sides, how far the baked thing is from the part's own shader in a white light: its colour,
 * and how rough, metal and open it is, in 255ths; the way it faces, in degrees; the share of the picture
 * where only one of them is; and how far their colours are apart on the mean, for what lies side by side and
 * has its marks at other places. And a picture of both. `called`: which of the file's it is; `tiled`: it lies
 * side by side, and nothing but its colour is looked at.
 */
export async function compare(
	shape: Sent,
	file: string,
	size: number,
	name: SkinName,
	called: string,
	tiled = false,
) {
	const geometry = geometryOf(shape);
	const model = await load(file);
	const all = meshesOf(model);
	// (Its material keeps the name; the loader gives no two things of a file the same.)
	const baked = all.find((mesh) =>
		materialsOf(mesh).some((material) => material.name === called),
	);
	if (!baked) throw new Error(`the file has no ${called}`);
	for (const mesh of all) mesh.visible = mesh === baked;
	const own = baked.material as MeshStandardMaterial;
	const {
		uniforms,
		head,
		whole = `${head}void main() { gl_FragColor = vec4(skinned().colour, 1.0); }`,
		wholeOf = "vec3 wholeOf(vec3 colour, vec3 made, vec3 glow) { return colour; }",
		...from
	} = skin(name);
	const box = new Box3().setFromObject(baked);
	const middle = box.getCenter(new Vector3());
	const wide = box.getSize(new Vector3()).length();
	const camera = new PerspectiveCamera(30, 1, wide / 100, wide * 10);
	renderer.setScissorTest(false);
	renderer.setSize(size, size, false);
	renderer.setViewport(0, 0, size, size);
	const original = (fragmentShader: string) =>
		new Mesh(
			geometry,
			new ShaderMaterial({
				uniforms,
				vertexShader: vertexAt(from, inView),
				fragmentShader,
			}),
		);
	const skinned = (out: string) =>
		original(`${head}void main() { Skin skin = skinned(); ${out} }`);
	for (const map of [own.map, own.aoMap, own.normalMap, own.emissiveMap])
		if (map)
			Object.assign(map, {
				colorSpace: NoColorSpace,
				anisotropy: 8,
				needsUpdate: true,
			});
	const pictured = (out: string) =>
		new ShaderMaterial({
			uniforms: {
				uColour: { value: own.map },
				uMade: { value: own.aoMap },
				uGlow: { value: own.emissiveMap },
				uGlows: { value: own.emissiveMap ? 1 : 0 },
				uTinted: { value: own.vertexColors },
			},
			vertexShader: `attribute vec4 color; varying vec4 vTint; varying vec2 vUv; void main() { vTint = color; vUv = uv; gl_Position = ${inView}; }`,
			fragmentShader: /* glsl */ `
varying vec4 vTint;
varying vec2 vUv;
uniform bool uTinted;
uniform sampler2D uColour;
uniform sampler2D uMade;
uniform sampler2D uGlow;
uniform float uGlows;
${wholeOf}
void main() {
	vec4 colour = texture2D(uColour, vUv);
	// (What is laid over it is in linear light: as three.js does it.)
	if (uTinted) colour = sRGBTransferOETF(vec4(sRGBTransferEOTF(colour).rgb * vTint.rgb, colour.a * vTint.a));
	if (colour.a < 0.5) discard;
	vec3 made = texture2D(uMade, vUv).rgb;
	vec3 glow = texture2D(uGlow, vUv).rgb * uGlows;
	gl_FragColor = vec4(${out}, 1.0);
}`,
		});
	const pairs = [
		[original(whole), pictured("wholeOf(colour.rgb, made, glow)")],
		[
			skinned(
				"gl_FragColor = vec4(normalize(mat3(viewMatrix) * skin.normal) * 0.5 + 0.5, 1.0);",
			),
			// (As three.js itself reads the picture of a file's normals.)
			new MeshNormalMaterial({
				normalMap: own.normalMap,
				normalScale: own.normalScale,
			}),
		],
		[
			skinned("gl_FragColor = vec4(skin.open, skin.rough, skin.metal, 1.0);"),
			pictured("made"),
		],
	] as const;
	const asked = tiled ? pairs.slice(0, 1) : pairs;
	const shot = (thing: Object3D) => {
		const scene = new Scene();
		scene.add(thing);
		renderer.setClearColor(0, 0);
		render(scene, camera);
		return shown(size, size).pen.getImageData(0, 0, size, size);
	};
	const sheet = new OffscreenCanvas(size * 2, size * 2);
	const pen = sheet.getContext("2d")!;
	const sums = [0, 0, 0];
	const means = [0, 0, 0];
	let [both, single] = [0, 0];
	for (const [row, way] of [
		[0.6, 0.45, 1],
		[-0.8, 0.3, -0.7],
	].entries()) {
		camera.position
			.set(...(way as [number, number, number]))
			.normalize()
			.multiplyScalar(wide * 1.9)
			.add(middle);
		camera.lookAt(middle);
		for (const [k, [first, material]] of asked.entries()) {
			baked.material = material;
			const [a, b] = [shot(first), shot(model)];
			if (!k) {
				pen.putImageData(a, 0, row * size);
				pen.putImageData(b, size, row * size);
			}
			for (let i = 0; i < a.data.length; i += 4) {
				const [x, y] = [a.data[i + 3]! > 254, b.data[i + 3]! > 254];
				if (!k && x !== y) single++;
				if (!k && x && y) both++;
				if (!x || !y) continue;
				const [p, q] = [a.data, b.data].map((d) => [
					d[i]!,
					d[i + 1]!,
					d[i + 2]!,
				]) as [number[], number[]];
				if (k === 1) {
					const [m, n] = [p, q].map((c) =>
						new Vector3(...c.map((v) => v / 127.5 - 1)).normalize(),
					) as [Vector3, Vector3];
					sums[k]! += (m.angleTo(n) * 180) / Math.PI;
				} else {
					sums[k]! += p.reduce((s, v, j) => s + Math.abs(v - q[j]!), 0) / 3;
					if (!k) p.forEach((v, j) => (means[j]! += v - q[j]!));
				}
			}
		}
	}
	for (const [first, material] of pairs) {
		first.material.dispose();
		material.dispose();
	}
	baked.material = own;
	dispose(model);
	geometry.dispose();
	return {
		colour: sums[0]! / both,
		mean: means.reduce((sum, v) => sum + Math.abs(v), 0) / 3 / both,
		normal: sums[1]! / both,
		made: sums[2]! / both,
		single: single / both,
		picture: await webp(sheet, 0.85),
	};
}
