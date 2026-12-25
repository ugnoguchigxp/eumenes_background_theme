/** The hour and the weather of a scene: how a work says them, and the light that they make on a stage. */
import { expect, test } from "bun:test";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import { roofOver } from "../src/parts/weather/precipitation";
import {
	check,
	type Hour,
	sceneAt,
	type Time,
	timetables,
	type Weather,
	weathers,
} from "../src/play";
import { lightAt, type Own, perHour } from "../src/stages/hours";
import { bodies, type Loose, registered, twoScenes } from "./play.fixture";

const times = ["morning", "day", "evening", "night"] as const;
const own: Own = { sunset: 90, night: { sky: 1.7, moon: 2 }, lamps: 0.35 };
const at = (time: Time, weather: Weather = "clear") =>
	lightAt({ time, weather }, own);
const sum = (light: readonly number[]) => light.reduce((all, one) => all + one);
const all: Hour[] = times.flatMap((time) =>
	weathers.map((weather) => ({ time, weather })),
);

/** Two scenes of which each is changed so. */
const played = (first: Loose, second: Loose) => {
	const work = twoScenes();
	Object.assign(work.scenes[0]!, first);
	Object.assign(work.scenes[1]!, second);
	return check(work, registered);
};
const tablesOf = (first: Loose, second: Loose) => {
	const judged = played(first, second);
	if (!judged.work || judged.faults.length)
		throw new Error(JSON.stringify(judged.faults));
	return timetables(judged, registered, { bodies });
};
const weatherIn = (first: Loose, second: Loose) => {
	return tablesOf(first, second).map(({ weather }) => weather);
};

test("a scene that says no weather has that of the scene it goes on from, and else a clear sky", () => {
	const on = { begins: "as-left" };
	const anew = { begins: twoScenes().scenes[0]!.begins, beats: [] };
	expect(weatherIn({}, on)).toEqual(["clear", "clear"]);
	expect(weatherIn({ weather: "rain" }, on)).toEqual(["rain", "rain"]);
	expect(weatherIn({ weather: "rain" }, anew)).toEqual(["rain", "clear"]);
	expect(weatherIn({ weather: "rain" }, { ...on, weather: "snow" })).toEqual([
		"rain",
		"snow",
	]);
});

test("the light on a stage goes by the scene's hour and its weather", () => {
	const [table] = tablesOf({ time: "evening", weather: "fog" }, {});
	expect(sceneAt(table!, 0).hour).toEqual({ time: "evening", weather: "fog" });
});

test("a weather that there is not is refused, with those that there are", () => {
	const { faults } = played({ weather: "storm" }, {});
	expect(faults).toHaveLength(1);
	for (const weather of weathers)
		expect(JSON.stringify(faults[0])).toContain(weather);
});

test("under a clear sky only the evening is not as the climate has it, but for what eyes are used to", () => {
	const DAY = new Date(Date.UTC(2026, 3, 12, 3));
	for (const time of ["morning", "day", "night"] as const) {
		const plain = atmosphere(
			inputsOf(DAY, { time, season: "spring", weather: "clear" }),
		);
		const { outside, seen } = at(time);
		expect(outside).toEqual(plain);
		const more = time === "night" ? own.night : { sky: 1, moon: 1 };
		expect(seen.sun).toEqual(plain.sun);
		expect(seen.sunStrength).toBeCloseTo(plain.sunStrength * more.moon, 9);
		seen.skyAmbient.forEach((c, i) =>
			expect(c).toBeCloseTo(plain.skyAmbient[i]! * more.sky, 9),
		);
		expect(seen.glint).toBe(plain.glint);
	}
});

test("an evening's sun stands low where the stage has it go down, and all is redder than by day", () => {
	const low = (sunset: number) =>
		lightAt({ time: "evening", weather: "clear" }, { ...own, sunset }).seen;
	const [ahead, aside] = [low(0), low(90)];
	expect(ahead.elevation).toBeLessThan(8);
	expect(aside.sun[1]).toBeCloseTo(ahead.sun[1], 9);
	// (A quarter of a turn on.)
	expect(aside.sun[0]).toBeCloseTo(-ahead.sun[2], 9);
	expect(aside.sun[2]).toBeCloseTo(ahead.sun[0], 9);
	const red = ([r, , b]: readonly number[]) => r! / b!;
	const day = at("day").seen;
	expect(red(ahead.sunColour)).toBeGreaterThan(1.25 * red(day.sunColour));
	expect(red(ahead.skyAmbient)).toBeGreaterThan(1.25 * red(day.skyAmbient));
	expect(ahead.night).toBe(own.lamps!);
	expect(day.night).toBe(0);
});

test("no light lies on the water under a closed sky, and no night there is lighter than a clear one", () => {
	const clear = at("night").seen;
	for (const { time, weather } of all) {
		if (weather === "clear") continue;
		const { seen } = at(time, weather);
		expect(seen.glint).toBeLessThan(0.2);
		if (time === "night")
			expect(sum(seen.skyAmbient)).toBeLessThan(1.1 * sum(clear.skyAmbient));
	}
});

test("snow lies in winter, and nothing else than snow does it", () => {
	for (const { time, weather } of all) {
		const { seen } = at(time, weather);
		const snowy = weather === "snow";
		expect([seen.cover, seen.blossom > 0, seen.bare > 0.5]).toEqual([
			snowy ? 1 : 0,
			!snowy,
			snowy,
		]);
		expect(seen.wet > 0.5).toBe(weather === "rain");
	}
});

test("a light is worked out once for each hour and weather", () => {
	const asked: Hour[] = [];
	const of = perHour((hour) => asked.push(hour));
	const said = [...all, ...all].map(of);
	expect(asked).toEqual(all);
	expect(said.slice(all.length)).toEqual(said.slice(0, all.length));
});

test("a roof is told from the eye's place", () => {
	const dry = { left: -2, right: 3, back: -9, front: -6, eaves: 11.5 };
	expect(roofOver(dry, [1, 10, 5])).toEqual({
		way: [1, 0],
		behind: 3,
		ahead: 2,
		left: 14,
		right: -11,
		up: 1.5,
	});
});
