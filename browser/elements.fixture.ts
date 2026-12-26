import {
	Bone,
	CapsuleGeometry,
	Color,
	DirectionalLight,
	HemisphereLight,
	IcosahedronGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	Skeleton,
	SkinnedMesh,
	TorusKnotGeometry,
	Uint16BufferAttribute,
	Float32BufferAttribute,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import type { Element } from "../src/parts/elements/kinds";
import { createElement } from "../src/parts/elements/three";

const SIDE = 160;
const color = 0x9a8468;
/** One of each kind of thing that three.js draws in a way of its own. */
const things = {
	standard: () =>
		new Mesh(
			new IcosahedronGeometry(0.7, 12),
			new MeshStandardMaterial({ color }),
		),
	/** Without normals, and of a material that knows no light. */
	bare() {
		const knot = new TorusKnotGeometry(0.45, 0.16, 120, 16);
		knot.deleteAttribute("normal");
		return new Mesh(knot, new MeshBasicMaterial({ color }));
	},
	many() {
		const mesh = new InstancedMesh(
			new IcosahedronGeometry(0.3, 6),
			new MeshLambertMaterial({ color }),
			4,
		);
		for (let i = 0; i < 4; i++)
			mesh.setMatrixAt(
				i,
				new Matrix4()
					.makeRotationX(i)
					.setPosition(i % 2 ? 0.4 : -0.4, i > 1 ? 0.4 : -0.4, 0),
			);
		return mesh;
	},
	boned() {
		const shape = new CapsuleGeometry(0.3, 0.8, 8, 24, 12);
		const at = shape.getAttribute("position");
		const share = Array.from({ length: at.count }, (_, i) =>
			Math.min(Math.max(at.getY(i) + 0.5, 0), 1),
		);
		shape.setAttribute(
			"skinIndex",
			new Uint16BufferAttribute(
				share.flatMap(() => [0, 1, 0, 0]),
				4,
			),
		);
		shape.setAttribute(
			"skinWeight",
			new Float32BufferAttribute(
				share.flatMap((v) => [1 - v, v, 0, 0]),
				4,
			),
		);
		const mesh = new SkinnedMesh(shape, new MeshStandardMaterial({ color }));
		const [low, high] = [new Bone(), new Bone()];
		mesh.add(low.add(high));
		mesh.bind(new Skeleton([low, high]));
		high.rotation.z = 0.8;
		return mesh;
	},
};
export type ThingName = keyof typeof things;

/**
 * A thing as it is, and made anew: by how much its pixels differ from what it was (0 to 255), with all of the
 * element, with none of it, some time later, and put on once more; and how many of them are no colour at all.
 */
function madeAnew(element: Element, name: ThingName) {
	const renderer = new WebGLRenderer();
	const target = new WebGLRenderTarget(SIDE, SIDE);
	const scene = new Scene();
	scene.background = new Color(0x000000);
	const sun = new DirectionalLight(0xffffff, 2);
	sun.position.set(2, 3, 4);
	const thing = things[name]();
	scene.add(sun, new HemisphereLight(0xffffff, 0x555555, 1), thing);
	const camera = new PerspectiveCamera(30, 1, 0.1, 20);
	camera.position.set(0, 0.6, 4);
	camera.lookAt(0, 0, 0);
	const drawn = () => {
		renderer.setRenderTarget(target);
		renderer.render(scene, camera);
		const pixels = new Uint8Array(SIDE * SIDE * 4);
		renderer.readRenderTargetPixels(target, 0, 0, SIDE, SIDE, pixels);
		return pixels;
	};
	const before = drawn();
	const over: number[] = [];
	for (let i = 0; i < before.length; i += 4)
		if (before[i]! + before[i + 1]! + before[i + 2]! > 0) over.push(i);
	const apart = (one: Uint8Array, other: Uint8Array) =>
		over.reduce(
			(sum, i) =>
				sum +
				Math.abs(one[i]! - other[i]!) +
				Math.abs(one[i + 1]! - other[i + 1]!) +
				Math.abs(one[i + 2]! - other[i + 2]!),
			0,
		) /
		(3 * over.length);
	const made = createElement(element, { size: 1.4 });
	made.apply(thing.material);
	made.set({ seconds: 3 });
	const whole = drawn();
	made.set({ seconds: 4 });
	const later = drawn();
	made.set({ amount: 0 });
	const none = drawn();
	made.dispose();
	const after = drawn();
	// Another of the same element, on what has been one already: it goes by its own clock and size.
	const next = createElement(element, { size: 1.4 });
	next.apply(thing.material);
	next.set({ seconds: 3 });
	const again = drawn();
	next.set({ amount: 0 });
	const off = drawn();
	next.dispose();
	const result = {
		error: renderer.getContext().getError(),
		covered: over.length / (SIDE * SIDE),
		whole: apart(whole, before),
		moved: apart(later, whole),
		none: apart(none, before),
		after: apart(after, before),
		again: apart(again, whole),
		off: apart(off, before),
		black: over.filter((i) => whole[i]! + whole[i + 1]! + whole[i + 2]! === 0)
			.length,
	};
	thing.geometry.dispose();
	thing.material.dispose();
	target.dispose();
	renderer.dispose();
	return result;
}

declare global {
	interface Window {
		madeAnew: typeof madeAnew;
	}
}
window.madeAnew = madeAnew;
