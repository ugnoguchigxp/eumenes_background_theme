/** Draws people acting on the river's bank, many moments side by side, for look.ts. */
import * as THREE from "three";
import { check, sceneAt, timetables } from "../../../src/play";
import type { PersonDrawn, PropDrawn } from "../../../src/player";
import { placing } from "../../../src/player/places";
import {
	BELOW,
	fruit,
	grips,
	leaves,
} from "../../../src/props/giant-peach/shape";
import { gridOf, standing } from "../../../src/stages/river-bank/land";
import { readModel } from "./people";
import { registered } from "../registered";
import { createActors } from "./index";

/** A moment: which event of the script, and how far it is with it, 0 to 1. */
export type Moment = readonly [event: number, part: number];
export type Sheet = {
	people: Record<string, unknown>[];
	events: Record<string, unknown>[];
	moments: Moment[];
	/** Degrees that they are seen from: 0 is from the front, 90 from their left. */
	angles: number[];
	width: number;
	height: number;
	columns: number;
	/** Metres from the bottom of a picture to its top, and how high above their feet its middle is. */
	size?: number;
	middle?: number;
};

function peach(): PropDrawn {
	const object = new THREE.Group();
	for (const [i, { position, normal, index }] of [
		fruit(),
		...leaves(),
	].entries()) {
		const shape = new THREE.BufferGeometry();
		shape.setAttribute("position", new THREE.BufferAttribute(position, 3));
		shape.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
		shape.setIndex(new THREE.BufferAttribute(index, 1));
		const mesh = new THREE.Mesh(
			shape,
			new THREE.MeshLambertMaterial({
				color: i ? 0x7d9068 : 0xe0a69a,
				side: THREE.DoubleSide,
			}),
		);
		mesh.castShadow = true;
		object.add(mesh);
	}
	object.matrixAutoUpdate = false;
	return {
		object,
		grips: grips as PropDrawn["grips"],
		lies: BELOW,
		floats: 0.05,
		dispose() {},
	};
}

function ground(high: (x: number, z: number) => number) {
	const shape = new THREE.PlaneGeometry(14, 12, 280, 240);
	shape.rotateX(-Math.PI / 2);
	const at = shape.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		at.setZ(i, at.getZ(i) - 3);
		at.setY(i, high(at.getX(i), at.getZ(i)));
	}
	shape.computeVertexNormals();
	const land = new THREE.Mesh(
		shape,
		new THREE.MeshLambertMaterial({ color: 0xb9b8a2 }),
	);
	land.receiveShadow = true;
	const water = new THREE.Mesh(
		new THREE.PlaneGeometry(14, 8).rotateX(-Math.PI / 2),
		new THREE.MeshLambertMaterial({
			color: 0x8fb0b8,
			transparent: true,
			opacity: 0.55,
		}),
	);
	water.position.z = 3;
	return [land, water];
}

export async function draw(sheet: Sheet) {
	const { people, events, moments, angles, width, height, columns } = sheet;
	const { size = 2.1, middle = 0.88 } = sheet;
	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		preserveDrawingBuffer: true,
	});
	const cells = people.length * moments.length * angles.length;
	const rows = Math.ceil(cells / columns);
	renderer.setPixelRatio(2);
	renderer.setSize(width * columns, height * rows, false);
	renderer.setScissorTest(true);
	renderer.shadowMap.enabled = true;
	const bytes = await (await fetch("/people.bin")).arrayBuffer();
	const actors = createActors(readModel(new Uint8Array(bytes)));
	const groundAt = standing(gridOf());
	const all = new THREE.Scene();
	all.background = new THREE.Color(0xdfe5e4);
	const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	Object.assign(sun.shadow.camera, {
		left: -1.6,
		right: 1.6,
		top: 1.8,
		bottom: -1.8,
		far: 9,
	});
	sun.shadow.normalBias = 0.01;
	all.add(sun, sun.target, ...ground(groundAt));
	const thing = peach();
	all.add(thing.object);
	const camera = new THREE.PerspectiveCamera(16, width / height, 0.1, 60);
	const far = size / 2 / Math.tan((camera.fov * Math.PI) / 360);
	// (Nothing that stands between them and the camera.)
	camera.near = far - 1.1;
	camera.updateProjectionMatrix();
	const stage = registered.stages["river-bank"]!;
	let cell = 0;
	let long = 0;
	let made = 0;
	for (const who of people) {
		const begun = performance.now();
		const one = actors.person(who);
		made += performance.now() - begun;
		all.add(one.object);
		const judged = check(
			{
				format: 2,
				title: "",
				seed: 1,
				cast: [{ id: "one", name: "", person: {} }],
				props: [{ id: "peach", name: "", prop: "giant-peach" }],
				scenes: [
					{
						id: "s1",
						title: "",
						stage: "river-bank",
						time: "day",
						begins: { at: { one: "washing-place", peach: "shallows" } },
						beats: events.map((it, i) => ({
							id: `b${i}`,
							events: [{ id: `e${i}`, ...it }],
						})),
					},
				],
			},
			registered,
		);
		if (!judged.work || judged.faults.length)
			throw new Error(JSON.stringify(judged.faults));
		const [table] = timetables(judged, registered, {
			bodies: { one: one.body },
		});
		if (!table) throw new Error("there is no scene");
		const places = placing(
			stage,
			{ groundAt, waterAt: () => 0 },
			new Map<string, PersonDrawn>([["one", one]]),
			new Map([["peach", thing]]),
		);
		for (const [event, part] of moments) {
			const { from, to } = table.events[event]!;
			const second = Math.min(to - 1e-4, from + (to - from) * part);
			const scene = sceneAt(table, second);
			const { around, where } = places(scene, second);
			const now = scene.people.get("one")!;
			const start = performance.now();
			one.stand(now, second, around);
			long += performance.now() - start;
			const at = where.get("peach")!;
			if (now.holds) one.hands(at);
			thing.object.matrix.copy(at);
			thing.object.matrixWorldNeedsUpdate = true;
			for (const angle of angles) {
				const [x, z] = now.at;
				const to = new THREE.Vector3(x, groundAt(x, z) + middle, z);
				const turn = now.yaw + (angle * Math.PI) / 180;
				const eye = new THREE.Vector3(
					Math.sin(turn) * far,
					0.12 * far,
					Math.cos(turn) * far,
				).add(to);
				camera.position.copy(eye);
				camera.lookAt(to);
				sun.target.position.copy(to);
				sun.position
					.set(Math.sin(turn - 0.6) * 3, 3.2, Math.cos(turn - 0.6) * 3)
					.add(to);
				const left = (cell % columns) * width;
				const top = (rows - 1 - Math.floor(cell / columns)) * height;
				renderer.setViewport(left, top, width, height);
				renderer.setScissor(left, top, width, height);
				renderer.render(all, camera);
				cell++;
			}
		}
		all.remove(one.object);
		one.dispose();
	}
	const small = document.createElement("canvas");
	small.width = width * columns;
	small.height = height * rows;
	const on = small.getContext("2d")!;
	on.imageSmoothingQuality = "high";
	on.drawImage(renderer.domElement, 0, 0, small.width, small.height);
	renderer.dispose();
	renderer.forceContextLoss();
	return {
		url: small.toDataURL("image/webp", 0.9),
		stand: long / (people.length * moments.length),
		made: made / people.length,
	};
}
Object.assign(window, { draw });
