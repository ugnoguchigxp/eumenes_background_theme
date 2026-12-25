import { expect, test } from "bun:test";
import { settled, short } from "../scripts/people/asked";
import { beards, blends } from "../scripts/people/choices";
import { huesOf, twoColoured } from "../scripts/people/cloths";
import { costumes, worlds } from "../scripts/people/costumes";
import { hairKinds, hats } from "../scripts/people/hair";
import { another, parts, reset } from "../scripts/people/page-parts";
import { closet, understood } from "../scripts/people/understood";
import { common, garments } from "../scripts/people/wear-kinds";
import { laid } from "../scripts/people/worlds/world";

const named = (list: readonly { name: string }[]) =>
	list.map(({ name }) => name);
const all = worlds.flatMap((world) =>
	world.roles.map((role) => ({
		world,
		role,
		costume: `${world.name}.${role.name}`,
	})),
);
const seeds = Array.from({ length: 12 }, (_, i) => 100 + i * 37);

test("a world speaks only of what there is", () => {
	for (const { world, role, costume } of all) {
		const of = (list: readonly { name: string }[], names?: string[]) => {
			for (const name of names ?? [])
				expect([costume, name, named(list).includes(name)]).toEqual([
					costume,
					name,
					true,
				]);
		};
		expect(role.women ?? role.men).toBeDefined();
		for (const set of [role.women, role.men]) {
			of(garments.top, set?.top);
			of(garments.over, set?.over?.[1]);
			of(garments.bottom, set?.bottom);
			of(closet.shoes, set?.shoes);
			of(closet.pattern, set?.patterns);
			of(hats, set?.hat?.[1]);
			for (const slot of laid) of(closet[slot], set?.[slot]?.[1]);
		}
		of(closet.overPattern, role.overPatterns);
		of(closet.bottomPattern, role.bottomPatterns);
		of(closet.blocks, role.blocks?.[1]);
		of(closet.overBlocks, role.overBlocks?.[1]);
		of(closet.mark, role.mark?.[1]);
		of(hats, role.hat?.[1]);
		for (const slot of laid) of(closet[slot], role[slot]?.[1]);
		of([{ name: "none" }, ...beards], role.beard?.[1]);
		of(closet.glasses, role.glasses?.[1]);
		of(closet.necklace, role.necklace?.slice(1).flat() as string[]);
		if (Array.isArray(role.belt)) of(closet.belt, role.belt);
		of(hairKinds, [...(role.hairs?.women ?? []), ...(role.hairs?.men ?? [])]);
		of(hairKinds, world.unknown);
		if (world.blend) of(blends, [world.blend]);
	}
	const names = named(costumes);
	expect(new Set(names).size).toBe(names.length);
	const clothes = Object.values(garments).flatMap((list) =>
		named(list.slice(1)),
	);
	expect(new Set(clothes).size).toBe(clothes.length);
});

test("whoever is asked for by a costume is one of those it is for, and has all of it on", () => {
	for (const { world, role, costume } of all)
		for (const seed of seeds) {
			const { sex, age, wear, look, hair } = settled({ seed, costume });
			const set = sex > 0 ? role.men : role.women;
			expect([costume, !!set]).toEqual([costume, true]);
			expect(age).toBeGreaterThanOrEqual(role.ages[0]);
			expect(age).toBeLessThanOrEqual(Math.min(85, role.ages[1]));
			const whole = garments.bottom.find((it) => it.name === wear.bottom)!;
			const dress = garments.top.find((it) => it.name === wear.top)!;
			if (whole.alone) expect(wear.top).toBe("none");
			else expect(set!.top).toContain(wear.top);
			if (dress.dress) expect(wear.bottom).toBe("none");
			else expect(set!.bottom).toContain(wear.bottom);
			expect(["none", ...(set!.over?.[1] ?? [])]).toContain(wear.over);
			expect(set!.shoes).toContain(wear.shoes);
			// (Nobody goes without trousers but in a dress.)
			expect(wear.bottom !== "none" || !!dress.dress).toBe(true);
			if (world.now) continue;
			expect(["lilac", "blue", "rose", "moss"]).not.toContain(look.hair);
			expect(look.tattoo).toBe("none");
			expect(world.unknown ?? []).not.toContain(hair.kind);
		}
});

