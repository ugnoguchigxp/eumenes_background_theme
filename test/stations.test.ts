/** Railway stations out of values (src/algorithms/station): whatever is asked for, one can walk there, and nothing flickers. */
import { expect, test } from "bun:test";
import { randomOf } from "../src/algorithms/random";
import {
	eras,
	GROUND,
	lands,
	planned,
	shaped,
	station,
	type StationPlan,
} from "../src/algorithms/station";
import { PASS } from "../src/algorithms/station/shed";
import type { Values } from "../src/algorithms/values";
import { doubled } from "./coplanar";

/** Any values at all that may be asked for, some of them left out. */
function anyhow(k: number) {
	const next = randomOf(61, k);
	return Object.fromEntries<string | number>(
		Object.entries(station as Values).flatMap(([name, own]) => {
			if (next() < 0.35) return [] as [string, string | number][];
			if ("of" in own)
				return [[name, own.of[Math.floor(next() * own.of.length)]!]];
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

test("one gets by whatever stands on a platform, and off it", () => {
	expect(
		wrong(many, ({ asked, platforms, tracks, lanes, crossings, boards }) => [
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
			// An island has rails all round it.
			...(asked.laid === "island" && !crossings.length && !boards.length
				? ["no way over the rails"]
				: []),
			...tracks.flatMap(({ z }) =>
				platforms.some(({ front, back }) => z < front && z > back)
					? ["rails in a platform"]
					: [],
			),
		]).slice(0, 5),
	).toEqual([]);
});

test("the same values and seed make the same station, and all of it is made of numbers", () => {
	for (const { asked, plan } of many.slice(0, 12)) {
		const [one, two] = [shaped(plan), shaped(planned(asked, plan.seed))];
		// (Whole lists of numbers: as text they are compared at once.)
		const text = ({ shape, panes }: typeof one) =>
			Bun.hash(JSON.stringify([shape, panes]));
		expect(text(two)).toBe(text(one));
		for (const { position, normal } of [one.shape, one.panes])
			expect(
				position.every(Number.isFinite) && normal.every(Number.isFinite),
			).toBe(true);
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
