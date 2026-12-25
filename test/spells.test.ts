import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { BufferGeometry, Material, Mesh, ShaderMaterial } from "three";
import manifest from "../package.json";
import { spells, spellWords } from "../scripts/play/spells";
import { anyOf } from "../scripts/things/all";
import { randomOf } from "../src/algorithms/random";
import type { Casting, Spell, Where } from "../src/spells/kit/spell";
import {
	plans,
	type SpellName,
	spellNames,
	timesOf,
} from "../src/spells/plans";

const all = spellNames.map((name) => [name, spells[name].make] as const);
const from = [-1.2, 1.2, 0.1] as const;
const to = [1.5, 1.6, -0.4] as const;
/** On a slope, for the ground is nowhere quite flat. */
const where: Where = { from, to, ground: (x, z) => 0.2 * x + 0.1 * z };

/** Everything about it that a picture hangs on. */
function shown({ object }: Spell) {
	const out: unknown[] = [];
	object.updateMatrixWorld(true);
	object.traverse((node) => {
		out.push(node.visible, ...node.matrixWorld.elements);
		if (node instanceof Mesh && node.material instanceof ShaderMaterial)
			for (const [name, { value }] of Object.entries(node.material.uniforms))
				out.push(name, JSON.stringify(value));
	});
	return out;
}
const seen = ({ object }: Spell) => {
	let many = 0;
	object.traverseVisible((node) => {
		if (node instanceof Mesh) many++;
	});
	return many;
};
/** Many ways to ask for it: each value at its ends, then all at once. */
function asked(make: Casting) {
	const chance = randomOf(4);
	return [
		{},
		...Object.entries(make.values).flatMap(([name, own]) =>
			("of" in own ? own.of : [own.least, own.most]).map((one) => ({
				[name]: one,
			})),
		),
		...Array.from({ length: 6 }, () => anyOf(make as never, chance)),
	];
}
const moments = ({ leaves, lands = leaves, ends }: Spell) => [
	leaves * 0.2,
	leaves * 0.5,
	leaves,
	(leaves + lands) / 2,
	lands,
	lands + 0.05,
	lands + 0.4,
	(lands + ends) / 2,
	ends - 0.05,
];

test("each spell has a file, an entry, a plan and a name of its own", async () => {
	const files = readdirSync(join(import.meta.dirname, "../src/spells"))
		.filter((name) => name.endsWith(".ts"))
		.map((name) => name.slice(0, -3))
		.toSorted();
	expect(files).toEqual([...spellNames, "plans"].toSorted());
	expect(
		Object.entries(manifest.exports).filter(([name]) =>
			name.startsWith("./spells/"),
		),
	).toEqual(
		files.map((name) => [`./spells/${name}`, `./src/spells/${name}.ts`]),
	);
	for (const [name, make] of all) {
		const own = await import(`../src/spells/${name}.ts`);
		expect(Object.keys(own)).toEqual([name]);
		expect(own[name]).toBe(make);
		expect(make.means).toBe(plans[name].means);
		expect(make.means.length).toBeGreaterThan(20);
		for (const [value, one] of Object.entries(make.values)) {
			for (const word of [value, ...("of" in one ? one.of : [])])
				expect(spellWords[word]).toBeString();
			if ("of" in one) expect(one.of).toContain(one.usual);
			else {
				expect(one.usual).toBeGreaterThanOrEqual(one.least);
				expect(one.usual).toBeLessThanOrEqual(one.most);
			}
		}
	}
	expect(new Set(all.map(([name]) => spells[name].label)).size).toBe(
		all.length,
	);
});

