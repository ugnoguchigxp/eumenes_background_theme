import { expect, test } from "bun:test";
import {
	BufferAttribute,
	BufferGeometry,
	DoubleSide,
	Mesh,
	MeshBasicMaterial,
	Raycaster,
	Vector3,
} from "three";
import { routeOf, walked } from "../src/play/ways";
import { pilesOf } from "../src/stages/old-house/build";
import { oldHouse } from "../src/stages/old-house/plan";

const { marks, reach } = oldHouse;
type At = readonly [number, number];
const apart = ([a, b]: At, [c, d]: At) => Math.hypot(a - c, b - d);
const names = Object.keys(marks);
const house = pilesOf(12);
/** What stands on the floor or hangs low enough to be walked into. */
const inTheWay = house.solids.filter(
	({ low, high }) => low[1] < 1.6 && high[1] > 0.05,
);
/** Metres from a place to the nearest of them, over the floor. */
const clear = ([x, z]: At) =>
	Math.min(
		...inTheWay.map(({ low, high }) =>
			Math.hypot(
				Math.max(low[0] - x, 0, x - high[0]),
				Math.max(low[2] - z, 0, z - high[2]),
			),
		),
	);
/** Every way from one mark to another, with the places that somebody passes on it. */
const routes = names.flatMap((from) =>
	names
		.filter((to) => to !== from)
		.map((to) => {
			const route = routeOf(oldHouse, from, to)!;
			const places = walked(route.line, 0, 0, 0, {
				speed: 1,
				quickening: 1,
				turning: 3,
				// (What the hands take does not come into walking.)
				lifting: 1,
				grasp: 0.5,
				handing: 1,
			}).map(({ at }) => at);
			return { from, to, passes: route.marks, places };
		}),
);

test("from every mark to every other one leads past nobody who stands elsewhere", () => {
	expect(reach).toEqual([
		["table", "beside"],
		["step", "step-beside"],
	]);
	for (const { from, to, passes, places } of routes) {
		expect(passes).toEqual([from, to]);
		// (Half of one who stands, and half of one who walks by with the peach in their arms.)
		for (const other of names)
			if (other !== from && other !== to)
				for (const at of places)
					expect(apart(at, marks[other]!.at)).toBeGreaterThan(0.8);
	}
});

test("nobody stands or walks in the furniture", () => {
	for (const { at, spot } of Object.values(marks)) {
		expect(clear(at)).toBeGreaterThanOrEqual(0.25);
		expect(apart(at, spot)).toBeWithin(0.499, 0.651);
	}
	for (const { from, to, places } of routes)
		for (const at of places) {
			// (Who stands at the table or at the raised floor is close to it.)
			const nearEnd = [from, to].some(
				(end) => apart(at, marks[end]!.at) < 0.35,
			);
			expect(clear(at)).toBeGreaterThan(nearEnd ? 0.2 : 0.28);
		}
});

test("where a thing may lie high there is something at just that height, with room for the peach on it", () => {
	const surfaces = [house.ground, house.walls, house.things].map((pile) => {
		const { position, index } = pile.heap();
		const geometry = new BufferGeometry()
			.setAttribute("position", new BufferAttribute(position, 3))
			.setIndex(new BufferAttribute(index, 1));
		return new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
	});
	const ray = new Raycaster();
	const down = new Vector3(0, -1, 0);
	const high = Object.entries(marks).filter(([, mark]) => mark.high);
	expect(high.map(([name]) => name)).toEqual([
		"table",
		"beside",
		"step",
		"step-beside",
	]);
	for (const [, { spot, high: top = 0 }] of high)
		for (let k = 0; k <= 16; k++) {
			// (The middle, and all round as far as its leaves reach.)
			const [turn, out] = [(k / 16) * Math.PI * 2, k ? 0.27 : 0];
			const from = new Vector3(
				spot[0] + Math.cos(turn) * out,
				top + 0.6,
				spot[1] + Math.sin(turn) * out,
			);
			ray.set(from, down);
			const hit = ray.intersectObjects(surfaces)[0]!;
			expect(Math.abs(hit.point.y - top)).toBeLessThan(0.012);
		}
});

test("a house is the same for the same seed, and another for another", () => {
	const things = (seed: number) => pilesOf(seed).things.heap().position;
	expect(things(12)).toEqual(things(12));
	expect(things(13)).not.toEqual(things(12));
});
