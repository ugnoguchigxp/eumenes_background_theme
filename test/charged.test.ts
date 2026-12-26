/** What is charged with thunder: when, how much, and that it is given back as it was. */
import { expect, test } from "bun:test";
import { Group, Mesh, MeshToonMaterial, SphereGeometry, Vector3 } from "three";
import { registered } from "../scripts/play/registered";
import { chargeable, chargedAt, chargesOf } from "../src/player/charged";
import type { PropDrawn } from "../src/player";
import { check, timetables } from "../src/play";
import { beat, bodies, body, type Loose } from "./play.fixture";

const tableOf = (...beats: Loose[][]) => {
	const judged = check(
		{
			format: 2,
			title: "槌",
			seed: 5,
			cast: ["smith", "other"].map((id) => ({
				id,
				name: id,
				person: { seed: 1 },
			})),
			props: [
				{ id: "hammer", name: "槌", prop: "hammer" },
				{ id: "mallet", name: "木槌", prop: "hammer" },
			],
			scenes: [
				{
					id: "forge",
					title: "",
					stage: "river-bank",
					time: "day",
					begins: {
						at: {
							smith: "washing-place",
							other: "bank",
							mallet: "bank",
							hammer: "washing-place",
						},
					},
					beats: beats.map((events, i) =>
						beat(
							`b${i}`,
							...events.map((it, k) => ({ id: `e${i}-${k}`, ...it }) as never),
						),
					),
				},
			],
		},
		registered,
	);
	expect(judged.faults).toEqual([]);
	if (!judged.work) throw new Error("no work");
	return timetables(judged, registered, {
		bodies: { ...bodies, smith: body, other: body },
	})[0]!;
};
const takes = { do: "pickUp", who: "smith", what: "hammer" };
const swing = { do: "use", who: "smith", what: "hammer", how: "swing" };
const thunder = { do: "cast", how: "thunder", on: "other" };
const wait = { do: "wait", long: "long" };

test("a hammer is charged that is swung as thunder falls, and again with the next while it is in hands", () => {
	const table = tableOf(
		[takes],
		[swing, thunder],
		[wait],
		[wait],
		[wait],
		[thunder],
		[wait],
	);
	const charges = chargesOf(table);
	expect([...charges.keys()]).toEqual(["hammer"]);
	const all = charges.get("hammer")!;
	const [first, second] = table.casts;
	expect(table.casts.length).toBe(2);
	expect(chargedAt(all, first!.from - 3)).toBe(0);
	expect(chargedAt(all, first!.lands!)).toBe(1);
	expect(chargedAt(all, second!.from)).toBe(0);
	expect(chargedAt(all, second!.lands!)).toBe(1);
	expect(chargedAt(all, second!.lands! + 9)).toBe(0);
	// It never leaps.
	for (let t = 0; t < second!.lands! + 9; t += 0.02)
		expect(Math.abs(chargedAt(all, t + 0.02) - chargedAt(all, t))).toBeLessThan(
			0.1,
		);
});
test("no other spell charges it, nor does thunder that nothing is swung for; what it falls on is charged", () => {
	expect(
		chargesOf(tableOf([takes], [swing, { ...thunder, how: "ice" }])).size,
	).toBe(0);
	expect(chargesOf(tableOf([thunder])).size).toBe(0);
	const struck = chargesOf(tableOf([{ ...thunder, on: "mallet" }]));
	expect([...struck.keys()]).toEqual(["mallet"]);
});

test("a thing gets materials of its own while it can be charged, and gives back what it had", () => {
	const shared = new MeshToonMaterial();
	shared.defines = { CEL_GRAIN: 2 };
	const mesh = new Mesh(new SphereGeometry(0.2), shared);
	let gone = 0;
	const thing = {
		object: new Group().add(mesh),
		grips: {},
		lies: 0,
		floats: 0,
		bulks: () => [],
		dispose: () => void gone++,
	} satisfies PropDrawn;
	const own = chargeable(thing);
	expect(own.object).toBe(thing.object);
	expect(mesh.material).not.toBe(shared);
	expect(own.charged!.round.children.length).toBe(1);
	expect(new Vector3(...own.charged!.gives).length()).toBeGreaterThan(0);
	const material = mesh.material as MeshToonMaterial;
	expect(material.defines).toMatchObject({ CEL_GRAIN: 2 });
	// It takes what is done to the first of them later on.
	shared.color.setRGB(0.5, 0.2, 0.1);
	own.charged!.set(3, 0.5);
	expect(material.color.equals(shared.color)).toBe(true);
	own.dispose();
	expect(mesh.material).toBe(shared);
	expect(gone).toBe(1);
});
