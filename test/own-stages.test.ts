/** Stages that a work makes for itself out of registered ones: they are checked, played and kept as any other. */
import { expect, test } from "bun:test";
import {
	check,
	edited,
	madeOf,
	playedAt,
	recorded,
	timetables,
	withOwn,
	type Edit,
	type Registered,
	type Work,
} from "../src/play";
import { registered as everything } from "../scripts/play/registered";
import { plansByName } from "../src/stages/plans";
import sample from "../scripts/play/two-rooms.json" with { type: "json" };
import { bodies, registered as fixture, twoScenes } from "./play.fixture";

const bank = fixture.stages["river-bank"]!;
/** A bank that may be asked for wider, and says so. */
const wider: Registered["stages"][string] = {
	...bank,
	version: 3,
	values: {
		wide: { means: "how wide", usual: 1, least: 1, most: 9 },
		sky: { means: "what is over it", usual: "blue", of: ["blue", "grey"] },
	},
	as: ({ wide = 1 }) => ({ ...bank, means: `${Number(wide)} wide` }),
};
const registered: Registered = {
	...fixture,
	stages: { ...fixture.stages, wider },
};
type Own = NonNullable<Work["stages"]>;
/** The work of the fixture, its scenes on a stage of its own. */
const on = (stages: Own, stage = "home") => {
	const work = twoScenes() as unknown as Work;
	return {
		...work,
		stages,
		scenes: work.scenes.map((it) => ({ ...it, stage })),
	};
};
const faultsOf = (raw: unknown) =>
	check(raw, registered).faults.map(({ of, kind, names }) => [
		of,
		kind,
		...names,
	]);

test("listing stages and making one of a work's own plan only the stage it uses, once", () => {
	const built: string[] = [];
	const stages = plansByName(["wider", "unused"], (name) => {
		built.push(name);
		return wider;
	});
	const all = { ...fixture, stages };
	const work = on({ home: { like: "wider", values: { wide: 4 } } });
	expect(Object.keys(stages)).toEqual(["wider", "unused"]);
	expect(built).toEqual([]);
	expect(check(work, all).faults).toEqual([]);
	const own = withOwn(work, all).stages;
	expect(Object.keys(own)).toEqual(["wider", "unused", "home"]);
	expect(own.home!.means).toBe("4 wide");
	expect(own.wider).toBe(stages.wider);
	expect(built).toEqual(["wider"]);
	expect(own.unused).toBe(stages.unused);
	expect(built).toEqual(["wider", "unused"]);
});

test("scenes are played on a stage that the work has made, as on the one that it is made of", () => {
	const work = on({ home: { like: "wider", values: { wide: 4 } } });
	const judged = check(work, registered);
	expect(judged.faults).toEqual([]);
	const all = withOwn(work, registered);
	expect(all.stages.home!.means).toBe("4 wide");
	expect(all.stages.wider).toBe(wider);
	const tables = timetables(judged as never, registered, { bodies });
	const plain = check(on({}, "river-bank"), registered);
	const others = timetables(plain as never, registered, { bodies });
	expect(tables.map(({ stage }) => stage)).toEqual(["home", "home"]);
	expect(tables.map(({ from, to }) => [from, to])).toEqual(
		others.map(({ from, to }) => [from, to]),
	);
	expect(madeOf(work, "home")).toEqual({ like: "wider", values: { wide: 4 } });
	expect(madeOf(work, "wider")).toEqual({ like: "wider" });
	// (Nothing is made for a work without any.)
	expect(withOwn({}, registered)).toBe(registered);
});

test("what is asked of it and is not to be had is told of, and put right", () => {
	const work = on({
		home: { name: "うち", like: "wider", values: { wide: 40, sky: "green" } },
	});
	const { faults } = check(work, registered);
	expect(faults.map(({ of, step }) => [of, step])).toEqual([
		["home", 2],
		["home", 2],
	]);
	const { work: right, faults: none } = edited(
		work,
		faults[0]!.fix as Edit[],
		registered,
	);
	expect(none).toBeUndefined();
	expect(right!.stages!.home).toEqual({
		name: "うち",
		like: "wider",
		values: { wide: 9 },
	});
	expect(faultsOf(right)).toEqual([]);
});

test("a stage of a work is called as nothing else, and is made of one that takes values", () => {
	expect(
		faultsOf(on({ "river-bank": { like: "wider", values: {} } }, "wider")),
	).toEqual([["river-bank", "twice", "river-bank"]]);
	const made = on({ home: { like: "river-bank", values: {} } });
	expect(faultsOf(made)).toEqual([["home", "missing", "stage", "river-bank"]]);
	expect(check(made, registered).faults[0]!.may).toEqual(["wider"]);
	expect(faultsOf(on({}))[0]!.slice(1)).toEqual(["missing", "stage", "home"]);
	// (What is told of is still the same for whoever plans it and whoever draws it.)
	const taken = on({ "river-bank": { like: "wider", values: { wide: 4 } } });
	expect(withOwn(taken, registered).stages["river-bank"]!.means).toBe("4 wide");
	expect(madeOf(taken, "river-bank").like).toBe("wider");
});

test("a work is recorded with the version of what its stages are made of", () => {
	const work = recorded(
		on({ home: { like: "wider", values: {} } }),
		registered,
	);
	expect(work.madeWith!.stages).toEqual({ wider: 3 });
	const later = {
		...registered,
		stages: { ...registered.stages, wider: { ...wider, version: 4 } },
	};
	expect(check(work, later).faults.map(({ kind }) => kind)).toContain(
		"version",
	);
});

test("the stage of what has been played stays as it is, and that of what comes later may change", () => {
	const wide = (home: number, later: number): Own => ({
		home: { like: "wider", values: { wide: home } },
		later: { like: "wider", values: { wide: later } },
	});
	const work = on(wide(4, 4));
	const [first] = work.scenes;
	const { cast } = work;
	const later: Work["scenes"][number] = {
		...first!,
		id: "later-on",
		stage: "later",
		beats: [
			{
				id: "last",
				events: [
					{ id: "word", do: "say", who: cast[0]!.id, text: "おしまい。" },
				],
			},
		],
	};
	work.scenes = [first!, later];
	const judged = check(work, registered);
	expect(judged.faults).toEqual([]);
	const [table] = timetables(judged as never, registered, { bodies });
	const played = playedAt([table!], table!.to - 0.1);
	const changed = (stages: Own) =>
		edited(
			work,
			[{ op: "change", set: { stages } }],
			registered,
			played,
		).faults?.map(({ kind }) => kind);
	expect(changed(wide(4, 7))).toBeUndefined();
	expect(changed(wide(7, 4))).toEqual(["played"]);
});

test("the sample plays in two rooms of its own", () => {
	expect(check(sample, everything).faults).toEqual([]);
	const { stages } = withOwn(sample as unknown as Work, everything);
	expect(stages["tea-room"]!.instead).toBeUndefined();
	expect(stages["tower-room"]!.instead).toBeUndefined();
});

test("the room is asked for in a style, by an edit like any other", () => {
	const work = on({}, "river-bank");
	const stages = {
		study: { name: "書斎", like: "room", values: { style: "medieval" } },
	};
	const done = edited(work, [{ op: "change", set: { stages } }], everything);
	expect(done.faults).toBeUndefined();
	const { means, marks } = withOwn(done.work!, everything).stages.study!;
	expect(means).toContain("castle");
	expect(Object.keys(marks)).toEqual(
		Object.keys(everything.stages.room!.marks),
	);
});
