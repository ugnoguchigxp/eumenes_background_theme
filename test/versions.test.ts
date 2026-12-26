/** A work and the versions of the parts that it was made with. */
import { createHash } from "node:crypto";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { bodiesOf, castOf } from "../scripts/play/acting";
import { readModel } from "../scripts/play/acting/people";
import { made as things } from "../scripts/play/made";
import momotaro from "../scripts/play/momotaro-river.json" with { type: "json" };
import { registered as everything } from "../scripts/play/registered";
import {
	check,
	edited,
	emptyWork,
	form,
	recorded,
	timetables,
	type Registered,
	type Work,
} from "../src/play";
import type { PropDrawn } from "../src/player";
import { createBaby } from "../src/props/baby";
import { createDughole } from "../src/props/dughole";
import { createGiantPeach } from "../src/props/giant-peach";
import { createHorseProp } from "../src/props/horse";
import { creatureOf } from "../src/props/horse/plan";
import { drawnBy } from "../src/props/made-drawn";
import { modelled } from "../src/props/modelled";
import { createVeil } from "../src/props/veil";
import {
	bodies,
	peachWork,
	registered as fixture,
	twoScenes,
} from "./play.fixture";

const bank = fixture.stages["river-bank"]!;
const stone = fixture.props.stone!;
/** As the fixture, with a second stage, and people. */
const registered: Registered = {
	stages: { ...fixture.stages, yard: { ...bank, version: 4 } },
	props: fixture.props,
	people: { version: 7, misasked: () => [] },
};
/** The same, some of it later. */
const later: Registered = {
	stages: { ...registered.stages, "river-bank": { ...bank, version: 2 } },
	props: { ...registered.props, stone: { ...stone, version: 2 } },
	people: { version: 8, misasked: () => [] },
};
const made = (raw: unknown = twoScenes(), by = registered) =>
	recorded(form.parse(raw), by);
const done = (work: Work, edits: unknown, by = registered) => {
	const { work: after, faults } = edited(work, edits, by);
	expect(faults).toBeUndefined();
	return after!;
};
const faultsOf = (work: Work, by: Registered) =>
	check(work, by).faults.map(({ of, kind, names }) => [of, kind, ...names]);
/** How many beats of each scene are played; none, and it is not even seen how it begins. */
const playsOf = (work: Work, by: Registered) => {
	const all = check(work, by);
	if (!all.work) throw new Error("no work");
	const tables = timetables(all, by, { bodies });
	const plays = all.scenes.map(({ plays }) => plays);
	expect(tables.map(({ scene }) => scene)).toEqual(
		work.scenes.flatMap(({ id }, i) => (plays[i] ? [id] : [])),
	);
	return plays;
};

test("a work is recorded with the version of all that it uses, and of nothing else", () => {
	const work = made();
	expect(work.madeWith).toEqual({
		stages: { "river-bank": 1 },
		props: { "giant-peach": 1 },
		people: 7,
	});
	expect(recorded(work, registered)).toEqual(work);
	expect(form.parse(work)).toEqual(work);
	expect(made(emptyWork())).toEqual(emptyWork());
	// What nobody knows has no version.
	const strange = peachWork();
	strange.props[0]!.prop = "castle";
	expect(made(strange).madeWith!.props).toEqual({});
	// Letter for letter it is the same, however it came to be recorded.
	const words = [{ op: "change", id: "e4", set: { pace: "slow" } }];
	expect(JSON.stringify(done(form.parse(twoScenes()), words))).toBe(
		JSON.stringify(done(work, words)),
	);
});

test("what is put in has the version of its day, and what was there keeps its own", () => {
	const work = done(
		made(),
		[
			{ op: "addProp", thing: { name: "石", prop: "stone" } },
			{ op: "addCast", person: { name: "おじいさん", person: {} } },
		],
		later,
	);
	expect(work.madeWith).toEqual({
		stages: { "river-bank": 1 },
		props: { "giant-peach": 1, stone: 2 },
		people: 7,
	});
	const less = done(work, [{ op: "remove", id: "peach", deeds: true }], later);
	expect(less.madeWith!.props).toEqual({ stone: 2 });
});

