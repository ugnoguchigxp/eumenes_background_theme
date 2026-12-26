import { expect, test } from "bun:test";
import {
	apartFromRoom,
	chosenOutside,
	outsideValues,
	planOutside,
} from "../src/algorithms/outside";
import { check, edited, type Edit, type Work, withOwn } from "../src/play";
import { roomFor, roomStages } from "../src/stages/rooms/plan";
import { lightOf } from "../src/stages/rooms/light";
import { registered } from "../scripts/play/registered";
import example from "../scripts/play/two-rooms.json" with { type: "json" };

const { room } = roomStages;

test("a view never enters the plan or the room cache key", () => {
	const home = { style: "japanese", window: "sliding", shape: "bay" };
	const before = roomFor(home);
	expect(chosenOutside({})).toBeUndefined();
	expect(
		chosenOutside({ outside: "plain", season: "auto", outsideSeed: 1 }),
	).toBeUndefined();
	for (const outside of outsideValues.outside.of) {
		const asked = {
			...home,
			outside,
			season: "autumn",
			outsideTurn: 34,
			outsideHeight: 3,
			farView: "forest",
			outsideSeed: 471,
		};
		expect(apartFromRoom(asked).room).toEqual(home);
		expect(roomFor(asked)).toBe(before);
		expect(room.as!(asked)).toEqual(room.as!(home));
	}
});

test("the same world goes on through the next window and stays in place across seasons", () => {
	const view = {
		...chosenOutside({ outside: "garden", farView: "mountains" })!,
		clear: 5,
	};
	const made = planOutside(view, 29);
	expect(made.far).toBe("mountains");
	expect(made.sites).toEqual(
		planOutside(
			{ ...view, season: "winter", outsideTurn: 60, outsideHeight: 5 },
			29,
		).sites,
	);
	expect(made.sites).not.toEqual(planOutside(view, 30).sites);
	for (const outside of outsideValues.outside.of) {
		const plan = planOutside({ ...view, outside, clear: 8 }, 17);
		const bad = plan.sites.filter(
			({ x, z, wide, high, deep, yaw }) =>
				Math.hypot(x, z) - Math.hypot(wide, deep) / 2 <= 8 ||
				![x, z, wide, high, deep, yaw].every(Number.isFinite) ||
				Math.min(wide, high, deep) <= 0,
		);
		expect(bad).toEqual([]);
		if (outside === "space") {
			expect(plan.sites).toEqual([]);
			expect(plan.far).toBe("sky");
		}
	}
});

test("the season is independent of precipitation, space stays dry", () => {
	const { planned } = roomFor();
	const noon = { time: "day", weather: "clear" } as const;
	const snow = { time: "day", weather: "snow" } as const;
	const view = chosenOutside({ outside: "yard" })!;
	expect(lightOf(planned, 1, view)(snow, 0).outside.bare).toBe(1);
	const winter = lightOf(planned, 1, { ...view, season: "winter" })(
		noon,
		0,
	).outside;
	expect(winter.bare).toBe(1);
	expect(winter.cover).toBe(0);
	const spring = lightOf(planned, 1, { ...view, season: "spring" })(
		snow,
		0,
	).outside;
	expect(spring.blossom).toBeGreaterThan(0.5);
	expect(spring.snow).toBeGreaterThan(0);
	const space = lightOf(planned, 1, {
		...view,
		outside: "space",
		season: "winter",
	});
	expect(space(noon, 0)).toEqual(space(snow, 0));
	expect(space({ time: "day", weather: "rain" }, 0).outside.rain).toBe(0);
	expect(space(noon, 1).lamp).toBeGreaterThan(space(noon, 0).lamp);
});

test("a room keeps its choices on subsequent edits and mistakes are reported with repairs", () => {
	const values = {
		style: "japanese",
		window: "sliding",
		outside: "pond",
		farView: "mountains",
		season: "autumn",
	};
	function workWith(changes: Record<string, number | string>) {
		const work = structuredClone(example) as unknown as Work;
		work.stages!["tea-room"]!.values = { ...values, ...changes };
		return work;
	}
	const work = workWith({});
	expect(check(work, registered).faults).toEqual([]);
	expect(withOwn(work, registered).stages["tea-room"]!.values).toEqual(
		room.values,
	);
	const wrong = workWith({
		outsideSeed: 2.6,
		outsideHeight: 70,
		season: "mist",
		outside: "desert",
	});
	const { faults } = check(wrong, registered);
	expect(
		faults.filter((f) => f.of === "tea-room" && f.step === 2),
	).toHaveLength(4);
	const done = edited(wrong, faults[0]!.fix as Edit[], registered);
	expect(done.faults).toBeUndefined();
	expect(done.work!.stages!["tea-room"]!.values).toEqual({
		style: "japanese",
		window: "sliding",
		farView: "mountains",
		outsideSeed: 3,
		outsideHeight: 60,
	});
	expect(() => chosenOutside({ outsideSeed: 2.6 })).toThrow(RangeError);
	expect(() => chosenOutside({ outside: "desert" })).toThrow(RangeError);
});
