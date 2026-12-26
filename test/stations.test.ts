/** Railway stations out of values (src/algorithms/station): whatever is asked for, one can walk there, and nothing flickers. */
import { expect, test } from "bun:test";
import { lift } from "../src/algorithms/climbs";
import { randomOf } from "../src/algorithms/random";
import {
	eras,
	GROUND,
	lands,
	planned,
	shaped,
	station,
	type StationPlan,
	vaultAt,
} from "../src/algorithms/station";
import { PASS } from "../src/algorithms/station/shed";
import type { WordedValues } from "../src/algorithms/values";
import { doubled } from "./coplanar";

/** Any values at all that may be asked for, some of them left out. */
function anyhow(k: number) {
	const next = randomOf(61, k);
	return Object.fromEntries<string | number>(
		Object.entries(station as WordedValues).flatMap(([name, own]) => {
			if (next() < 0.35) return [] as [string, string | number][];
			if ("of" in own)
				return [[name, own.of[Math.floor(next() * own.of.length)]!]];
			if ("longest" in own)
				return [[name, "駅のなまえ".slice(0, 1 + next() * 4)]];
			const at = own.least + (own.most - own.least) * next();
			return [[name, own.whole ? Math.round(at) : at]];
		}),
	);
}
const many = Array.from({ length: 200 }, (_, k) => {
	const asked = anyhow(k);
	return { asked, plan: planned(asked, k) };
});
const wrong = (
	all: readonly { asked: object; plan: StationPlan }[],
	of: (plan: StationPlan) => readonly string[],
) =>
	all.flatMap(({ asked, plan }) =>
		of(plan).map((what) => `${what} in ${JSON.stringify(asked)}`),
	);

test("no column stands on the rails, in anyone's way beside them, or over a hole", () => {
	expect(
		wrong(many, ({ platforms, sheds, holes }) =>
			sheds.flatMap(({ on, xs, zs }) => {
				const { front, back, rails, x } = platforms[on]!;
				return zs.flatMap((z) => [
					...(rails.front && front - z < PASS - 1e-6
						? ["too near before"]
						: []),
					...(rails.back && z - back < PASS - 1e-6 ? ["too near behind"] : []),
					...(z > front || z < back ? ["beside the platform"] : []),
					...xs.flatMap((at) => [
						...(at < x[0] || at > x[1] ? ["past its end"] : []),
						...(holes.some(
							(it) =>
								it.on === on &&
								at > it.x[0] &&
								at < it.x[1] &&
								z > it.z[0] &&
								z < it.z[1],
						)
							? ["in a hole"]
							: []),
					]),
				]);
			}),
		).slice(0, 5),
	).toEqual([]);
});

test("one great roof stands clear of the rails and of the ways out, over all of them, and ends where something goes over", () => {
	const some = many.filter(({ plan }) => plan.vault);
	expect(some.length).toBeGreaterThan(8);
	expect(
		wrong(some, ({ vault, platforms, tracks, gaps, crossings, sheds }) => {
			const { xs, front, back, rib } = vault!;
			const [from, to] = [xs[0]!, xs.at(-1)!];
			const ends = platforms.flatMap((it) => [it.front, it.back]);
			return [
				...tracks.flatMap(({ z }) =>
					Math.min(front - z, z - back) - rib / 2 < 1.9
						? ["a train does not get by its columns"]
						: [],
				),
				...(front < Math.max(...ends) || back > Math.min(...ends)
					? ["a platform goes out from under it"]
					: []),
				...gaps.flatMap(({ way }) =>
					xs.some((x) => x > way[0] - 0.3 && x < way[1] + 0.3)
						? ["in the way out"]
						: [],
				),
				...crossings.flatMap(({ kind, x, half }) =>
					kind !== "passage" && x + half > from && x - half < to
						? [`a ${kind} goes through it`]
						: [],
				),
				...sheds.flatMap((it) =>
					it.to > from + 0.5 && it.from < to - 0.5 ? ["a roof under it"] : [],
				),
				...tracks.flatMap(({ z }) =>
					vaultAt(vault!, z)! < 4.6 ? ["too low for a train"] : [],
				),
			];
		}).slice(0, 5),
	).toEqual([]);
});

/** Narrow platforms and short ones, on which there is not room for all that is asked for. */
const tight = [
	{ laid: "island", tracks: 3, wide: 4 },
	{ laid: "island", tracks: 5, wide: 4.2 },
	{ laid: "island", tracks: 4, long: 22.5, size: "great", lifts: 1 },
	{
		laid: "facing",
		built: "1980",
		wide: 3,
		exit: "down",
		escalators: "up",
		crossing: "boards",
	},
	{ rows: "wall", built: "1980", size: "small" },
	{ rows: "wall", size: "small", roof: "butterfly" },
].map((asked) => ({ asked, plan: planned(asked, 1) }));
const all = [...many, ...tight];

test("one gets by whatever stands on a platform, and off it", () => {
	expect(
		wrong(all, ({ asked, platforms, tracks, lanes, boards }) => [
			...lanes.flatMap(({ on, z, wide }) => {
				const own = platforms[on];
				if (!own) return [];
				return [
					...(own.rails.front && own.front - (z + wide / 2) < PASS
						? ["no way before the stairs"]
						: []),
					...(own.rails.back && z - wide / 2 - own.back < PASS
						? ["no way behind the stairs"]
						: []),
				];
			}),
			// To each of them, not to one alone: an island has rails all round it, and those that face each other between them.
			...((asked.laid === "island" || asked.laid === "facing") && !boards.length
				? platforms.flatMap((_, on) =>
						lanes.some((it) => it.on === on)
							? []
							: [`no way to platform ${on}`],
					)
				: []),
			...tracks.flatMap(({ z }) =>
				platforms.some(({ front, back }) => z < front && z > back)
					? ["rails in a platform"]
					: [],
			),
		]).slice(0, 5),
	).toEqual([]);
});

