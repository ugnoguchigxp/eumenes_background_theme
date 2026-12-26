import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
	type Layout,
	type LayoutName,
	layouts,
} from "../src/algorithms/grounds/layouts";
import { stairsOf, upAt } from "../src/algorithms/grounds/stairs";
import { shapes } from "../src/algorithms/rooms";
import type { Event, StagePlan } from "../src/play";
import { linesOf } from "../src/play/passing";
import type { Standing } from "../src/play/standing";
import { routeOf, walked } from "../src/play/ways";
import { bambooPath } from "../src/stages/bamboo-path/plan";
import { groundAt as groveGround } from "../src/stages/bamboo-path/ground";
import { cockpitStages } from "../src/stages/rooms/cockpit-plan";
import { gardenPond } from "../src/stages/garden-pond/plan";
import { groundAt as pondGround } from "../src/stages/garden-pond/ground";
import { groundPlans } from "../src/stages/grounds/plan";
import { kitchen } from "../src/stages/kitchen/plan";
import {
	groundAt as trailGround,
	MIDDLE as TRAIL,
	route as trail,
} from "../src/stages/mountain-trail/ground";
import { bends, mountainTrail } from "../src/stages/mountain-trail/plan";
import { styleNames } from "../src/rooms";
import { roomStages } from "../src/stages/rooms/plan";
import {
	groundAt as stationGround,
	stations,
	type StationStage,
} from "../src/stages/station/plan";
import { randomOf } from "../src/algorithms/random";
import { eras, lands } from "../src/algorithms/station";
import { groundAt as shopsGround } from "../src/stages/steam-street/ground";
import { steamStreet } from "../src/stages/steam-street/plan";
import { groundAt as squareGround } from "../src/stages/stone-square/ground";
import { stoneSquare } from "../src/stages/stone-square/plan";
import { groundAt as verandaGround } from "../src/stages/temple-veranda/ground";
import { templeVeranda } from "../src/stages/temple-veranda/plan";
import { groundAt as basinGround } from "../src/stages/waterfall-basin/ground";
import { waterfallBasin } from "../src/stages/waterfall-basin/plan";
import { body } from "./play.fixture";

/** The layouts of squares, with as many steps as each may have. */
const grounds = Object.entries(layouts).map(([name, layout]) => {
	const { stairs }: Layout = layout;
	const steps = stairsOf(layout, stairs?.most ?? 0);
	return [
		name,
		[
			groundPlans[name as LayoutName],
			(x: number, z: number) => upAt(steps, stairs?.half ?? 0, x, z),
		],
	] as const;
});
const { room } = roomStages;
const { cockpit } = cockpitStages;
/** A room of each style, of each shape, and as small as may be asked for. */
const rooms = Object.entries({
	...Object.fromEntries(styleNames.map((style) => [style, { style }])),
	...Object.fromEntries(
		shapes.map((shape) => [shape, { shape, pillars: 4, doorOpen: 0.6 }]),
	),
	"small room": { wide: 0, deep: 0 },
}).map(
	([name, asked]) => [`${name}, a room`, [room.as!(asked), () => 0]] as const,
);
type Values = Record<string, number | string>;
const railwayWith = (called: string, name: StationStage, asked: Values) =>
	[
		`${called}, ${name}`,
		[
			stations[name].as!(asked),
			(x: number, z: number) => stationGround(name, x, z, asked),
		],
	] as const;
