import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";
import manifest from "../package.json";
import { faultsOfFile, faultsOfShape } from "../scripts/models/check";
import { anyOf, thingNames, thingOf } from "../scripts/things/all";
import { fileOf, opened } from "../scripts/things/file";
import {
	add,
	clamp,
	cross,
	dot,
	length,
	sub,
	unit,
	type V,
} from "../src/algorithms/vector";
import { randomOf } from "../src/algorithms/random";
import { endsOf } from "../src/algorithms/values";
import { stuffs } from "../src/parts/household/kinds";
import type { Making, Thing } from "../src/things/kit/thing";
import { mug } from "../src/things/mug";
import { aloneOf } from "./alone";

const all = await Promise.all(
	thingNames.map(async (name) => [name, await thingOf(name)] as const),
);
/** Many ways to ask for it: first each value at its ends, then all of them at once. */
function asked(make: Making, many: number) {
	const chance = randomOf(9);
	return [
		{},
		...Object.entries(make.values).flatMap(([name, own]) =>
			endsOf(own).map((one) => ({
				[name]: one,
			})),
		),
		...Array.from({ length: many }, () => anyOf(make, chance)),
	] as Record<string, number | string>[];
}
const facesOf = ({ parts }: Thing) =>
	parts.flatMap(({ shape: { position, index } }) =>
		Array.from({ length: index.length / 3 }, (_, i) =>
			[0, 1, 2].map((k) => {
				const at = index[i * 3 + k]! * 3;
				return [position[at]!, position[at + 1]!, position[at + 2]!] as V;
			}),
		),
	) as [V, V, V][];
/** How far a place is from the line between two others. */
function fromLine(p: V, a: V, b: V) {
	const [way, to] = [sub(b, a), sub(p, a)];
	const t = clamp(dot(to, way) / (dot(way, way) || 1));
	return length(sub(p, add(a, way, t)));
}
/** How far a place is from the nearest of the faces. */
function away(faces: readonly [V, V, V][], from: V) {
	let least = Infinity;
	for (const [a, b, c] of faces) {
		const low = [0, 1, 2].every(
			(k) =>
				Math.min(a[k]!, b[k]!, c[k]!) - least < from[k]! &&
				Math.max(a[k]!, b[k]!, c[k]!) + least > from[k]!,
		);
		if (!low) continue;
		const across = cross(sub(b, a), sub(c, a));
		const look = unit(across);
		// (One that has come to nothing has only its edges.)
		const within =
			length(across) > 0 &&
			[
				[a, b],
				[b, c],
				[c, a],
			].every(([p, q]) => dot(cross(sub(q!, p!), sub(from, p!)), look) >= 0);
		least = Math.min(
			least,
			within
				? Math.abs(dot(sub(from, a), look))
				: Math.min(
						fromLine(from, a, b),
						fromLine(from, b, c),
						fromLine(from, c, a),
					),
		);
	}
	return least;
}
/** How high the uppermost face under a place is. */
function under(faces: readonly [V, V, V][], [x, y, z]: V) {
	let found = -Infinity;
	for (const [p, q, r] of faces) {
		const whole = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]);
		if (Math.abs(whole) < 1e-12) continue;
		const s = ((x - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (z - p[2])) / whole;
		const t = ((q[0] - p[0]) * (z - p[2]) - (x - p[0]) * (q[2] - p[2])) / whole;
		if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
		const up = p[1] + s * (q[1] - p[1]) + t * (r[1] - p[1]);
		if (up <= y) found = Math.max(found, up);
	}
	return found;
}

test("each thing has an entry and a file of its own, by its name", async () => {
	const files = readdirSync(join(import.meta.dirname, "../src/things"))
		.filter((name) => name.endsWith(".ts"))
		.map((name) => name.slice(0, -3))
		.toSorted();
	expect(
		Object.entries(manifest.exports).filter(([name]) =>
			name.startsWith("./things/"),
		),
	).toEqual(
		files.map((name) => [`./things/${name}`, `./src/things/${name}.ts`]),
	);
	for (const [name, make] of all) {
		const own = await import(`../src/things/${name}.ts`);
		expect(Object.keys(own)).toEqual([name]);
		expect(make.means.length).toBeGreaterThan(20);
	}
});

test.each(all)(
	"%s: its usual values are within what may be asked",
	(_, make) => {
		for (const own of Object.values(make.values)) {
			expect(own.means.length).toBeGreaterThan(5);
			if ("of" in own) {
				expect(own.of).toContain(own.usual);
				expect(new Set(own.of).size).toBe(own.of.length);
			} else if ("longest" in own)
				expect(own.usual.length).toBeLessThanOrEqual(own.longest);
			else {
				expect(own.least).toBeLessThan(own.most);
				expect(own.usual).toBeGreaterThanOrEqual(own.least);
				expect(own.usual).toBeLessThanOrEqual(own.most);
			}
		}
	},
);