test("a world alone is anybody of it", () => {
	for (const world of worlds) {
		const seen = new Set(
			Array.from({ length: 120 }, (_, i) =>
				JSON.stringify(settled({ seed: i + 1, costume: world.name }).wear),
			),
		);
		expect(seen.size).toBeGreaterThan(100);
	}
});

test("what is asked for goes before the costume, and the costume before the seed", () => {
	const asked = settled({
		seed: 8,
		costume: "gaslight.lady",
		age: 70,
		wear: { topColour: "#112233", over: "longCoat" },
		hair: { hat: "beanie" },
	});
	expect(asked.age).toBe(70);
	expect(asked.wear).toMatchObject({
		top: "dayDress",
		topColour: "#112233",
		over: "longCoat",
	});
	expect(asked.hair.hat).toBe("beanie");
	// A stranger to the role wears it all the same.
	const bold = settled({
		seed: 8,
		costume: "medieval.knight",
		sex: -1,
		age: 80,
	});
	expect(bold.sex).toBe(-1);
	expect(bold.age).toBe(80);
	expect(named(garments.top)).toContain(bold.wear.top);
});

test("one garment that only one world wears brings the rest of it", () => {
	for (const world of worlds)
		for (const [slot, kinds] of Object.entries(world.garments ?? {})) {
			if (world.name === "oldJapan") continue;
			for (const { name } of kinds)
				for (const seed of seeds.slice(0, 4)) {
					const { wear } = settled({ seed, wear: { [slot]: name } });
					const worn = world.roles.flatMap(({ women, men }) =>
						[women, men].flatMap((set) => set?.shoes ?? []),
					);
					expect(wear[slot as "top"]).toBe(name);
					expect(worn).toContain(wear.shoes);
				}
		}
});

test("nobody of whom nothing is asked wears what belongs to another time", () => {
	for (let seed = 1; seed <= 400; seed++) {
		const { wear } = settled({ seed });
		for (const slot of ["top", "over", "bottom"] as const)
			expect(named(common[slot])).toContain(wear[slot]);
	}
});

test("a street is not of plain cloth, and nobody in it has four colours on", () => {
	const people = Array.from({ length: 1000 }, (_, i) =>
		settled({ seed: (i + 1) * 7919 }),
	);
	const plain = people.filter(
		({ wear }) =>
			(wear.top === "none" ? wear.bottomPattern : wear.pattern) === "plain" &&
			wear.blocks === "none" &&
			wear.mark === "none",
	);
	expect(plain.length).toBeLessThanOrEqual(450);
	const coats = people.filter(({ wear }) => wear.over !== "none");
	const seen = coats.filter(
		({ wear }) => wear.overPattern !== "plain" || wear.overBlocks !== "none",
	);
	expect(seen.length / coats.length).toBeGreaterThanOrEqual(0.25);
	for (const { seed, wear, hair } of people) {
		const cloths = [
			[wear.top, wear.topColour],
			[wear.over, wear.overColour],
			[wear.bottom, wear.bottomColour],
			[wear.shoes, wear.shoeColour],
			[hair.hat, hair.hatColour],
			[wear.blocks, wear.blocksColour],
			[wear.overBlocks, wear.overBlocksColour],
			...laid.map((slot) => [wear[slot], wear[`${slot}Colour`]]),
			[
				[wear.pattern, wear.overPattern, wear.bottomPattern].some(
					twoColoured,
				) || wear.mark !== "none"
					? "some"
					: "none",
				wear.patternColour,
			],
		].flatMap(([name, colour]) => (name === "none" ? [] : [colour!]));
		expect([seed, huesOf(cloths).length <= 3]).toEqual([seed, true]);
	}
});

