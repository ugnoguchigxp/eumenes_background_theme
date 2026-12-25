import { expect, test } from "bun:test";
import { Group, PerspectiveCamera, Vector3 } from "three";
import { quake } from "../film/quake";

const RADIANS = Math.PI / 180;
const frames = Array.from({ length: 300 }, (_, i) => i / 30);
const most = (of: (time: number) => number, from: number, to: number) =>
	Math.max(
		...frames.filter((t) => t >= from && t < to).map((t) => Math.abs(of(t))),
	);
function standing() {
	const camera = new PerspectiveCamera(35, 16 / 9, 0.1, 50);
	camera.position.set(1, 1.5, 4);
	camera.lookAt(0, 1.2, 0);
	return camera;
}

test("a quake is still outside its time, rattles up and down first, then swings and dies away", () => {
	const { at } = quake({ seed: 4, from: 1, lasts: 8, rattles: 1.5 });
	for (const t of [-3, 0, 1, 9, 9.9])
		expect(Object.values(at(t))).toEqual([0, 0, 0, 0, 0]);
	expect(most((t) => at(t).right, 1, 2.5)).toBe(0);
	expect(most((t) => at(t).roll, 1, 2.5)).toBe(0);
	const [first, main, last] = [
		[1, 2.5],
		[3.3, 5.8],
		[8.5, 9],
	].map(([from, to]) => most((t) => at(t).up, from!, to!));
	expect(first).toBeGreaterThan(0);
	expect(main).toBeGreaterThan(first! * 1.5);
	expect(last).toBeLessThan(main! * 0.15);
});
test("each value of a quake does what it says, and none goes further than asked", () => {
	const asked = { seed: 7, lasts: 10, sway: 0.2, heave: 0.1, turn: 3, roll: 2 };
	const { at } = quake(asked);
	const reach = (it = at) => ({
		right: most((t) => it(t).right, 0, 10),
		up: most((t) => it(t).up, 0, 10),
		pitch: most((t) => it(t).pitch, 0, 10),
		yaw: most((t) => it(t).yaw, 0, 10),
		roll: most((t) => it(t).roll, 0, 10),
	});
	const far = reach();
	const limits = {
		right: 0.2,
		up: 0.1,
		pitch: 3 * RADIANS,
		yaw: 3 * RADIANS,
		roll: 2 * RADIANS,
	};
	for (const [way, limit] of Object.entries(limits))
		expect(far[way as keyof typeof far]).toBeWithin(limit * 0.4, limit);
	expect(at(4)).toEqual(quake(asked).at(4));
	expect(at(4)).not.toEqual(quake({ ...asked, seed: 8 }).at(4));
	expect(quake({ ...asked, strength: 2 }).at(4).right).toBeCloseTo(
		2 * at(4).right,
	);
	expect(quake({ ...asked, from: 3 }).at(7).yaw).toBeCloseTo(at(4).yaw);
	expect(reach(quake({ ...asked, strength: 0 }).at).right).toBe(0);
	expect(reach(quake({ ...asked, roll: 0 }).at).roll).toBe(0);
	const turns = (hz: number) => {
		const it = quake({ ...asked, hz, rough: 0 }).at;
		const signs = frames.slice(75, 180).map((t) => Math.sign(it(t).right));
		return signs.filter((sign, i) => i > 0 && sign !== signs[i - 1]).length;
	};
	expect(turns(3)).toBeGreaterThan(turns(1) * 2);
	// (One that begins at once, with neither rattle nor growth.)
	const blow = quake({ seed: 1, lasts: 1, rattles: 0, grows: 0, fades: 0 });
	expect(most((t) => blow.at(t).right, 0, 1)).toBeGreaterThan(0.03);
	expect(blow.at(1).right).toBe(0);
});
test("a shaken camera leaves the given one as it is, and any frame can be drawn by itself", () => {
	const shake = quake({ seed: 3, lasts: 8 });
	const camera = standing();
	const own = () => [
		...camera.position.toArray(),
		...camera.quaternion.toArray(),
	];
	const before = own();
	const pose = (t: number) => {
		const { position, quaternion } = shake.camera(camera, t);
		return [...position.toArray(), ...quaternion.toArray()];
	};
	const all = frames.map(pose);
	for (const i of [120, 3, 90, 90, 299, 45])
		expect(pose(i / 30)).toEqual(all[i]!);
	expect(own()).toEqual(before);
	expect(pose(8.5)).toEqual(before);
	const shaken = shake.camera(camera, 3);
	expect(shaken.position.distanceTo(camera.position)).toBeCloseTo(
		Math.hypot(shake.at(3).right, shake.at(3).up),
	);
	expect(shaken.projectionMatrix).toEqual(camera.projectionMatrix);
	// One that is carried by something else is seen from where that has it.
	const cart = new Group();
	cart.position.set(5, 0, 0);
	cart.add(camera);
	expect(shake.camera(camera, 0).position.x).toBeCloseTo(6);
});
test("the picture of a stage is shaken as a camera is, but for its roll", () => {
	const shake = quake({ seed: 3, lasts: 8 });
	const yours = {
		eye: [1, 1.5, 4],
		to: [0, 1.2, 0],
		fov: 35,
	} as const;
	expect(shake.seen(yours, 9)).toBe(yours);
	const { eye, to, fov } = shake.seen(yours, 3);
	const camera = shake.camera(standing(), 3);
	expect(new Vector3(...eye).distanceTo(camera.position)).toBeCloseTo(0);
	const ahead = new Vector3(...to).sub(new Vector3(...eye));
	expect(ahead.length()).toBeCloseTo(Math.hypot(1, 0.3, 4));
	expect(ahead.angleTo(camera.getWorldDirection(new Vector3()))).toBeCloseTo(0);
	expect(fov).toBe(35);
});
test("a quake refuses values that make none", () => {
	const lasts = 4;
	for (const wrong of [
		{ lasts: 0 },
		{ lasts: Infinity },
		{ lasts, hz: 0 },
		{ lasts, rough: 1.2 },
		{ lasts, sway: -1 },
		{ lasts, strength: Number.NaN },
		{ lasts, rattles: 2, fades: 3 },
	])
		expect(() => quake({ seed: 1, ...wrong })).toThrow(RangeError);
	expect(() => quake({ seed: 1, lasts }).at(Number.NaN)).toThrow(RangeError);
});