test.each(all)(
	"%s: whatever is asked, it comes out whole, as high as asked, on the floor",
	(name, make) => {
		const found: string[] = [];
		for (const [seed, own] of asked(make, 60).entries()) {
			const tell = (what: string) =>
				found.push(`${name} ${JSON.stringify(own)}: ${what}`);
			const { parts, joints = [], size } = make(own, seed);
			for (const { name, shape, stuff, on } of parts) {
				for (const fault of faultsOfShape(shape)) tell(`${name}: ${fault}`);
				if (!Object.hasOwn(stuffs, stuff)) tell(`no stuff is called ${stuff}`);
				if (on !== undefined && !joints.some(({ name }) => name === on))
					tell(`${name} moves with ${on}, which is not there`);
			}
			for (const list of [parts, joints])
				if (new Set(list.map(({ name }) => name)).size < list.length)
					tell("two have one name");
			for (const { name, turns } of joints) {
				if (!parts.some(({ on }) => on === name)) tell(`${name} moves nothing`);
				if (turns && Math.abs(length(turns.about) - 1) > 1e-6)
					tell(`what ${name} turns about is not one long`);
			}
			let lowest = Infinity;
			for (const { shape } of parts)
				for (let i = 1; i < shape.position.length; i += 3)
					lowest = Math.min(lowest, shape.position[i]!);
			if (Math.abs(lowest) > 5e-4) tell(`its foot is at ${lowest}`);
			const { high } = make.values;
			const wanted =
				own.high ?? (high && "usual" in high ? high.usual : size[1]);
			if (Math.abs(size[1] - (wanted as number)) > 5e-4)
				tell(`it is ${size[1]} high`);
		}
		expect(found.slice(0, 5)).toEqual([]);
	},
	30_000,
);

test.each(all)(
	"%s: hands and other things find it where it says",
	(name, make) => {
		const found: string[] = [];
		for (const [seed, own] of asked(make, 25).entries()) {
			const tell = (what: string) =>
				found.push(`${name} ${JSON.stringify(own)}: ${what}`);
			const made = make(own, seed);
			const faces = facesOf(made);
			const { grips = {}, spots = {}, seats = [], pours } = made;
			const { left, right } = grips.both ?? {};
			const hands = { one: grips.one, left, right };
			for (const [hand, grip] of Object.entries(hands)) {
				if (!grip) continue;
				const off = away(faces, grip.palm);
				if (off > 0.004) tell(`the ${hand} hand is ${off} off`);
				if (Math.abs(length(grip.into) - 1) > 1e-6)
					tell(`the ${hand} hand's way is not one long`);
			}
			if (grips.both && grips.both.left.palm[0] <= 0)
				tell("its left is not at +x");
			// (What opens is open: a lid over the place does not count.)
			const open = facesOf({
				...made,
				parts: made.parts.filter(({ on }) => on === undefined),
			});
			for (const [spot, { at, wide, deep, high = 0.05 }] of Object.entries(
				spots,
			))
				for (const [x, z] of [
					[0, 0],
					[0.49, 0],
					[-0.49, 0],
					[0, 0.49],
					[0, -0.49],
				] as const) {
					const [px, pz] = [at[0] + x * wide, at[2] + z * deep];
					const floor = under(open, [px, at[1] + high * 0.9, pz]);
					// (A little higher towards the edge, as in a bowl: but nothing is in the air there, nor in the wall.)
					if (
						floor < at[1] - 0.002 ||
						floor > at[1] + Math.max(0.007, high * 0.12)
					)
						tell(`${spot}: ${floor} is under ${px}, ${pz}, not ${at[1]}`);
				}
			for (const [i, [x, high, z]] of seats.entries()) {
				// (There are gaps between cushions, and between slats: something near by bears whoever sits.)
				const far = [-0.09, 0, 0.09].flatMap((aside) =>
					[-0.03, 0, 0.03].map((on) =>
						Math.abs(under(open, [x + aside, high + 0.04, z + on]) - high),
					),
				);
				if (Math.min(...far) > 0.012)
					tell(`seat ${i}: nothing is under it at ${high}, by ${far}`);
				const next = seats[i + 1];
				if (next && Math.abs(next[0] - x) < 0.45)
					tell(`seats ${i} and ${i + 1} are ${next[0] - x} apart`);
			}
			if (pours) {
				const off = away(faces, pours.at);
				if (off > 0.012) tell(`it pours ${off} off`);
				if (Math.abs(length(pours.way) - 1) > 1e-6)
					tell("the way that it pours is not one long");
			}
		}
		expect(found.slice(0, 5)).toEqual([]);
	},
	30_000,
);

test.each(all)(
	"%s: the same values and seed make the same, also where there is nothing but the language",
	async (name, make) => {
		const plain = (made: Thing) =>
			made.parts.map(({ shape }) => Array.from(shape.position));
		const alone = await aloneOf<Record<string, Making>>(`things/${name}.ts`);
		for (const own of asked(make, 3)) {
			const once = plain(make(own, 5));
			expect(plain(make(own, 5))).toEqual(once);
			expect(plain(alone[name]!(own, 5))).toEqual(once);
		}
	},
);

test.each(all)(
	"%s: makes a file that holds, shut and open",
	async (name, make) => {
		const made = make();
		expect(await faultsOfFile(await fileOf(name, made))).toEqual([]);
		for (const { shape } of opened(made).parts)
			expect(faultsOfShape(shape)).toEqual([]);
	},
);

test("what cannot be asked is told of by its name", () => {
	const make: Making = mug;
	expect(() => make({ high: 3 })).toThrow("high goes from 0.06 to 0.14, not 3");
	expect(() => make({ high: "tall" })).toThrow(RangeError);
	expect(() => make({ high: Number.NaN })).toThrow(RangeError);
	expect(() => make({ high: null as never })).toThrow(RangeError);
	expect(() => make({ hight: 0.1 })).toThrow(
		"no value is called hight: there are high, wide, belly, ear, drink, stuff",
	);
	expect(() => make({ toString: 1 })).toThrow("no value is called toString");
	expect(() => make({ stuff: "gold" })).toThrow(
		"stuff is one of glaze, stoneware, porcelain, enamel, not gold",
	);
	expect(() => make({}, 0.5)).toThrow(RangeError);
	expect(mug({ high: undefined }).size).toEqual(mug().size);
});
