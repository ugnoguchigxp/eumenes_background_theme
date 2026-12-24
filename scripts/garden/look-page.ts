/** The page ./look.ts takes its pictures of. A face seen from behind is magenta. */
import {
	Box3,
	Color,
	DoubleSide,
	Mesh,
	MeshBasicMaterial,
	OrthographicCamera,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
	type Camera,
} from "three";
import { landLight } from "../../src/parts/climate/glsl";
import { modelGlsl } from "../../src/parts/garden/model-glsl";
import { bedsOf } from "../../src/parts/garden/models";
import { readProp, Stuff } from "../../src/parts/models/read";

const material = new ShaderMaterial({
	side: DoubleSide,
	uniforms: {
		uSunDir: { value: new Vector3(-0.5, 0.72, 0.5).normalize() },
		uSunColour: { value: new Color(1, 0.96, 0.9) },
		uSunStrength: { value: 0.62 },
		uShadowStrength: { value: 1 },
		uSkyAmbient: { value: new Color(0.74, 0.78, 0.82) },
		uGroundAmbient: { value: new Color(0.42, 0.4, 0.37) },
		uBeds: { value: new Vector3() },
	},
	vertexShader: `
attribute vec4 aPaint;
attribute vec4 aLook;
uniform vec3 uBeds;
varying vec4 vPaint;
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vBed;
void main() {
	vPaint = aPaint;
	vLook = aLook;
	vWorld = position;
	vNormal = normal;
	vBed = dot(position, uBeds);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
	fragmentShader: `
uniform vec3 uSunDir;
uniform vec3 uSunColour;
uniform float uSunStrength;
uniform float uShadowStrength;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uBeds;
varying vec4 vPaint;
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vBed;
${landLight}
${modelGlsl}
void main() {
	int stuff = int(vLook.x + 0.01);
	if (!gl_FrontFacing && stuff != ${Stuff.leaf}) { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); return; }
	vec3 across = dFdx(vWorld);
	vec3 along = dFdy(vWorld);
	Made made = madeOf(stuff, vPaint, vWorld, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), normalize(cross(across, along)), vec2(vBed, uBeds == vec3(0.0) ? -8.0 : 7.0), vLook.y, max(length(across), length(along)));
	vec3 view = isOrthographic ? normalize(vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z)) : normalize(cameraPosition - vWorld);
	vec3 light = litWith(made.normal, 0.0) * mix(0.35, 1.0, made.open);
	vec3 seen = made.colour * light;
	seen += uSunColour * 0.7 * made.gloss * pow(max(dot(made.normal, normalize(uSunDir + view)), 0.0), 40.0);
	seen += made.gloss * 0.25 * pow(1.0 - max(dot(view, made.normal), 0.0), 3.0);
	gl_FragColor = vec4(seen, 1.0);
}`,
});
const renderer = new WebGLRenderer({ antialias: true });
renderer.setClearColor(new Color(0x86868a));

/** [across, down, wide, high] on the sheet, and what is there. */
async function picture(name: string) {
	const bytes = await (await fetch(`/assets/${name}.glb`)).arrayBuffer();
	const shapes = await readProp(name, bytes);
	const canvas = document.createElement("canvas");
	[canvas.width, canvas.height] = [1600, 1000];
	const pen = canvas.getContext("2d")!;
	const box = new Box3().setFromBufferAttribute(
		shapes.near.getAttribute("position") as never,
	);
	const middle = box.getCenter(new Vector3());
	const size = box.getSize(new Vector3());
	material.uniforms.uBeds!.value.set(...bedsOf(name));
	const show = (
		distance: keyof typeof shapes,
		camera: Camera,
		[x, y, w, h]: readonly [number, number, number, number],
		ground = false,
	) => {
		const scene = new Scene();
		scene.add(new Mesh(shapes[distance], material));
		if (ground) {
			const floor = new Mesh(
				new PlaneGeometry(50, 50),
				new MeshBasicMaterial({ color: 0x8d8b84 }),
			);
			floor.rotation.x = -Math.PI / 2;
			floor.position.y = name.startsWith("stone-") ? 0.1 : -0.001;
			scene.add(floor);
		}
		renderer.setSize(w, h, false);
		renderer.render(scene, camera);
		pen.drawImage(renderer.domElement, x, y);
	};
	const wide = 400;
	const scale =
		Math.max(size.x, size.z, (size.y * wide) / 500, size.z * 0.8) * 0.6;
	const flat = (way: Vector3, up: Vector3) => {
		const camera = new OrthographicCamera(
			-scale,
			scale,
			(scale * 500) / wide,
			(-scale * 500) / wide,
			0.01,
			50,
		);
		camera.up.copy(up);
		camera.position.copy(middle).addScaledVector(way, 10);
		camera.lookAt(middle);
		return camera;
	};
	const up = new Vector3(0, 1, 0);
	const ways = [
		[new Vector3(0, 0, 1), up],
		[new Vector3(1, 0, 0), up],
		[new Vector3(0, 0, -1), up],
		[new Vector3(0, 1, 0), new Vector3(0, 0, -1)],
	] as const;
	ways.forEach(([way, upward], k) =>
		show("near", flat(way, upward), [k * wide, 0, wide, 500]),
	);
	// From where a man's eyes are, more or less, near by and at its other two distances.
	const seen = (turn: number, aspect: number, close: number) => {
		const camera = new PerspectiveCamera(26, aspect, 0.01, 100);
		const away = (size.length() / 2 / Math.tan((13 * Math.PI) / 180)) * close;
		camera.position.set(
			middle.x + Math.sin(turn) * away * 0.9,
			middle.y + away * 0.42,
			middle.z + Math.cos(turn) * away * 0.9,
		);
		camera.lookAt(middle);
		return camera;
	};
	show("near", seen(0.6, 1.2, 0.95), [0, 500, 600, 500], true);
	show("near", seen(3.6, 0.8, 1.2), [600, 500, 400, 500], true);
	show("mid", seen(0.6, 0.6, 1.6), [1000, 500, 300, 500], true);
	show("far", seen(0.6, 0.6, 1.6), [1300, 500, 300, 500], true);
	const triangles = Object.values(shapes).map(
		(shape) => shape.getIndex()!.count / 3,
	);
	pen.font = "20px sans-serif";
	pen.fillStyle = "#1c1c1c";
	pen.fillText(
		`${name}  ${bytes.byteLength} bytes, triangles ${triangles.join(" / ")}`,
		10,
		24,
	);
	const { error } = {
		error: renderer.getContext().getError(),
	};
	if (error) console.error(`${name}: GL error ${error}`);
	return canvas.toDataURL();
}

declare global {
	interface Window {
		picture: typeof picture;
	}
}
window.picture = picture;
