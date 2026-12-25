/** People by number alone act a whole scene in numbers: they walk, pick a peach up, carry it up a bank, put it down. */
import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { acting } from "../scripts/play/acting/act";
import { grips, skin } from "../src/props/giant-peach/shape";
import {
	acts,
	asked,
	both,
	frontOf,
	largest,
	palmOf,
	placed,
	player,
	talkative,
	times,
} from "./acting.fixture";

const people = acts.map(({ who, pace }) => player(who, undefined, pace));

test("both palms are on their grips when the thing is taken, while it is carried, and when it is let go", () => {
	const miss = largest();
	const jump = largest();
	for (const [who, one] of people.entries()) {
		const palms = both.map((side) => ({ side, palm: palmOf(one, side) }));
		const [up, down] = [one.table.events[2]!, one.table.events[5]!];
		const { lifting, grasp } = one.built.body;
		const [has, lets] = [
			up.from + lifting * grasp,
			down.from + lifting * (1 - grasp),
		];
		const check = (second: number, thing: Matrix4) => {
			const body = placed(one, one.at(second));
			for (const { side, palm } of palms) {
				const at = body.shape(palm);
				const middle = new Vector3();
				for (let i = 0; i < at.length; i += 3)
					middle.add(new Vector3().fromArray(at, i));
				const grip = new Vector3(...grips[side].palm).applyMatrix4(thing);
				miss.put(
					grip.distanceTo(middle.divideScalar(at.length / 3)),
					who,
					second,
				);
			}
		};
		for (const [at, before] of [
			[has, true],
			[lets, false],
		] as const) {
			// Whichever side of the moment it is on, the thing is where it lies and where the hands have it.
			const [held, free] = before ? [1e-5, -1e-5] : [-1e-5, 1e-5];
			const { now, around } = one.scene(at + free);
			const lies = around.lying("peach", now.lift!.lies);
			check(at + free, lies);
			const { holds } = one.at(at + held);
			check(at + held, holds!);
			const [a, b] = [lies, holds!].map((it) =>
				new Vector3().setFromMatrixPosition(it),
			);
			jump.put(a!.distanceTo(b!), who, at);
		}
		for (const second of times(one, 0.23, has, lets))
			check(second, one.at(second).holds!);
	}
	miss.below(0.01);
	jump.below(0.001);
}, 60_000);

test("where one event ends and another begins not a joint is elsewhere", () => {
	const jump = largest();
	for (const who of [8, 11, 20, 21, 23])
		for (const does of [undefined, talkative]) {
			const one = player(asked[who]!, does);
			for (const { from, to } of one.table.events)
				for (const second of [from, to]) {
					const [before, after] = [-1e-6, 1e-6].map((by) =>
						placed(one, one.at(second + by)).joints(),
					);
					for (const [j, at] of before!.entries())
						jump.put(at.distanceTo(after![j]!), who, second);
				}
		}
	jump.below(0.001);
}, 60_000);

test("where one scene ends and the next goes on from it nobody is elsewhere, nor is the thing", () => {
	const jump = largest();
	for (const [who, one] of people.entries()) {
		const [end, start] = one.meeting();
		const [a, b] = [end, start].map((acted) => [
			...placed(one, acted).joints(),
			new Vector3().setFromMatrixPosition(acted.holds!),
		]);
		for (const [i, at] of a!.entries()) jump.put(at.distanceTo(b![i]!), who, 0);
	}
	jump.below(0.001);
});

test("the thing does not go into belly or breast", () => {
	const deep = largest();
	for (const [who, one] of people.entries()) {
		const front = frontOf(one);
		expect(front.at.length).toBeGreaterThan(150);
		const [up, down] = [one.table.events[2]!, one.table.events[5]!];
		for (const second of times(one, 0.11, up.from, down.to)) {
			const { now } = one.scene(second);
			if (!now.holds) continue;
			const acted = one.at(second);
			const back = acted.holds!.clone().invert();
			const at = placed(one, acted).shape(front);
			for (let i = 0; i < at.length; i += 3) {
				const place = new Vector3().fromArray(at, i).applyMatrix4(back);
				const far = place.length();
				if (far > 0.21) continue;
				const [x, y, z] = place.divideScalar(far).toArray();
				const out = skin(Math.acos(y / 1), Math.atan2(x, z));
				deep.put(Math.hypot(...out) - far, who, second);
			}
		}
	}
	deep.below(0.01);
}, 60_000);

test("a time looks the same whatever was asked for before it", () => {
	for (const one of people.slice(0, 6)) {
		const all = [...times(one, 1.37)];
		const [there, back] = [acting(one.built), acting(one.built)];
		const forth = all.map((second) => one.at(second, there));
		const other = all
			.toReversed()
			.map((second) => {
				// (And asked twice, as whoever looks at a thing in somebody's hands is.)
				one.at(second, back);
				return one.at(second, back);
			})
			.toReversed();
		for (const [i, a] of forth.entries()) {
			const b = other[i]!;
			expect(b.root.elements).toEqual(a.root.elements);
			expect(b.holds?.elements).toEqual(a.holds?.elements);
			expect(b.stance.hips.toArray()).toEqual(a.stance.hips.toArray());
			for (const [name, turn] of a.stance.turns)
				expect(b.stance.turns.get(name)!.toArray()).toEqual(turn.toArray());
		}
	}
});

test("what is held is in the same place whatever they look at", () => {
	for (const one of people.slice(0, 6)) {
		const act = acting(one.built);
		const [up, down] = [one.table.events[2]!, one.table.events[5]!];
		for (const second of times(one, 0.43, up.from, down.to)) {
			const { now, around } = one.scene(second);
			const { looks: _, ...rest } = now;
			const other = { ...rest, looks: { at: "washing-place", how: 1 } };
			const [a, b] = [rest, other].map((it) => act(it, second, around).holds);
			expect(b?.elements).toEqual(a?.elements);
		}
	}
});
