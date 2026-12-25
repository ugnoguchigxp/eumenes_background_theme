import { expect, test } from "bun:test";
import { settled, short } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { oldNames } from "../scripts/people/folk";
import { strips } from "../scripts/people/wear-mesh";
import { model } from "./people.fixture";

const { dress } = dresser(model);
const today = ["glasses", "earrings", "watch", "necklace", "belt", "tights"];

test("whoever wears one old thing has all of them old, and what was asked for stays", () => {
	for (let seed = 1; seed <= 60; seed++)
		for (const [slot, names] of Object.entries(oldNames))
			for (const name of names) {
				const { wear } = settled({ seed, wear: { [slot]: name } });
				expect(wear[slot as "top"]).toBe(name);
				expect(wear.shoes).toBe("zori");
				expect([...oldNames.top, name]).toContain(wear.top);
				expect(["none", ...oldNames.bottom]).toContain(wear.bottom);
				for (const it of today)
					expect([it, wear[it as "belt"]]).toEqual([it, "none"]);
			}
	// Nor do they carry a leather backpack or have a jumper about them, but for who is asked to.
	for (let seed = 1; seed <= 200; seed++) {
		const { wear } = settled({ seed, wear: { top: "kimono" } });
		for (const it of ["waist", "slung", "shoulders", "gloves"] as const)
			expect([seed, it, wear[it]]).toEqual([seed, it, "none"]);
	}
	const slung = { top: "kimono", slung: "backpack" };
	expect(settled({ seed: 3, wear: slung }).wear.slung).toBe("backpack");
	// Nobody has dyed hair.
	for (let seed = 1; seed <= 60; seed++) {
		const { look } = settled({ seed, wear: { top: "kimono" } });
		expect(["lilac", "blue", "rose", "moss"]).not.toContain(look.hair);
	}
	const asked = settled({
		seed: 4,
		wear: {
			top: "kimono",
			topColour: "#112233",
			glasses: "round",
			shoes: "none",
		},
		hair: { kind: "bob" },
		blend: "latin",
	});
	expect(asked.wear).toMatchObject({
		topColour: "#112233",
		glasses: "round",
		shoes: "none",
	});
	expect(asked.hair.kind).toBe("bob");
	expect(asked.origin).toEqual(settled({ seed: 4, blend: "latin" }).origin);
});

test("nobody wears old clothes who is not asked to", () => {
	const old = Object.values(oldNames).flat();
	for (let seed = 1; seed <= 400; seed++) {
		const { hair, wear } = settled({ seed });
		const { top, over, bottom, shoes } = wear;
		expect(["kerchief", "headband"]).not.toContain(hair.hat);
		for (const it of [top, over, bottom, shoes])
			expect([...old, "zori"]).not.toContain(it);
	}
});

test("the least that is told of somebody in old clothes gives the very same person", () => {
	for (let seed = 1; seed <= 40; seed++) {
		const own = settled({ seed });
		// As on the page where people are made: one thing changed, and all else as it was.
		const person = { ...own, wear: { ...own.wear, top: "kimono" } };
		expect(settled(short(person))).toEqual(person);
	}
});

test("the left side lies over the right: the band ends on the wearer's right", () => {
	const { x, y, wide, long } = strips.collar;
	for (const top of oldNames.top) {
		const { pieces } = dress(settled({ seed: 5, wear: { top } }));
		const cloth = pieces.find(({ name }) => name === top)!;
		let low = [0, 9, 0];
		for (let v = 0; v < cloth.at.length / 3; v++) {
			const [px, py] = [cloth.uv[v * 2]! * 1024, cloth.uv[v * 2 + 1]! * 1024];
			if (px < x - 1 || px > x + wide + 1 || py < y - 1 || py > y + long + 1)
				continue;
			const at = [0, 1, 2].map((k) => cloth.at[v * 3 + k]!);
			if (at[1]! < low[1]!) low = at;
		}
		expect([top, low[0]! < -0.05]).toEqual([top, true]);
	}
});
