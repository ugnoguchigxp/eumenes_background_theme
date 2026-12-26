/** What a work asks of its things: how large they are and what they are like. */
import { expect, test } from "bun:test";
import { Box3, type Mesh, type Object3D } from "three";
import { valueOf, wordOf, wrong } from "../scripts/play/japanese";
import { made } from "../scripts/play/made";
import { registered as everything } from "../scripts/play/registered";
import { choiceOf } from "../src/algorithms/values";
import {
	check,
	digest,
	edited,
	sceneAt,
	timetables,
	type Judgement,
	type Registered,
	type Work,
} from "../src/play";
import { createBaby } from "../src/props/baby";
import { createGiantPeach } from "../src/props/giant-peach";
import { bodies, houseWork, registered as house } from "./house.fixture";
import { theatre } from "./show.fixture";

const { chest, stool, kettle } = everything.props;
const registered: Registered = {
	...house,
	props: {
		...house.props,
		baby: everything.props.baby!,
		chest: chest!,
		stool: stool!,
		kettle: kettle!,
	},
};
type Asked = Record<string, unknown>;
/** The house, with a chest in place of the peach. */
const boxed = (values?: Asked) => {
	const work = houseWork();
	Object.assign(work.props[0]!, { prop: "chest", ...(values && { values }) });
	return work;
};
const judged = (raw: unknown) => {
	const all = check(raw, registered);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all as Judgement;
};

test("what is asked of a thing is in its table, or it is said what would do", () => {
	expect(judged(boxed()).faults).toEqual([]);
	expect(judged(boxed({ wide: 0.5, lid: "round" })).faults).toEqual([]);
	const asked = { wide: 2, lid: "domed", colour: "red", high: 0.3 };
	const { work, faults, scenes } = judged(boxed(asked));
	expect(faults.map(({ step, of, why, may }) => [step, of, why, may])).toEqual([
		[2, "peach", "wide of peach goes from 0.25 to 0.65, not 2", undefined],
		[2, "peach", "lid of peach cannot be domed", ["flat", "round"]],
		[2, "peach", "no such value: colour", Object.keys(chest!.values!)],
	]);
	// It is there to be seen, and nothing is played.
	expect(scenes[0]).toMatchObject({ plays: 0 });
	expect(scenes[0]!.opening).toBeDefined();
	for (const { fix } of faults) {
		const after = edited(work, fix, registered);
		expect(after.work!.props[0]!.values).toEqual({ wide: 0.65, high: 0.3 });
		expect(judged(after.work).faults).toEqual([]);
	}
});

test("where nothing may be asked, or nothing of what is asked will do, the fix asks for nothing", () => {
	const work = houseWork();
	Object.assign(work.props[0]!, { values: { wide: 0.3 } });
	const [first, ...more] = judged(work).faults;
	expect(first).toMatchObject({ why: "no such value: wide", may: [] });
	expect(more).toEqual([]);
	const { work: after } = edited(
		work as unknown as Work,
		first!.fix,
		registered,
	);
	expect(after!.props[0]).toEqual(houseWork().props[0] as never);
	// What every object has is no value either.
	expect(judged(boxed({ constructor: 1 })).faults).toHaveLength(1);
	const strange = JSON.parse('{ "__proto__": 1 }') as Asked;
	expect(judged(boxed(strange)).work.props[0]!.values).toEqual({});
});

test("values have a form: names with a number, a word or a text that is not long", () => {
	const many = Object.fromEntries(
		Array.from({ length: 25 }, (_, i) => [`v${i}`, 1]),
	);
	for (const values of [
		{ wide: null },
		{ wide: { most: 1 } },
		{ wide: "x".repeat(2001) },
		{ wide: Infinity },
		many,
	])
		expect(check(boxed(values), registered)).toMatchObject({
			faults: [{ step: 1 }],
		});
});

test("what is in a thing fits into it", () => {
	const { faults, scenes } = judged(boxed({ wide: 0.25 }));
	expect(faults).toMatchObject([
		{
			step: 3,
			of: "home",
			kind: "tooLarge",
			why: "baby does not fit into peach: it takes 0.30 × 0.13 × 0.14 metres, wide, high and deep, and there is room for 0.20 × 0.34 × 0.31",
		},
	]);
	expect(scenes[0]).toMatchObject({ plays: 0 });
	expect(scenes[0]!.opening).toBeDefined();
	const work = boxed();
	Object.assign(work.props[1]!, { prop: "stool" });
	expect(judged(work).faults).toMatchObject([{ kind: "tooLarge" }]);
	// A kettle does as a rule, and not if its spout would come out at the side.
	for (const [values, wrong] of [
		[undefined, []],
		[{ wide: 0.2, spout: 0.09 }, ["tooLarge"]],
	] as const) {
		const work = boxed({ wide: 0.4 });
		Object.assign(work.props[1]!, {
			prop: "kettle",
			...(values && { values }),
		});
		expect(judged(work).faults.map(({ kind }) => kind)).toEqual([...wrong]);
	}
	// Beside each other it does not matter how large they are.
	const { at } = work.scenes[0]!.begins as { at: Record<string, string> };
	at.baby = "door";
	work.scenes[0]!.beats = [];
	expect(judged(work).faults).toEqual([]);
});

