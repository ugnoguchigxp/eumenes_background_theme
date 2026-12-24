import {
	BackSide,
	Box3,
	CapsuleGeometry,
	Color,
	DirectionalLight,
	DoubleSide,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PerspectiveCamera,
	PMREMGenerator,
	Raycaster,
	Scene,
	Vector3,
	type Object3D,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { distances, readProp } from "../../src/parts/models/read";
import {
	bytesOf,
	dispose,
	load,
	materialsOf,
	meshesOf,
	render,
	renderer,
	shown,
	skin,
	webp,
} from "./stage";

const environment = new PMREMGenerator(renderer).fromScene(
	new RoomEnvironment(),
	0.04,
).texture;
/** three.js' own material, with a prop's pattern in it. */
function patterned() {
	const material = new MeshStandardMaterial();
	const { vertexHead, vertexBody, head, uniforms } = skin("prop");
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		const put = (text: string, parts: Record<string, string>) =>
			Object.entries(parts).reduce((all, [name, by]) => {
				const line = `#include <${name}>`;
				if (!all.includes(line)) throw new Error(`three.js has no ${name}`);
				return all.replace(line, by);
			}, text);
		shader.vertexShader = put(shader.vertexShader, {
			common: `#include <common>${vertexHead}`,
			begin_vertex: `#include <begin_vertex>${vertexBody}`,
		});
		shader.fragmentShader = put(shader.fragmentShader, {
			common: `#include <common>${head}`,
			map_fragment:
				"Skin skin = skinned(); diffuseColor.rgb = sRGBTransferEOTF(vec4(skin.colour, 1.0)).rgb;",
			roughnessmap_fragment: "float roughnessFactor = skin.rough;",
			metalnessmap_fragment: "float metalnessFactor = skin.metal;",
			normal_fragment_maps:
				"normal = normalize(mat3(viewMatrix) * skin.normal);",
			emissivemap_fragment:
				"totalEmissiveRadiance = sRGBTransferEOTF(vec4(skin.glow, 1.0)).rgb;",
			aomap_fragment:
				"reflectedLight.indirectDiffuse *= skin.open; reflectedLight.indirectSpecular *= skin.open;",
		});
	};
	return material;
}

type View = {
	name: string;
	from: readonly [number, number, number];
	what: Object3D;
	/** How large it is drawn: 1 fills the picture. */
	near?: number;
	lines?: boolean;
	person?: boolean;
	/** Seen by somebody who stands there, so far from the middle along z, looking so far down. */
	stands?: { z: number; down: number };
};
/** Metres: of what is wider than this one sees more by standing on it. */
const WIDE = 12;
const EYE = 1.6;
const triangles = (model: Object3D) =>
	meshesOf(model).reduce(
		(sum, { geometry }) =>
			sum +
			(geometry.getIndex() ?? geometry.getAttribute("position")).count / 3,
		0,
	);
/**
 * One sheet of a model, from all round, its lines, at each of its distances and beside a grown person. What
 * is seen from behind, and so not at all where it is used, is magenta. `name` is the file's. `quick`: a few of
 * the pictures.
 */