test("a work made with other versions is not played, and says once of each which they are", () => {
	const work = made();
	expect(faultsOf(work, registered)).toEqual([]);
	expect(playsOf(work, registered)).toEqual([4, 2]);
	expect(faultsOf(work, later)).toEqual([
		["river", "version", "stage", "river-bank", "1", "2"],
		["grandmother", "version", "people", "", "7", "8"],
	]);
	expect(playsOf(work, later)).toEqual([0, 0]);
	// (Nor is one from a later day than ours.)
	const from = made(twoScenes(), later);
	expect(faultsOf(from, registered)).toEqual([
		["river", "version", "stage", "river-bank", "2", "1"],
		["grandmother", "version", "people", "", "8", "7"],
	]);
	// It is played if nobody knows what it was made with.
	expect(faultsOf(form.parse(twoScenes()), later)).toEqual([]);
});

test("only the scenes that use what is another are not played", () => {
	const raw = twoScenes();
	raw.scenes[1]!.stage = "yard";
	raw.scenes[1]!.begins = { at: { peach: "bank" } };
	raw.scenes[1]!.beats = [
		{ id: "b5", events: [{ id: "e8", do: "wait", long: "short" }] },
	];
	const work = made(raw);
	const plays = (by: Registered) => playsOf(work, { ...registered, ...by });
	expect(plays(registered)).toEqual([4, 1]);
	expect(plays({ ...registered, stages: later.stages })).toEqual([0, 1]);
	expect(plays({ ...registered, people: later.people! })).toEqual([0, 1]);
	const peach = { ...fixture.props["giant-peach"]!, version: 2 };
	expect(plays({ ...registered, props: { "giant-peach": peach } })).toEqual([
		0, 0,
	]);
	// What else is wrong is told all the same.
	raw.scenes[0]!.beats.splice(1, 1);
	expect(faultsOf(made(raw), later).map(([, kind]) => kind)).toContain("apart");
});

test("whoever knows of it can have it made with what there is, and nobody can say what it was made with", () => {
	const work = made();
	const { fix } = check(work, later).faults[0]!;
	const anew = done(work, fix, later);
	expect(faultsOf(anew, later)).toEqual([]);
	expect(playsOf(anew, later)).toEqual([4, 2]);
	expect({ ...anew, madeWith: undefined }).toEqual({
		...work,
		madeWith: undefined,
	});
	const { madeWith } = work;
	for (const said of [madeWith, {}, 1])
		expect(
			edited(work, [{ op: "change", set: { madeWith: said } }], later).faults,
		).toMatchObject([{ kind: "fixed", names: ["madeWith"] }]);
	for (const version of [0, 1.5, "1"])
		expect(
			check({ ...work, madeWith: { ...madeWith, people: version } }, later)
				.work,
		).toBeUndefined();
});

/**
 * What hangs on a version, in short: of a stage where everything is, of a prop how it is held and lies, of a spell when
 * it goes and lands, of people who they are and how they move. If this test fails, one of these has become another. Would works that were made before
 * look or go otherwise with it? Then raise its version: a stage's in its plan.ts, the others in
 * scripts/play/registered.ts. Either way write its new letters here.
 * (Whoever changes only how something is drawn has to think of it alone: that is not seen here.)
 */
