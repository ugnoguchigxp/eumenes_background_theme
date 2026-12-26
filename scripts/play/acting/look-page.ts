/** Draws people acting on the river's bank, many moments side by side, for look.ts. */
import * as THREE from "three";
import { check, sceneAt, timetables } from "../../../src/play";
import type { Bears, Rests } from "../../../src/play/manners";
import type { PersonDrawn, PropDrawn } from "../../../src/player";
import { setting } from "../../../src/player/scene";
import { createBaby } from "../../../src/props/baby";
import { createDughole } from "../../../src/props/dughole";
import { createGiantPeach } from "../../../src/props/giant-peach";
import { drawnBy } from "../../../src/props/made-drawn";
import { gridOf, standing } from "../../../src/stages/river-bank/land";
import { made as makes } from "../made";
import { readModel } from "./people";
import { registered } from "../registered";
import { createActors } from "./index";

/** A moment: which event of the script, and how far it is with it, 0 to 1. */
export type Moment = readonly [event: number, part: number];
export type Sheet = {
	people: Record<string, unknown>[];
	/** One after the other; those that are listed together happen at once. */
	events: (Record<string, unknown> | Record<string, unknown>[])[];
	moments: Moment[];
	/** Degrees that they are seen from: 0 is from the front, 90 from their left. */
	angles: number[];
	width: number;
	height: number;
	columns: number;
	/** Metres from the bottom of a picture to its top, and how high above their feet its middle is. */
	size?: number;
	middle?: number;
	/** Metres before them that the camera looks at, or behind them. */
	ahead?: number;
	/** How far over what it looks at the camera is, as a part of how far away it is. */
	over?: number;
	/** Somebody else who is there, the same one beside every one of the people. */
	other?: Record<string, unknown>;
	/** Where all are to begin with; else one at the washing place and the peach before them. */
	begins?: Record<string, string>;
	/** What of that is in its second state to begin with. */
	are?: Record<string, string>;
	/** Other things that are there, by the name of what each is; where, and what is asked of it. */
	things?: Record<
		string,
		{ prop: string; at: string; values?: Record<string, unknown> }
	>;
	/** How those sit of themselves, by who they are: else it is made up. */
	rests?: Record<string, Rests[]>;
	/** How those bear their arms of themselves, by who they are: else it is made up. */
	bears?: Record<string, Bears[]>;
	/** They are on the stone square, whose ground is level and open to all sides, one of them at `square` if nothing else is said. */
	level?: true;
	/** The camera looks at the head of one, or between the two, and not at where one stands. */
	framing?: "face" | "both";
};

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
	return [land, water] as const;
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
	const name = sheet.level ? "stone-square" : "river-bank";
	const groundAt = sheet.level ? () => 0 : standing(gridOf());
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
	const [land, water] = ground(groundAt);
	if (sheet.level) land.position.set(2, 0, 5);
	all.add(sun, sun.target, land, ...(sheet.level ? [] : [water]));
	const camera = new THREE.PerspectiveCamera(16, width / height, 0.1, 60);
	const far = size / 2 / Math.tan((camera.fov * Math.PI) / 360);
	// (Nothing that stands between them and the camera.)
	camera.near = far - 1.1;
	camera.updateProjectionMatrix();
	const stage = registered.stages[name]!;
	const here = sheet.level
		? { one: "square" }
		: { one: "washing-place", peach: "shallows", baby: "peach" };
	let cell = 0;
	let long = 0;
	let made = 0;
	const { other, framing, begins, are, things: more = {} } = sheet;
	for (const who of people) {
		const cast = new Map<string, PersonDrawn>();
		const things = new Map<string, PropDrawn>([
			...(sheet.level
				? []
				: ([
						["peach", createGiantPeach()],
						["baby", createBaby()],
					] as const)),
			...Object.entries(more).map(
				([id, { prop, values }]) =>
					[
						id,
						prop === "dughole"
							? createDughole(values)
							: drawnBy(makes[prop]!.make)(values),
					] as const,
			),
		]);
		await Promise.all([...things.values()].map(({ ready }) => ready));
		const begun = performance.now();
		cast.set("one", actors.person(who));
		made += performance.now() - begun;
		if (other) cast.set("two", actors.person(other));
		const judged = check(
			{
				format: 2,
				title: "",
				seed: 1,
				cast: [...cast.keys()].map((id) => ({ id, name: "", person: {} })),
				props: [
					...(sheet.level
						? []
						: [
								{ id: "peach", name: "", prop: "giant-peach" },
								{ id: "baby", name: "", prop: "baby" },
							]),
					...Object.entries(more).map(([id, { prop, values }]) => ({
						...(values && { values }),
						id,
						name: "",
						prop,
					})),
				],
				scenes: [
					{
						id: "s1",
						title: "",
						stage: name,
						time: "day",
						begins: {
							...(are && { are }),
							at: {
								...(begins ?? here),
								...Object.fromEntries(
									Object.entries(more).map(([id, { at }]) => [id, at]),
								),
							},
						},
						beats: events.map((it, i) => ({
							id: `b${i}`,
							events: [it]
								.flat()
								.map((one, k) => ({ id: k ? `e${i}-${k}` : `e${i}`, ...one })),
						})),
					},
				],
			},
			registered,
		);
		if (!judged.work || judged.faults.length)
			throw new Error(JSON.stringify(judged.faults));
		const [table] = timetables(judged, registered, {
			bodies: Object.fromEntries([...cast].map(([id, { body }]) => [id, body])),
		});
		if (!table) throw new Error("there is no scene");
		for (const [id, rests] of Object.entries(sheet.rests ?? {})) {
			const track = table.people.get(id)!;
			track.manners = { ...(track.manners ?? { bears: [], tells: [] }), rests };
		}
		for (const [id, bears] of Object.entries(sheet.bears ?? {})) {
			const track = table.people.get(id)!;
			track.manners = { ...(track.manners ?? { bears: [], tells: [] }), bears };
		}
		const there = setting({
			table,
			plan: stage,
			stage: { groundAt, waterAt: () => 0 },
			people: cast,
			things,
		});
		all.add(...there.objects);
		for (const [event, part] of moments) {
			const { from, to } = table.events[event]!;
			const second = Math.min(to - 1e-4, from + (to - from) * part);
			const start = performance.now();
			there.set(second);
			long += performance.now() - start;
			const scene = sceneAt(table, second);
			for (const angle of angles) {
				const now = scene.people.get("one")!;
				let [x, z] = now.at;
				let high = middle;
				if (framing === "face") high = cast.get("one")!.eyes - 0.03;
				if (framing === "both") {
					const beside = scene.people.get("two")!;
					[x, z] = [(x + beside.at[0]) / 2, (z + beside.at[1]) / 2];
				}
				const off = sheet.ahead ?? 0;
				[x, z] = [x + off * Math.sin(now.yaw), z + off * Math.cos(now.yaw)];
				const to = new THREE.Vector3(x, groundAt(x, z) + high, z);
				const turn = now.yaw + (angle * Math.PI) / 180;
				const eye = new THREE.Vector3(
					Math.sin(turn) * far,
					(sheet.over ?? (framing === "face" ? 0 : 0.12)) * far,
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
		all.remove(...there.objects);
		for (const one of cast.values()) one.dispose();
		for (const thing of things.values()) thing.dispose();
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