/** Stations of each land and each time, as their platforms may lie, and some of whatever was drawn by lot. */
const railway = (Object.keys(stations) as StationStage[]).flatMap((name) => [
	...lands.flatMap((land) =>
		eras.map((built, i) => {
			const laid = ["side", "facing", "island", "terminus"][
				(i + (land === "west" ? 2 : 0)) % 4
			]!;
			const asked = { land, built, seen: built, laid };
			return railwayWith(`${land} ${built} ${laid}`, name, asked);
		}),
	),
	...Array.from({ length: 12 }, (_, i) => {
		const chance = randomOf(i, 5);
		const asked = Object.fromEntries(
			Object.entries(stations[name].values!)
				.filter(() => chance() < 0.7)
				.map(([value, own]) => {
					if ("of" in own)
						return [value, own.of[Math.floor(chance() * own.of.length)]!];
					if ("longest" in own) return [value, "駅".repeat(own.longest)];
					const much = own.least + chance() * (own.most - own.least);
					return [value, own.whole ? Math.round(much) : much];
				}),
		);
		return railwayWith(`by lot ${i}`, name, asked);
	}),
]);
/** The stages that are cut out of places (../src/stages/cut.ts), the kitchen, the rooms and the squares, each with how high its ground is. */
const stages: Record<
	string,
	readonly [StagePlan, (x: number, z: number) => number]
> = {
	...Object.fromEntries(grounds),
	...Object.fromEntries(rooms),
	"bamboo-path": [bambooPath, groveGround],
	"garden-pond": [gardenPond, pondGround],
	kitchen: [kitchen, () => 0],
	cockpit: [cockpit, () => 0],
	"narrow cockpit": [cockpit.as!({ wide: 0 }), () => 0],
	"wide cockpit": [cockpit.as!({ wide: 9, style: "classic" }), () => 0],
	...Object.fromEntries(railway),
	"mountain-trail": [mountainTrail, trailGround],
	"steam-street": [steamStreet, shopsGround],
	"stone-square": [stoneSquare, squareGround],
	"temple-veranda": [templeVeranda, verandaGround],
	"waterfall-basin": [waterfallBasin, basinGround],
};
const each = test.each(
	Object.entries(stages).map(([name, [plan, ground]]) => ({
		name,
		plan,
		ground,
	})),
);

type At = readonly [number, number];
const apart = ([a, b]: At, [c, d]: At) => Math.hypot(a - c, b - d);
/** The marks that one can stand on. */
const stoodOn = ({ marks, ways }: StagePlan) =>
	Object.entries(marks).filter(([name]) =>
		ways.some(({ between }) => between.includes(name)),
	);
/** Where a place is on the picture of a shot, 0 to 1 from its left and from its top. */
function seen(
	{ eye, to, fov }: StagePlan["shots"][string],
	[x, y, z]: readonly [number, number, number],
) {
	const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 1000);
	camera.position.set(...eye);
	camera.lookAt(...to);
	camera.updateMatrixWorld();
	const at = new Vector3(x, y, z);
	const far = at.distanceTo(camera.position);
	at.project(camera);
	return {
		x: (at.x + 1) / 2,
		y: (1 - at.y) / 2,
		/** How much of the picture's height a face there takes. */
		face: 0.25 / (2 * far * Math.tan((fov * Math.PI) / 360)),
	};
}

each(
	"$name: from every mark to every other one passes nobody",
	({ name, plan }) => {
		const all = stoodOn(plan);
		// (Between the counter and those at the table one goes by closer than out of doors, but touches nobody.)
		const least = plan.narrow ? 0.5 : 0.79;
		for (const [from] of all)
			for (const [to] of all) {
				if (from === to) continue;
				const route = routeOf(plan, from, to)!;
				expect(route.marks, `${from} to ${to} in ${name}`).toEqual([from, to]);
				for (const { at } of walked(route.line, 0, 0, 0, body))
					for (const [other, mark] of all)
						if (other !== from && other !== to)
							expect(apart(at, mark.at)).toBeGreaterThan(least);
			}
	},
);