test("a pattern that is asked for is the only thing on the cloth, and its colour that of the trimmings", () => {
	for (const seed of seeds) {
		const { wear } = settled({
			seed,
			wear: { top: "tee", pattern: "stripes", trimColour: "#356c70" },
		});
		expect(wear).toMatchObject({
			pattern: "stripes",
			blocks: "none",
			mark: "none",
			patternColour: "#356c70",
			patternSize: 1,
			patternBold: 0.5,
		});
	}
});

test("a costume is understood by its name, and the least that is told gives the same person", () => {
	for (const { name } of costumes)
		expect(understood({ costume: name }).costume).toBe(name);
	for (const costume of ["atlantis", "today.king", 3, null])
		expect(understood({ costume }).costume).toBeUndefined();
	for (const { costume } of all) {
		const one = settled({ seed: 77, costume, look: { skin: 0.4 } });
		expect(settled(short(one))).toEqual(one);
		expect(settled(understood(JSON.parse(JSON.stringify(short(one)))))).toEqual(
			one,
		);
	}
});

const every = {
	top: garments.top.slice(1),
	over: garments.over.slice(1),
	bottom: garments.bottom.slice(1),
};

test("whatever is changed by hand comes back out of the least that is told", () => {
	for (const seed of [12, 3, 58, 104])
		for (const slot of ["top", "over", "bottom"] as const)
			for (const { name } of every[slot]) {
				const one = settled({ seed });
				one.wear[slot] = name;
				expect(settled(short(one))).toEqual(one);
			}
});

test("one garment that is asked for never leaves somebody with half their clothes", () => {
	const has = (slot: "top" | "bottom", name: string, what: "dress" | "alone") =>
		!!every[slot].find((it) => it.name === name)?.[what];
	const half = (it: Parameters<typeof settled>[0]) => {
		const { top, bottom } = settled(it).wear;
		return (
			(bottom === "none" && !has("top", top, "dress")) ||
			(top === "none" && !has("bottom", bottom, "alone"))
		);
	};
	const left: string[] = [];
	for (const slot of ["top", "bottom"] as const)
		for (const { name } of every[slot]) {
			const wear = { [slot]: name };
			for (let seed = 1; seed <= 20; seed++)
				if (half({ seed, wear })) left.push(`${seed} ${name}`);
			for (const [i, { name: costume }] of costumes.entries())
				if (half({ seed: 7 + i, costume, wear }))
					left.push(`${costume} ${name}`);
		}
	expect(left).toEqual([]);
});

test("whoever is older than any role of their time is dressed as the nearest, in their own way", () => {
	for (const world of worlds)
		for (const sex of [-0.9, 0.9])
			for (const age of [18, 50, 76, 85])
				for (const seed of seeds.slice(0, 4)) {
					const { wear } = settled({ seed, costume: world.name, sex, age });
					const own = world.roles.flatMap(({ women, men }) =>
						(sex > 0 ? men : women) ? [(sex > 0 ? men : women)!.top] : [],
					);
					if (own.length)
						expect({
							world: world.name,
							sex,
							age,
							has: own.flat().includes(wear.top) || wear.top === "none",
						}).toEqual({ world: world.name, sex, age, has: true });
				}
});

test("on the page a costume stays when its clothes are put back or held", () => {
	const king = settled({ seed: 12, costume: "medieval.king" });
	const wear = parts.find(({ name }) => name === "wear")!;
	const other = structuredClone(king);
	other.wear.topColour = "#4c658c";
	other.wear.over = "none";
	expect(reset(wear, other).wear).toEqual(king.wear);
	const held = another(king, new Set(["wear"]), 40);
	expect(held.wear).toEqual(king.wear);
	expect(held.costume).toBe("medieval.king");
	expect(another(king, new Set(["contour"]), 40).costume).toBeUndefined();
});