test("what the check takes for the size of the peach and the baby is about what is drawn", () => {
	for (const [name, drawn] of [
		["giant-peach", createGiantPeach()],
		["baby", createBaby()],
	] as const) {
		const box = new Box3();
		drawn.object.updateMatrixWorld(true);
		drawn.object.traverseVisible((it: Object3D) => {
			const mesh = it as Mesh;
			if (mesh.isMesh && mesh.castShadow) box.expandByObject(mesh, true);
		});
		const { size } = everything.props[name]!.room!({});
		const own = [
			box.max.x - box.min.x,
			box.max.y - box.min.y,
			box.max.z - box.min.z,
		];
		for (const [i, much] of own.entries())
			expect(Math.abs(much - size[i]!)).toBeLessThan(0.01);
		drawn.dispose();
	}
});

test("a chest that was handed over opens towards whoever has it now, and a peach stays as it was", () => {
	for (const [prop, turned] of [
		["chest", false],
		["giant-peach", true],
	] as const) {
		const work = houseWork();
		work.props[0]!.prop = prop;
		const [scene] = work.scenes;
		const deed = (id: string, event: Asked) => ({
			id: `x${id}`,
			events: [{ id, ...event }],
		});
		scene!.beats = [
			deed("a", { do: "pickUp", who: "grandmother", what: "peach" }),
			deed("b", {
				do: "give",
				who: "grandmother",
				what: "peach",
				to: "grandfather",
			}),
			deed("c", { do: "putDown", who: "grandfather", what: "peach" }),
			deed("d", { do: "open", who: "grandfather", what: "peach" }),
		];
		const all = judged(work);
		expect(all.faults).toEqual([]);
		const [table] = timetables(all, registered, { bodies });
		const { things } = sceneAt(table!, table!.to);
		for (const what of ["peach", "baby"])
			expect("turned" in things.get(what)!).toBe(turned);
	}
});

test("while a work is watched, a chest can be put in or taken out where nobody has seen it", () => {
	const chest = { id: "new", name: "箱", prop: "chest" };
	const work = houseWork() as unknown as Work;
	const played = { scene: "home", beat: "b2" };
	const kinds = (from: Work, edit: unknown) =>
		edited(from, [edit], registered, played).faults?.map(({ kind }) => kind);
	expect(kinds(work, { op: "addProp", thing: chest })).toBeUndefined();
	const more = { ...work, props: [...work.props, chest] };
	expect(kinds(more, { op: "remove", id: "new" })).toBeUndefined();
	const seen = { op: "change", id: "peach", set: { prop: "chest" } };
	expect(kinds(work, seen)).toEqual(["played"]);
	const wide = { op: "change", id: "peach", set: { values: { wide: 0.5 } } };
	expect(kinds(boxed() as unknown as Work, wide)).toEqual(["played"]);
});

test("a thing is made with what is asked of it, and anew when that is another", async () => {
	const { show, log } = theatre(registered);
	const put = async (values?: Asked) => {
		await show.put(judged(boxed(values)), 0);
		return log.splice(0).filter((it) => it.startsWith("chest"));
	};
	expect(await put({ wide: 0.5 })).toEqual(['chest {"wide":0.5}']);
	expect(await put({ wide: 0.5 })).toEqual([]);
	expect((await put({ wide: 0.6 })).toSorted()).toEqual(
		["chest goes", 'chest {"wide":0.6}'].toSorted(),
	);
	expect((await put()).toSorted()).toEqual(["chest", "chest goes"]);
});

test("whoever writes is told of every value, how far it goes and what it is as a rule", () => {
	const text = digest(everything);
	for (const [name, { make }] of Object.entries(made)) {
		// (No work can bring one of what is built into stages.)
		if (everything.props[name]!.built) {
			expect(text.split("\nProps, ")[1]).not.toContain(`\n- ${name} (`);
			continue;
		}
		const own = text.slice(text.indexOf(`- ${name} (`)).split("\n- ")[0]!;
		for (const [value, it] of Object.entries(make.values)) {
			expect(own).toContain(`\n  ${value}, `);
			expect(own).toContain(
				`usually ${it.usual === "" ? "none" : it.usual}: ${it.means}`,
			);
			expect(own).toContain(choiceOf(it, " or "));
		}
	}
});

test("people read it in Japanese", () => {
	for (const { label, make } of Object.values(made)) {
		expect(label).not.toMatch(/[a-z]/);
		for (const [name, it] of Object.entries(make.values)) {
			expect(valueOf(name)).not.toMatch(/[a-z]/);
			for (const word of "of" in it ? it.of : [])
				expect(wordOf(word)).not.toMatch(/[a-z]/);
		}
	}
	const { faults } = judged(boxed({ wide: 2, lid: "vaulted", colour: "red" }));
	expect(faults.map((one) => wrong(one, () => "箱"))).toEqual([
		"箱の幅は0.25〜0.65です。2にはできません。",
		"箱の蓋は「vaulted」にできません。使えるのは、平ら、丸いです。",
		"小道具や魔法の値「色」は、ここにはありません。使えるのは、幅、奥行き、高さ、蓋、帯、材料です。",
	]);
});