each("$name: one walks on even ground", ({ plan, ground }) => {
	const all = stoodOn(plan);
	for (const [from] of all)
		for (const [to] of all) {
			if (from === to) continue;
			const { line } = routeOf(plan, from, to)!;
			const steps = walked(line, 0, 0, 0, body).map(({ at }) => at);
			for (const [i, at] of steps.entries())
				if (i)
					expect(
						Math.abs(ground(...at) - ground(...steps[i - 1]!)),
					).toBeLessThan(0.12 + 0.4 * apart(at, steps[i - 1]!));
		}
	for (const [, { at, spot }] of all) {
		expect(apart(at, spot)).toBeWithin(0.499, 0.651);
		expect(Math.abs(ground(...at) - ground(...spot))).toBeLessThan(0.06);
	}
	for (const [a, b] of plan.reach ?? [])
		expect(apart(plan.marks[a]!.at, plan.marks[b]!.at)).toBeWithin(0.85, 1.1);
});

each(
	"$name: two who go by each other step over no edge",
	({ plan, ground }) => {
		const all = stoodOn(plan).map(([name]) => name);
		const found: string[] = [];
		for (const from of all)
			for (const to of all) {
				if (from === to) continue;
				const goes = (who: string, to: string): Event => ({
					id: who,
					do: "walk",
					who,
					to,
				});
				const events = [goes("one", to), goes("two", from)];
				const at = new Map(Object.entries({ one: from, two: to }));
				const lines = linesOf(events, plan, { at } as Standing);
				const { aside } = lines.get(events[0]!)!;
				// (In a small room they do not.)
				expect(!aside).toBe(!!plan.narrow);
				if (!aside) continue;
				for (const { at, yaw } of walked(aside, 0, 0, 0, body)) {
					const [x, z] = [Math.cos(yaw), -Math.sin(yaw)];
					// (As far as the outer edges of their feet. To the edge of a step that they go up one may come 2 cm before the other.)
					const off = [-0.13, 0.13].map((far) =>
						Math.min(
							...[-0.02, 0, 0.02].map((on) =>
								Math.abs(
									ground(at[0] + far * x - on * z, at[1] + far * z + on * x) -
										ground(...at),
								),
							),
						),
					);
					if (!(Math.max(...off) < 0.1)) found.push(`${from} ${to}: ${at}`);
				}
			}
		expect(found).toEqual([]);
	},
);

each(
	"$name: all who stand there are in the shots of all of it",
	({ plan, ground }) => {
		const { wide, above, ...close } = plan.shots;
		for (const [name, { at }] of stoodOn(plan)) {
			const foot = ground(...at);
			for (const shot of [wide, above])
				for (const high of [0, 1.8]) {
					const { x, y } = seen(shot, [at[0], foot + high, at[1]]);
					expect([name, high, x > 0.02 && x < 0.98]).toEqual([
						name,
						high,
						true,
					]);
					expect([name, high, y > 0.02 && y < 0.98]).toEqual([
						name,
						high,
						true,
					]);
				}
		}
		// Those within reach of one another are who talks: a shot shows their faces so large that one can read them.
		for (const pair of plan.reach ?? [])
			expect(
				Object.values(close).some((shot) =>
					pair.every((name) => {
						const { at } = plan.marks[name]!;
						const { x, y, face } = seen(shot, [
							at[0],
							ground(...at) + 1.5,
							at[1],
						]);
						return x > 0.05 && x < 0.95 && y > 0.05 && y < 0.9 && face > 0.09;
					}),
				),
			).toBe(true);
	},
);

test("the mountain path's plan bends as the way does in the land", () => {
	for (let x = -18; x <= 18; x += 0.5)
		expect(
			Math.abs(trail.atX(TRAIL[0] + x).z - TRAIL[1] - bends(x)),
		).toBeLessThan(0.06);
});

test("one goes twenty metres and more on foot, from one end of a long way to the other", () => {
	for (const [plan, called] of [
		[bambooPath, "grove"],
		[mountainTrail, "trail"],
		[steamStreet, "shops"],
	] as const) {
		const { line } = routeOf(plan, `${called}-start`, `${called}-end`)!;
		const steps = walked(line, 0, 0, 0, body).map(({ at }) => at);
		const long = steps.reduce(
			(sum, at, i) => sum + (i ? apart(at, steps[i - 1]!) : 0),
			0,
		);
		expect(long).toBeWithin(24, 26);
	}
});
