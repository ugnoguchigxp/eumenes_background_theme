/** What startles somebody: in the work, on the clock, and in how their body goes. */
import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { check, sceneAt, timetables, type Judgement } from "../src/play";
import { player, placed, times, FRAME, both } from "./acting.fixture";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat, body, peachWork, type Loose } from "./play.fixture";

const she = "grandmother";
/** The work on the river, with something after she has gone to the peach. */
const after = (...events: Loose[]) => {
	const work = peachWork();
	work.scenes[0]!.beats.splice(2, 9, beat("s", ...events));
	return work;
};
const startle = (how: string, who = she) => ({
	id: "x1",
	do: "startle",
	who,
	how,
});
const say = (text: string) => ({ id: "x2", do: "say", who: she, text });
const faults = (raw: unknown) => check(raw, registered).faults;
const long = (raw: unknown, saying?: (text: string) => number) => {
	const [table] = timetables(check(raw, registered) as Judgement, registered, {
		bodies,
		...(saying && { saying }),
	});
	const { from, to } = table!.events.find(({ id }) => id === "x1")!;
	return { table: table!, from, to, long: to - from };
};

test("one starts back in no time, and sits on the ground for as long as somebody is heard, but not for ever", () => {
	const back = long(after(startle("back"))).long;
	const least = long(after(startle("down"))).long;
	const rising = 0.62 * body.lifting;
	expect(back).toBeCloseTo(1.6);
	expect(least).toBeCloseTo(0.8 + 2.2 + rising);
	const heard = after(startle("down"), say("ひゃあ。"));
	expect(long(heard, () => 5).long).toBeCloseTo(5 + rising);
	expect(long(heard, () => 30).long).toBeCloseTo(0.8 + 9 + rising);
	const { table, from, to } = long(heard);
	const now = (t: number) => sceneAt(table, t).people.get(she)!.startle;
	expect(now(from - 0.01)).toBeUndefined();
	expect(now(from + 1)).toMatchObject({ how: "down", since: 1 });
	expect(now(to + 0.01)).toBeUndefined();
});

test("nobody falls with their hands full, nor while they do something else", () => {
	expect(faults(after(startle("down"), say("ひゃあ。")))).toEqual([]);
	const held = houseWork();
	const { beats } = held.scenes[0]!;
	beats[4] = beat("b5", startle("down"));
	beats.length = 5;
	expect(faults(held)).toMatchObject([
		{ step: 3, of: "x1", kind: "held", why: expect.stringContaining("baby") },
	]);
	beats[4] = beat("b5", startle("back"));
	expect(faults(held)).toEqual([]);
	const walks = { id: "x3", do: "walk", who: she, to: "washing-place" };
	expect(faults(after(startle("back"), walks))).toMatchObject([
		{ step: 3, kind: "busy" },
	]);
});

const people = [
	{ seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } },
	{ seed: 22, sex: 1, age: 30, body: { height: 2.4 } },
	{ seed: 21, sex: -1, age: 40, body: { height: -2.4 } },
	{ seed: 23, sex: 1, age: 50, body: { weight: 3 } },
];
const one = (how: string) => [
	[{ do: "startle", how }],
	[{ do: "say", text: "ああ、びっくりした。" }],
	[{ do: "startle", how }],
	[{ do: "walk", to: "shallows" }],
];

test.each(["back", "down"])(
	"whoever is startled goes there and back without a leap: %s",
	(how) => {
		for (const who of people) {
			const actor = player(who, { beats: one(how), first: 1 });
			let last: Vector3[] | undefined;
			for (const second of times(actor, FRAME)) {
				const { now } = actor.scene(second);
				const bones = placed(actor, actor.at(second));
				const at = ["head", "hips"]
					.concat(both.flatMap((side) => [`${side}_hand`, `${side}_foot`]))
					.map((name) => bones.joint(name));
				// (Thrown up, a hand goes as fast as six metres a second.)
				if (last && !now.walk)
					for (const [i, it] of at.entries())
						expect(it.distanceTo(last[i]!)).toBeLessThan(i > 1 ? 0.11 : 0.06);
				last = at;
			}
		}
	},
	60_000,
);

test("startle back keeps elbows below shoulders and wrists naturally bent", () => {
	for (const who of people) {
		const actor = player(who, { beats: one("back"), first: 1 });
		const [first] = actor.table.events;
		const acted = actor.at(first!.from + 0.5);
		const { bones } = acted;
		for (const side of both) {
			const shoulder = bones.at(`${side}_arm`);
			const elbow = bones.at(`${side}_elbow`);
			expect(elbow.y).toBeLessThan(shoulder.y - 0.15);
			const qHand = bones.turns.get(`${side}_hand`)!;
			const lower = bones
				.rest(`${side}_hand`)
				.clone()
				.sub(bones.rest(`${side}_elbow`))
				.normalize();
			const spin =
				2 *
				Math.atan2(new Vector3(qHand.x, qHand.y, qHand.z).dot(lower), qHand.w);
			const round = Math.atan2(Math.sin(spin), Math.cos(spin));
			const swing = qHand
				.clone()
				.multiply(new Quaternion().setFromAxisAngle(lower, round).invert());
			const swingDeg =
				(2 * Math.acos(Math.min(1, Math.abs(swing.w))) * 180) / Math.PI;
			expect(swingDeg).toBeLessThan(55);
		}
	}
});

test("whoever has fallen sits on the ground with both hands on it, and stands where they stood when they are up", () => {
	for (const who of people) {
		const actor = player(who, { beats: one("down"), first: 1 });
		const [first] = actor.table.events;
		const joint = (t: number, name: string) =>
			placed(actor, actor.at(t)).joint(name);
		const stood = joint(0, "hips");
		const sits = joint(first!.from + 2, "hips");
		expect(stood.y - sits.y).toBeGreaterThan(0.45);
		for (const side of both) {
			const [hand, foot] = [`${side}_hand`, `${side}_foot`].map((name) =>
				joint(first!.from + 2, name),
			);
			expect(Math.abs(hand!.y - foot!.y)).toBeLessThan(0.3);
		}
		const { x, y, z } = joint(first!.to, "hips");
		expect(new Vector3(x, y, z).distanceTo(stood)).toBeLessThan(0.05);
	}
});