test("it takes as long as it is far, neither a blink nor for ever, and what is held up goes out", () => {
	const { fire } = plans;
	const [near, usual, far] = [0.1, 3, 500].map((metres) =>
		timesOf(fire, metres),
	);
	expect(usual!.lands! - usual!.leaves).toBeCloseTo(3 / fire.speed);
	expect(near!.lands! - near!.leaves).toBeGreaterThan(0.05);
	expect(far!.lands! - far!.leaves).toBeLessThan(1.5);
	expect(usual!.ends - usual!.lands!).toBeCloseTo(fire.lasts);
	const held = timesOf(fire);
	expect(held.lands).toBeUndefined();
	expect(held.ends).toBeGreaterThan(held.leaves);
});

test.each(all)(
	"%s: what is asked for comes out whole, and is there only while it lasts",
	(_, make) => {
		for (const [seed, own] of asked(make).entries())
			for (const at of [where, { from }]) {
				const spell = make({ ...at, seed, ...own });
				for (const second of moments(spell)) {
					spell.set(second);
					expect(seen(spell)).toBeGreaterThan(0);
					const { at, colour, dark } = spell.light(second);
					for (const n of [...at, ...colour, dark]) expect(n).toBeFinite();
					expect(dark).toBeWithin(0, 1);
					expect(shown(spell).some((n) => Number.isNaN(n))).toBe(false);
				}
				for (const second of [-1, 0, spell.ends, spell.ends + 9]) {
					spell.set(second);
					expect(seen(spell)).toBe(0);
					expect(spell.light(second)).toMatchObject({
						colour: [0, 0, 0],
						dark: 0,
					});
				}
				spell.dispose();
			}
	},
	30_000,
);

test.each(all)(
	"%s: how it is hangs on the second alone, and on what is asked",
	(_, make) => {
		const spell = make({ ...where, seed: 3 });
		const other = make({ ...where, seed: 3 });
		const second = spell.lands! + 0.3;
		spell.set(second);
		const first = shown(spell);
		for (const one of [spell.ends, 0.2, spell.lands! - 0.05]) spell.set(one);
		spell.set(second);
		expect(shown(spell)).toEqual(first);
		other.set(second);
		expect(shown(other)).toEqual(first);
	},
);

test.each(all)("%s: nothing of it is left on the card", (_, make) => {
	const spell = make(where);
	const [mine, gone] = [new Set<object>(), new Set<object>()];
	spell.object.traverse((node) => {
		if (!(node instanceof Mesh)) return;
		for (const one of [node.geometry, node.material] as [
			BufferGeometry,
			Material,
		]) {
			mine.add(one);
			one.addEventListener("dispose" as never, () => gone.add(one));
		}
	});
	spell.dispose();
	expect(mine.size).toBeGreaterThan(0);
	expect(gone).toEqual(mine);
});

test.each(all)("%s: what may not be asked is told", (_, make) => {
	expect(() => make({ ...where, size: 9 })).toThrow(RangeError);
	expect(() => make({ ...where, siz: 1 })).toThrow();
	expect(() => make({ ...where, seed: 0.5 })).toThrow(RangeError);
	expect(() => make({ from: [0, Number.NaN, 0] })).toThrow(RangeError);
});

/** What flashes more than thrice in a second may do harm: no spell comes near it. */
test.each(all)("%s: it does not flash", (_, make) => {
	const spell = make(where);
	const bright = Array.from({ length: Math.ceil(spell.ends * 60) }, (_, i) =>
		Math.max(...spell.light(i / 60).colour),
	);
	/** How often it gets brighter by a tenth of what it is at most, after it had got darker by as much. */
	let [flashes, low, high] = [0, 0, 0];
	const much = 0.1 * Math.max(...bright, 0.5);
	let up = false;
	for (const now of bright) {
		if (up) {
			high = Math.max(high, now);
			if (now < high - much) [up, low] = [false, now];
		} else {
			low = Math.min(low, now);
			if (now > low + much) [up, high, flashes] = [true, now, flashes + 1];
		}
	}
	// (Of fire the light flickers a little, and less than that.)
	expect(flashes).toBeLessThanOrEqual(2);
});

test("the spells that are called by name are those that there are", () => {
	expect(Object.keys(spells)).toEqual(Object.keys(plans) as SpellName[]);
});