const PRINTS = {
	"river-bank 4": "69f12cb63c8d",
	"old-house 4": "564d5cfdf950",
	"bamboo-path 1": "709a6a54484f",
	"mountain-trail 1": "93efeaa2da81",
	"steam-street 1": "d31a57b2d5d7",
	"garden-pond 4": "55b2196a2a93",
	"temple-veranda 4": "3778ce17ca9c",
	"stone-square 4": "dd2f5387c216",
	"station-platform 6": "c158a7eec966",
	"station-hall 1": "322f95a5ca83",
	"station-front 1": "07ed2953791f",
	"waterfall-basin 2": "55da72228c34",
	"room 2": "4b64bc6194a9",
	"cockpit 1": "fdc5650bd54e",
	"city-park 2": "79e15ab7a603",
	"farmland 2": "74777497a7d3",
	"festival-square 2": "54c01e7ec679",
	"stone-bridge 2": "b57a0d1f5f9a",
	"edo-canal 2": "2562ef0b367a",
	"water-town 2": "5a8d51d6da56",
	"bascule-bridge 2": "dcf3120d0435",
	"dutch-canal 2": "62ced65aee7f",
	"lily-pond 2": "8dfeee468481",
	"forest-pond 2": "0129f9515d95",
	"front-steps 2": "e660b4782b0c",
	"log-yard 2": "4561e8ef42a2",
	"mud-village 2": "fd7fe0015443",
	"seaside-town 2": "e2294fd6fa5d",
	"shopping-street 2": "b056865b81db",
	"stone-quay 2": "cd4d160424fd",
	"stone-town 2": "3deb0c0bb1b5",
	"giant-peach 2": "cf802664be0f",
	"baby 2": "97e706908335",
	"chest 2": "cbe0788f3043",
	"stool 1": "a3e8aa67a8ee",
	"chair 2": "8bc149156417",
	"settle 1": "08618bc3e1bc",
	"sofa 1": "7f80a61ba4d3",
	"bed 1": "ea5a2ed00068",
	"table 1": "4bc6c4c1ba86",
	"toilet 1": "15497735cc1a",
	"kettle 2": "c88ec6ad0f50",
	"airspeed 1": "0452c7763882",
	"apple 1": "3b3455de083c",
	"blade 1": "7bee4edbd853",
	"bread 1": "c9681a983a7e",
	"coffee-tin 1": "035c503f9f0b",
	"cutting-board 1": "ea6ff5d41503",
	"dish-towel 1": "109449f68b26",
	"milk 1": "260a4baddaa1",
	"kitchen 3": "b9c5b5a9e2f9",
	"plate 1": "7c64a8a8c69d",
	"spoon 2": "34cbb08b5681",
	"tap 1": "73ce4e333504",
	"hob 1": "16e6ab6f1355",
	"fridge 1": "19c981e2b077",
	"toggle 1": "d08d09e5a5c3",
	"tub 1": "f60b6d85aa78",
	"laundry 1": "74b49a29b8fc",
	"letter 1": "0e36f62f3d44",
	"logo 1": "f228d9479a87",
	"sword 2": "7aad28b10864",
	"pistol 1": "26f36275497f",
	"shield 1": "5ec4c4494743",
	"scabbard 1": "c678208356fa",
	"staff 1": "28d605d61f12",
	"bow 1": "7caa1edbbdd3",
	"barrel 2": "b99b40539110",
	"basket 1": "c4aaef7794a8",
	"hammer 2": "a8bc7668fa4b",
	"calculator 1": "2cf3845ef416",
	"bay 1": "6e6ed2663672",
	"jetliner 2": "ad4815e2890a",
	"sheepdog 1": "a6fe2cee1f0c",
	"stovecat 1": "5eba1b3cb24f",
	"fluff 1": "fcdf954ce075",
	"fluffbot 1": "2483281ee275",
	"hand-horn 1": "6c06a3612529",
	"rug 1": "befffc585f82",
	"mug 2": "20759289100d",
	"knife 1": "5e8f8831efe8",
	"phone 1": "f1cf63d27f01",
	"casket 1": "19777f13f6bf",
	"skull 1": "af7040301524",
	"portrait 1": "346a55fa5340",
	"scales 1": "1ef26d6ddc24",
	"bicycle 1": "dfa4fdff1bd3",
	"radiator 1": "b71d8fbfd89a",
	"teleprinter 1": "2787cb2e4e06",
	"smartphone 1": "1ac1c316b21f",
	"flip-phone 1": "e6bacd38088b",
	"first-iphone 1": "85a973dd9455",
	"brick-phone 1": "08644a0792d0",
	"rotary-phone 1": "77ec2f9057d7",
	"red-payphone 1": "74e6b9a9c224",
	"payphone 1": "982a1dc5e92e",
	"podium 1": "0d193c9f89d0",
	"feast 1": "9b13f3f9fa08",
	"necklace 2": "5c9a8f37edbb",
	"veil 2": "5deb93e9631d",
	"serpent 1": "2dafdb0cb795",
	"neck 1": "4ce643c7ccda",
	"tail 2": "68dd079ef2d6",
	"housefly 1": "f1bc6fa80130",
	"comb 1": "e1fcf5e56e89",
	"chopsticks 1": "a06c6057a72c",
	"winding-key 1": "5d0a91df362b",
	"pen 1": "686ea11ad5dc",
	"wordmark 1": "b05999fb648d",
	"wrench 1": "5c5e9feca18d",
	"drivingseat 1": "a7467356316b",
	"lever 1": "97bbf43ac0da",
	"boat 1": "9766311c47a9",
	"board 1": "dd6b7c3c865d",
	"glasses 1": "98944ac72683",
	"dynamo 2": "2bee5e222ac4",
	"fieldmotor 2": "0b81c6a8ee55",
	"motorsketch 1": "f7f73708d7fa",
	"sandsketch 2": "92ffc5b3d154",
	"goatcart 3": "c8d875fd8e1e",
	"shovel 1": "b5c26939e5c7",
	"dughole 1": "483f4669eac5",
	"launchscreen 1": "aedbc1446248",
	"rocketapart 1": "1be95474a34d",
	"rocketbody 1": "924fffbdd4de",
	"sunglasses 1": "d50ff8548c15",
	"ring 1": "c1a282d594f9",
	"bracelet 1": "f68fe25a5007",
	"pendant 1": "7454462e7935",
	"people 6": "e6084a5c7842",
	"apartment-court 2": "1d5e445ef297",
	"canvas-tent 2": "961cd86c3d4b",
	"carrot 1": "d65afb971ac6",
	"horse 1": "b428c83314d8",
	"photo 1": "505eb63b6735",
	"skittles 1": "b3d7f20f8500",
	"spell fire 1": "bb76bd402155",
	"spell thunder 1": "47cde936d176",
	"spell earth 1": "153702ccfa22",
	"spell wind 1": "0c05ecfe1b99",
	"spell water 1": "ba8d274b33c2",
	"spell ice 1": "3df9e7a286cc",
	"spell change 1": "98687f57b1df",
	"spell dark 1": "7fd3e06ee571",
	"spell light 1": "3f4e57d0f319",
};
const model = join(import.meta.dir, "../scripts/people/people.bin");