test("a platform is open only where something goes down, and no lift stands past its end", () => {
	expect(
		wrong(all, ({ platforms, holes, lanes, flights, crossings }) => [
			...holes.flatMap(({ on, x, z }) =>
				lanes.some(
					(it) =>
						it.down &&
						it.on === on &&
						Math.abs(it.z - (z[0] + z[1]) / 2) < 0.2 &&
						it.x > x[0] - 0.1 &&
						it.x < x[1] + 0.1,
				) ||
				flights.some(
					(it) =>
						it.kind === "lift" &&
						it.on === on &&
						it.x > x[0] - 0.1 &&
						it.x < x[1] + 0.1,
				)
					? []
					: [`a hole with nothing in it, on ${on}`],
			),
			...flights.flatMap(({ kind, on, x, asked, y }) => {
				const own = platforms[on];
				if (kind !== "lift" || !own) return [];
				const near = crossings.toSorted(
					(a, b) => Math.abs(a.x - x) - Math.abs(b.x - x),
				)[0]!;
				const { long } = lift(asked, 0);
				// (The foot of one that goes up is on its far side.)
				const far = y < 0 ? x + Math.sign(x - near.x) * long : x;
				return far > own.x[0] + 1 && far < own.x[1] - 1
					? []
					: [`a lift past the end, on ${on}`];
			}),
		]).slice(0, 5),
	).toEqual([]);
});

test("who asks for one of how to leave and how to cross gets that, and the other goes with it", () => {
	for (const [asked, exit, crossing] of [
		[{ crossing: "none" }, "level", "none"],
		[{ crossing: "boards", laid: "facing" }, "level", "boards"],
		[{ crossing: "passage", laid: "facing" }, "down", "passage"],
		[{ exit: "down", laid: "facing" }, "down", "passage"],
		[{ exit: "level", laid: "facing" }, "level", "boards"],
	] as const) {
		const { asked: own, told } = planned(asked, 1);
		expect({ ...asked, exit: own.exit, crossing: own.crossing }).toEqual({
			...asked,
			exit,
			crossing,
		});
		expect(told.filter(({ what }) => what in asked)).toEqual([]);
	}
});

test("a roof along a wall has the wall", () => {
	for (const land of lands)
		for (const built of eras) {
			const plan = planned({ land, built, size: "small", rows: "wall" }, 1);
			const [shed] = plan.sheds;
			const { back, high } = plan.platforms[shed!.on]!;
			expect([land, built, shed!.walled]).toEqual([land, built, true]);
			// (There are faces as high as the roof right at its back.)
			const { position } = shaped(plan).shape;
			let top = 0;
			for (let i = 0; i < position.length; i += 3)
				if (Math.abs(position[i + 2]! - (back + 0.23)) < 0.002)
					top = Math.max(top, position[i + 1]! - high);
			expect(top).toBeGreaterThan(2.3);
		}
});

test("the same values and seed make the same station, and all of it is made of numbers", () => {
	for (const { asked, plan } of all)
		for (const { position, normal } of (({ shape, panes }) => [shape, panes])(
			shaped(plan),
		))
			expect([
				asked,
				position.every(Number.isFinite) && normal.every(Number.isFinite),
			]).toEqual([asked, true]);
	for (const { asked, plan } of many.slice(0, 12)) {
		const [one, two] = [shaped(plan), shaped(planned(asked, plan.seed))];
		// (Whole lists of numbers: as text they are compared at once.)
		const text = ({ shape, panes }: typeof one) =>
			Bun.hash(JSON.stringify([shape, panes]));
		expect(text(two)).toBe(text(one));
	}
});

test("nothing is built far below the ground but what one goes down to", () => {
	for (const { plan } of many.slice(0, 40)) {
		if (plan.holes.length) continue;
		const { position } = shaped(plan).shape;
		let low = 0;
		for (let i = 1; i < position.length; i += 3)
			low = Math.min(low, position[i]!);
		expect(low).toBeGreaterThan(GROUND - 1.2);
	}
});

test.each(lands.flatMap((land) => eras.map((built) => [land, built] as const)))(
	"no two faces lie in one plane at a station of %s in %s",
	(land, built) => {
		for (const more of [
			{ laid: "island" },
			{ laid: "side", exit: "up", crossing: "bridge", tracks: 1 },
			{
				laid: "facing",
				exit: "down",
				crossing: "passage",
				escalators: "both",
				wide: 9,
			},
			{
				laid: "island",
				exit: "up",
				crossing: "over",
				size: "great",
				lifts: 2,
				tracks: 2,
			},
			{ laid: "facing", exit: "level", crossing: "boards", ramp: 1 },
			{ laid: "terminus", roof: "hall" },
			{ laid: "side", roof: "hall", tracks: 1, crossing: "none" },
			{ laid: "facing", rows: "wall", wide: 5 },
		]) {
			const { shape, panes } = shaped(
				planned({ land, built, long: 70, ...more }, 3),
			);
			expect(
				[...doubled(shape), ...doubled(panes)].map((it) => ({
					...more,
					...it,
				})),
			).toEqual([]);
		}
	},
);
