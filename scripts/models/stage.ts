/** What the page's jobs share: the one renderer, the skins, and how things come in and go out. */
import {
	BufferAttribute,
	BufferGeometry,
	Mesh,
	WebGLRenderer,
	type Object3D,
	type OrthographicCamera,
	type PerspectiveCamera,
	type Scene,
	type Texture,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { skinGlsl, type Skin } from "./skin";
import { skinOf, type SkinName } from "./skins";

type List = { size: number; data: string };
export type Sent = { index: string; lists: Record<string, List> };

export const renderer = new WebGLRenderer({
	antialias: true,
	preserveDrawingBuffer: true,
});
const failed: string[] = [];
renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
	failed.push(
		`${gl.getProgramInfoLog(program)} ${gl.getShaderInfoLog(vertex)} ${gl.getShaderInfoLog(fragment)}`,
	);
};
/** Draws, and says so if a shader did not. */
export function render(
	scene: Scene,
	camera: PerspectiveCamera | OrthographicCamera,
) {
	renderer.render(scene, camera);
	if (failed.length) throw new Error(failed.splice(0).join("\n"));
	// (A draw that the card refuses says nothing by itself: the picture is only left as it was.)
	const gl = renderer.getContext();
	const refused = gl.getError();
	if (refused !== gl.NO_ERROR) throw new Error(`the card refused: ${refused}`);
}

export const bytesOf = (text: string) =>
	Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
function base64(bytes: Uint8Array) {
	let text = "";
	for (let i = 0; i < bytes.length; i += 32768)
		text += String.fromCharCode(...bytes.subarray(i, i + 32768));
	return btoa(text);
}
export function geometryOf({ index, lists }: Sent) {
	const geometry = new BufferGeometry();
	for (const [name, { size, data }] of Object.entries(lists))
		geometry.setAttribute(
			name,
			new BufferAttribute(new Float32Array(bytesOf(data).buffer), size),
		);
	geometry.setIndex(
		new BufferAttribute(new Uint32Array(bytesOf(index).buffer), 1),
	);
	return geometry;
}
export async function webp(canvas: OffscreenCanvas, quality: number) {
	const blob = await canvas.convertToBlob({ type: "image/webp", quality });
	return base64(new Uint8Array(await blob.arrayBuffer()));
}

type Drawn = Omit<Skin, "uniforms"> & {
	uniforms: ReturnType<Skin["uniforms"]>;
	/** For a fragment shader: its head, with `Skin`. */
	head: string;
};
const drawn = new Map<SkinName, Drawn>();
/** The skin called `name`, with what it reads: made the first time it is asked for. */
export function skin(name: SkinName): Drawn {
	let own = drawn.get(name);
	if (!own) {
		const { uniforms, ...rest } = skinOf(name);
		own = {
			...rest,
			uniforms: uniforms(renderer),
			head: `${skinGlsl}${rest.fragmentHead}`,
		};
		drawn.set(name, own);
	}
	return own;
}

export const onPicture = "vec4(uv * 2.0 - 1.0, 0.0, 1.0)";
export const inView =
	"projectionMatrix * modelViewMatrix * vec4(position, 1.0)";
export const vertexAt = (
	{ vertexHead, vertexBody }: Pick<Skin, "vertexHead" | "vertexBody">,
	where: string,
) => /* glsl */ `
${vertexHead}
void main() {
${vertexBody}
	gl_Position = ${where};
}`;

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const load = async (file: string) =>
	(await loader.parseAsync(bytesOf(file).buffer, "")).scene;
export const meshesOf = (model: Object3D) => {
	const found: Mesh[] = [];
	model.traverse((o) => {
		if (o instanceof Mesh) found.push(o);
	});
	return found;
};
export const materialsOf = (mesh: Mesh) => [mesh.material].flat();
export function dispose(model: Object3D) {
	for (const mesh of meshesOf(model)) {
		mesh.geometry.dispose();
		for (const material of materialsOf(mesh)) {
			for (const value of Object.values(material))
				if (value?.isTexture) (value as Texture).dispose();
			material.dispose();
		}
	}
}
/** What the canvas shows now, `w` by `h` from its upper left. */
export function shown(w: number, h: number) {
	const canvas = new OffscreenCanvas(w, h);
	const pen = canvas.getContext("2d")!;
	pen.drawImage(renderer.domElement, 0, 0);
	return { canvas, pen };
}