test("nothing that a version stands for has changed since it got its number", async () => {
	const print = (it: unknown) =>
		createHash("sha256")
			.update(
				// (The last digits are another on another machine; the order of names says nothing.)
				JSON.stringify(it, (key, value) =>
					// (Where a lens may be is asked for by what is told as a film is, and by nothing that was there before.)
					key === "means" || key === "version" || key === "roam"
						? undefined
						: typeof value === "number"
							? Number(value.toFixed(3))
							: value && typeof value === "object" && !Array.isArray(value)
								? Object.fromEntries(Object.entries(value).sort())
								: value,
				),
			)
			.digest("hex")
			.slice(0, 12);
	const bodyOf = bodiesOf(readModel(await Bun.file(model).bytes()));
	const people = [
		momotaro.cast[0]!.person,
		...Array.from({ length: 8 }, (_, seed) => ({ seed })),
	];
	/** How a thing is held and lies, and where its halves are held and what is in it lies while it opens. */
	const heldOf = (name: string, make: () => PropDrawn) => {
		const { grips, lies, floats, opens, dispose } = make();
		dispose();
		return {
			...everything.props[name],
			grips,
			lies,
			floats,
			...(opens && {
				inside: opens.inside,
				open: [0, 0.5, 1].map((much) => opens.grips(much)),
			}),
		};
	};
	const stands: Record<string, unknown> = {
		...everything.stages,
		"giant-peach": heldOf("giant-peach", createGiantPeach),
		dughole: heldOf("dughole", createDughole),
		// (How it is built says where it stands, eats and strikes the ground.)
		horse: {
			...heldOf("horse", () => createHorseProp({})),
			built: [{}, { breed: "draft" }, { breed: "shetland", age: 0.5 }].map(
				creatureOf,
			),
		},
		baby: heldOf("baby", createBaby),
		veil: heldOf("veil", createVeil),
		...Object.fromEntries(
			Object.entries(things).map(([name, { make }]) => [
				name,
				heldOf(name, drawnBy(make)),
			]),
		),
		...Object.fromEntries(
			Object.entries(modelled).map(([name, make]) => [
				name,
				heldOf(name, make),
			]),
		),
		people: people.map((asked) => [castOf(asked), bodyOf(asked)]),
		// (When it leaves the hand, lands and is over: all that a timetable knows of it.)
		...Object.fromEntries(
			Object.entries(everything.spells!).map(([name, { times, values }]) => [
				`spell ${name}`,
				[values, times(), times(1), times(7)],
			]),
		),
	};
	const versions: Record<string, number> = {
		people: everything.people!.version,
	};
	for (const all of [everything.stages, everything.props])
		for (const [name, { version }] of Object.entries(all))
			versions[name] = version;
	for (const [name, { version }] of Object.entries(everything.spells!))
		versions[`spell ${name}`] = version;
	expect(Object.keys(stands).sort()).toEqual(Object.keys(versions).sort());
	expect(
		Object.fromEntries(
			Object.entries(stands).map(([name, it]) => [
				`${name} ${versions[name]}`,
				print(it),
			]),
		),
	).toEqual(PRINTS);
});