export async function look(
	name: string,
	file: string,
	size: number,
	quick = false,
) {
	const loaded = await load(file);
	const near = loaded.getObjectByName(`${name}_near`);
	/** The parts' own kind of file (src/parts/models/read.ts) says what it is of; any other has materials. */
	const own =
		near instanceof Mesh && Boolean(near.geometry.getAttribute("_look"));
	const stands = distances.map((distance) =>
		loaded.getObjectByName(`${name}_${distance}`),
	);
	let shapes: Object3D[] = [loaded];
	if (own) {
		const read = await readProp(name, bytesOf(file).buffer);
		const material = patterned();
		shapes = distances.map((distance) => new Mesh(read[distance], material));
	} else if (stands.every(Boolean)) {
		// The whole file again for each distance, without the others: what holds a skeleton is best left as it is.
		shapes = await Promise.all(
			distances.map(async (distance) => {
				const one = await load(file);
				for (const other of distances)
					if (other !== distance)
						one.getObjectByName(`${name}_${other}`)?.removeFromParent();
				return one;
			}),
		);
	}
	for (const shape of shapes) {
		shape.updateMatrixWorld(true);
		for (const mesh of meshesOf(shape))
			mesh.castShadow = mesh.receiveShadow = true;
	}
	const model = shapes[0]!;
	const box = new Box3().setFromObject(model);
	const middle = box.getCenter(new Vector3());
	const across = box.getSize(new Vector3());
	const wide = across.length();
	const scene = new Scene();
	const sky = new Color(0xc4c8cc);
	scene.environment = environment;
	scene.environmentIntensity = 0.75;
	const sun = new DirectionalLight(0xfff3e0, 2.4);
	sun.position.set(-0.5, 0.8, 0.5).multiplyScalar(wide).add(middle);
	sun.target.position.copy(middle);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = wide / 900;
	const half = wide / 1.6;
	Object.assign(sun.shadow.camera, {
		left: -half,
		right: half,
		top: half,
		bottom: -half,
		near: 0.01,
		far: wide * 3,
	});
	renderer.shadowMap.enabled = true;
	const person = new Mesh(
		new CapsuleGeometry(0.2, 1.3, 4, 12),
		new MeshStandardMaterial({ color: 0x6b7d8f }),
	);
	person.position.set(box.max.x + 0.45, box.min.y + 0.85, middle.z);
	scene.add(sun, sun.target, person, ...shapes);

	const [, mid, far] = shapes;
	const every: (View & { quick?: boolean })[] = [
		{ name: "", quick: true, from: [0.7, 0.45, 1], what: model },
		{ name: "behind", from: [-0.7, 0.45, -1], what: model },
		{ name: "close", quick: true, from: [0.45, 0.25, 1], what: model, near: 2 },
		{ name: "above", quick: true, from: [0, 1, 0.001], what: model },
		{ name: "front", from: [0, 0.05, 1], what: model },
		{ name: "right", from: [1, 0.05, 0], what: model },
		{ name: "back", from: [0, 0.05, -1], what: model },
		{ name: "below", from: [-0.5, -0.8, 0.8], what: model },
		{ name: "lines", from: [0.7, 0.45, 1], what: model, lines: true },
		{ name: "1.7 m", from: [0.3, 0.2, 1], what: model, person: true },
		...(mid && far
			? [
					{ name: "mid", from: [0.7, 0.45, 1], what: mid } as const,
					{ name: "far", from: [0.7, 0.45, 1], what: far } as const,
				]
			: []),
		...(across.x > WIDE
			? [
					{ z: 0.36, down: 8 },
					{ z: 0.2, down: 28 },
				].map((stands) => ({
					name: `from ${EYE} m up`,
					quick: true,
					from: [0, 0, 1] as const,
					what: model,
					stands: { ...stands, z: middle.z + stands.z * across.z },
				}))
			: []),
	];
	const views = quick ? every.filter((view) => view.quick) : every;
	const [columns, rows] = [4, Math.ceil(views.length / 4)];
	const [w, h] = [columns * size, rows * size];
	renderer.setSize(w, h, false);
	renderer.setClearColor(sky, 1);
	renderer.clear();
	renderer.setScissorTest(true);
	renderer.autoClear = false;
	const behind = new MeshBasicMaterial({
		color: 0xff00ff,
		side: BackSide,
		polygonOffset: true,
		polygonOffsetFactor: 1,
		polygonOffsetUnits: 4,
	});
	/** What is cut out of a thing is so from behind as well. */
	const cut = new Map<Mesh, MeshBasicMaterial>();
	const behindOf = (mesh: Mesh) => {
		const { map, alphaTest } = materialsOf(mesh)[0] as MeshStandardMaterial;
		if (!map || !alphaTest) return behind;
		let own = cut.get(mesh);
		if (!own) {
			own = behind.clone();
			// (So strong that the picture's own colours do not tell.)
			own.color.setRGB(99, 0, 99);
			Object.assign(own, { map, alphaTest });
			cut.set(mesh, own);
		}
		return own;
	};
	const down = new Raycaster();
	const groundAt = (x: number, z: number) => {
		down.set(new Vector3(x, box.max.y + 1, z), new Vector3(0, -1, 0));
		return down.intersectObject(model, true)[0]?.point.y ?? box.min.y;
	};
	for (const [i, view] of views.entries()) {
		const all = box.clone();
		if (view.person) all.expandByObject(person);
		const to = all.getCenter(new Vector3());
		const far = (all.getSize(new Vector3()).length() * 1.95) / (view.near ?? 1);
		const camera = new PerspectiveCamera(32, 1, far / 200, far * 10);
		camera.position
			.set(...view.from)
			.normalize()
			.multiplyScalar(far)
			.add(to);
		camera.lookAt(to);
		if (view.stands) {
			const { z, down } = view.stands;
			camera.position.set(middle.x, groundAt(middle.x, z) + EYE, z);
			camera.fov = 62;
			camera.near = 0.2;
			camera.rotation.set((-down * Math.PI) / 180, 0, 0);
			camera.updateProjectionMatrix();
		}
		for (const shape of shapes) shape.visible = shape === view.what;
		person.visible = Boolean(view.person);
		const meshes = meshesOf(view.what);
		for (const mesh of meshes)
			for (const material of materialsOf(mesh))
				(material as MeshStandardMaterial).wireframe = Boolean(view.lines);
		const [x, y] = [
			(i % columns) * size,
			h - (Math.floor(i / columns) + 1) * size,
		];
		renderer.setViewport(x, y, size, size);
		renderer.setScissor(x, y, size, size);
		scene.background = sky;
		renderer.clear();
		render(scene, camera);
		if (view.lines) continue;
		// And what looks away. (Seen from both sides, it has no back.)
		scene.background = null;
		person.visible = false;
		const open = meshes.filter((mesh) =>
			materialsOf(mesh).some(
				({ side, transparent }) => side === DoubleSide || transparent,
			),
		);
		for (const mesh of open) mesh.visible = false;
		const seen = meshes.map((mesh) => mesh.material);
		for (const mesh of meshes) mesh.material = behindOf(mesh);
		renderer.shadowMap.autoUpdate = false;
		render(scene, camera);
		renderer.shadowMap.autoUpdate = true;
		for (const mesh of open) mesh.visible = true;
		for (const [i, mesh] of meshes.entries()) mesh.material = seen[i]!;
	}
	renderer.setScissorTest(false);
	renderer.autoClear = true;
	const { canvas, pen } = shown(w, h);
	pen.fillStyle = "#222";
	pen.font = "14px sans-serif";
	for (const [i, view] of views.entries())
		pen.fillText(
			view.name,
			(i % columns) * size + 8,
			(Math.floor(i / columns) + 1) * size - 10,
		);
	const counts = shapes.map(triangles);
	const said = [
		`${across
			.toArray()
			.map((v) => v.toFixed(wide < 0.5 ? 3 : 2))
			.join(" × ")} m, foot ${box.min.y.toFixed(3)}`,
		`triangles ${counts.join(" / ")}`,
	];
	for (const [i, line] of [name, ...said].entries())
		pen.fillText(line, 8, 18 + i * 17);
	for (const material of [behind, ...cut.values()]) material.dispose();
	for (const shape of [...shapes, loaded, person]) dispose(shape);
	sun.dispose();
	return { said: said.join(", "), picture: await webp(canvas, 0.85) };
}
