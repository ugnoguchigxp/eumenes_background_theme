/** What throws sparks as it runs: where, from when on, and that they are where the thing is. */
import { expect, test } from "bun:test";
import { Group, Matrix4, Mesh, type ShaderMaterial, Vector3 } from "three";
import { registered } from "../scripts/play/registered";
import { check, timetables } from "../src/play";
import type { PropDrawn } from "../src/player";
import { setting } from "../src/player/scene";
import { grinding } from "../src/props/modelled/grinding";
import { models } from "../src/props/modelled/plans";
import { beat, bodies, body } from "./play.fixture";

const runs = models.dynamo.runs[""];
const middle = [0, 0.7, 0] as const;
const amounts = (round: Group) => {
	const all: number[] = [];
	round.traverse((it) => {
		if (it instanceof Mesh)
			all.push((it.material as ShaderMaterial).uniforms.uAmount!.value);
	});
	return all;
};

test("sparks come once it runs, fly the way that the ring goes, and their light does not flicker", () => {
	const own = grinding(runs, runs.grinds, middle);
	own.set(-1);
	expect(Math.max(...amounts(own.round))).toBe(0);
	expect(Math.max(...own.light(-1).colour)).toBe(0);
	own.set(2);
	expect(Math.min(...amounts(own.round))).toBe(1);
	const ways = own.round.children.flatMap((it) =>
		it instanceof Mesh
			? [(it.material as ShaderMaterial).uniforms.uWay!.value as Vector3]
			: [],
	);
	// (It turns with the clock: up on the left, where the first brush is, and down on the right.)
	expect(ways.map(({ y }) => Math.sign(y))).toEqual([1, -1]);
	let turns = 0;
	const bright = (t: number) => own.light(t).colour[1];
	for (let t = 1; t < 11; t += 0.02)
		if ((bright(t + 0.02) - bright(t)) * (bright(t) - bright(t - 0.02)) < 0)
			turns++;
	// (There and back counts for one.)
	expect(turns / 2 / 10).toBeLessThan(3);
	const on = new Group().add(own.round);
	own.dispose();
	expect(on.children).toEqual([]);
});

test("on a stage they are where the thing is, from when it has come open", () => {
	const judged = check(
		{
			format: 2,
			title: "火花",
			seed: 5,
			cast: [{ id: "one", name: "人", person: { seed: 1 } }],
			props: [{ id: "machine", name: "機械", prop: "dynamo" }],
			scenes: [
				{
					id: "class",
					title: "",
					stage: "river-bank",
					time: "day",
					begins: { at: { one: "washing-place", machine: "bank" } },
					beats: [
						beat("a", { id: "x0", do: "wait", long: "long" }),
						beat("b", { id: "x1", do: "comeOpen", what: "machine" }),
						beat("c", { id: "x2", do: "wait", long: "long" }),
					],
				},
			],
		},
		registered,
	);
	expect(judged.faults).toEqual([]);
	const table = timetables(judged as never, registered, {
		bodies: { ...bodies, one: body },
	})[0]!;
	const round = new Group();
	const seconds: number[] = [];
	const thing: PropDrawn = {
		object: new Group(),
		grips: {},
		lies: 0.7,
		floats: 0,
		bulks: () => [],
		runs: (own) => void seconds.push(own),
		sparks: {
			round,
			light: () => ({ at: [0, 0, 1], colour: [1, 1, 1], dark: 0 }),
		},
		dispose() {},
	};
	const own = setting({
		table: { ...table, people: new Map() },
		plan: registered.stages["river-bank"]!,
		stage: { groundAt: () => 0.5, waterAt: () => 0 },
		people: new Map(),
		things: new Map([["machine", thing]]),
	});
	expect(own.air).toContain(round);
	const { from } = table.opens.get("machine")!;
	own.set(from - 0.5);
	expect(round.visible).toBe(false);
	expect(own.shines(from - 0.5)).toEqual([]);
	own.set(from + 1);
	expect(seconds.at(-1)).toBeCloseTo(1, 6);
	expect(round.visible).toBe(true);
	expect(round.matrix.equals(thing.object.matrix)).toBe(true);
	expect(round.matrix.equals(new Matrix4())).toBe(false);
	const [light] = own.shines(from + 1);
	const at = new Vector3(0, 0, 1).applyMatrix4(thing.object.matrix);
	expect(new Vector3(...light!.at).distanceTo(at)).toBeLessThan(1e-6);
	own.dispose();
});
