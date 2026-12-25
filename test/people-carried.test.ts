import { expect, test } from "bun:test";
import { type Asked, settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { hull, type Point } from "../scripts/people/extras-mesh";
import { motions } from "../scripts/people/motion";
import type { Held } from "../scripts/people/piece";
import { bent, moved } from "../scripts/people/rig";
import { anatomy, fitted } from "../scripts/people/wear-body";
import { model } from "./people.fixture";

const { rig, dress } = dresser(model);
const bare: Asked = { pose: "plain", age: 30, hair: { hat: "none" } };
const plain = {
	waist: "none",
	shoulders: "none",
	gloves: "none",
	slung: "none",
};
/** Somebody slight, somebody heavy, and a coat, each as they walk. */
const people = (wear: Partial<Asked["wear"]>): Asked[] =>
	[
		{ seed: 4, sex: -0.8, wear: { top: "tee", over: "none" } },
		{
			seed: 5,
			sex: 0.8,
			body: { weight: 2.4 },
			wear: { top: "shirt", over: "none" },
		},
		{ seed: 6, sex: 0.8, wear: { top: "sweater", over: "parka" } },
	].map(({ wear: own, ...one }) => ({
		...bare,
		...one,
		wear: { ...plain, bottom: "straight", ...own, ...wear },
	}));

const limbs = new Set(
	rig.names.flatMap((name, j) =>
		/_(elbow|hand|forearm)/.test(name) ? [j] : [],
	),
);
const armed = ({ of, hold }: Held, v: number) => {
	let sum = 0;
	for (let k = 0; k < 4; k++)
		if (limbs.has(of[v * 4 + k]!)) sum += hold[v * 4 + k]!;
	return sum > 200;
};
/** Everything of somebody who walks, at eight moments of two steps. */
function* steps(asked: Asked) {
	const { made, pieces, person, fit } = dress(settled(asked));
	const who = { rig, joints: made.joints, sight: made.sight, age: person.age };
	const walk = motions(who, fit).find(({ name }) => name === "walk")!;
	for (let i = 0; i < 8; i++) {
		const bones = moved(rig, made.joints, walk.at((i / 8) * walk.seconds));
		const all = [{ ...made, name: "skin" }, ...pieces].map((piece) => ({
			name: piece.name,
			piece,
			at: bent(piece.at, piece, bones),
		}));
		const arms: [number, number, number][] = [];
		for (const { piece, at } of all)
			for (let v = 0; v < at.length / 3; v++)
				if (armed(piece, v))
					arms.push([at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!]);
		yield { all, arms, moment: i };
	}
}
/** What lies between two heights, seen from above. */
const slice = (at: Float32Array, only: (v: number) => boolean, y: number) => {
	const out: Point[] = [];
	for (let v = 0; v < at.length / 3; v++)
		if (Math.abs(at[v * 3 + 1]! - y) < 0.02 && only(v))
			out.push([at[v * 3]!, at[v * 3 + 2]!]);
	return out;
};

/** How deep a point lies within a round outline. */
const within = (edge: Point[], [x, z]: Point) =>
	Math.min(
		...edge.map(([ax, az], i) => {
			const [bx, bz] = edge[(i + 1) % edge.length]!;
			const long = Math.hypot(bx - ax, bz - az) || 1;
			return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long;
		}),
	);

test("an arm that swings goes past a bag and not through it", () => {
	const hips = rig.names.indexOf("hips");
	const through: string[] = [];
	for (const asked of people({ slung: "shoulderBag" }))
		for (const { all, arms, moment } of steps(asked)) {
			const { piece, at } = all.find(({ name }) => name === "slung")!;
			const box = (v: number) =>
				piece.of[v * 4] === hips && piece.hold[v * 4] === 255;
			for (let y = 0.5; y < 1.1; y += 0.03) {
				const outline = slice(at, box, y);
				if (outline.length < 8) continue;
				const edge = hull(outline);
				const deep = Math.max(
					0,
					...arms.map(([x, high, z]) =>
						Math.abs(high - y) > 0.015 ? 0 : within(edge, [x, z]),
					),
				);
				if (deep > 0.012)
					through.push(
						`${asked.seed} at ${moment}, ${y.toFixed(2)} m up: ${Math.round(deep * 1000)} mm`,
					);
			}
		}
	expect(through).toEqual([]);
});

test("a cloak falls behind the arms, and they do not come through it", () => {
	const through: string[] = [];
	for (const asked of people({ shoulders: "cloak" }))
		for (const { all, arms, moment } of steps(asked)) {
			const { at } = all.find(({ name }) => name === "cape")!;
			for (let y = 0.7; y < 1.25; y += 0.03) {
				const cloth = slice(at, () => true, y);
				const turn = ([x, z]: Point) => Math.round(Math.atan2(x, z) * 10);
				let deep = 0;
				for (const [x, high, z] of arms) {
					if (Math.abs(high - y) > 0.015) continue;
					const near = cloth.filter((p) => turn(p) === turn([x, z]));
					if (near.length < 3) continue;
					const far = Math.max(...near.map((p) => Math.hypot(...p)));
					deep = Math.max(deep, Math.hypot(x, z) - far);
				}
				if (deep > 0.02)
					through.push(
						`${asked.seed} at ${moment}, ${y.toFixed(2)} m up: ${Math.round(deep * 1000)} mm`,
					);
			}
		}
	expect(through).toEqual([]);
});

test("of thirty people no two have the same things on", () => {
	const seen = new Map<string, number>();
	const twice: [number, number][] = [];
	for (let i = 0; i < 300; i++) {
		if (i % 30 === 0) seen.clear();
		const { wear, hair } = settled({ seed: (i + 1) * 7919 });
		const outer = wear.over === "none" ? "top" : "over";
		const what = [
			wear[outer],
			wear[`${outer}Colour`],
			wear.bottom,
			wear.bottomColour,
			hair.hat,
			wear.slung,
		].join();
		if (seen.has(what)) twice.push([seen.get(what)!, i]);
		seen.set(what, i);
	}
	expect(twice).toEqual([]);
});

test("gloves are on both hands, and nothing else is at the wrists", () => {
	for (const gloves of ["gloves", "workGloves"]) {
		const { pieces } = dress(
			settled({
				...bare,
				seed: 4,
				wear: { ...plain, top: "tee", over: "none", gloves, watch: "watch" },
			}),
		);
		const cuffs = pieces.find(({ name }) => name === "gloves")!;
		expect(cuffs.at.some((x, i) => i % 3 === 0 && x > 0.3)).toBe(true);
		expect(cuffs.at.some((x, i) => i % 3 === 0 && x < -0.3)).toBe(true);
		expect(pieces.some(({ name }) => name === "watch")).toBe(false);
	}
});

test("what is unbuttoned stands apart, and what is rolled up ends above the ankle", () => {
	const body = anatomy(model, rig);
	const lies = (wear: Asked["wear"], name: string) => {
		const { made, pieces } = dress(
			settled({ ...bare, seed: 4, wear: { ...plain, ...wear } }),
		);
		return {
			at: pieces.find((it) => it.name === name)!.at,
			belly: fitted(body, made).y(1.05),
		};
	};
	/** Half the opening at the belly. */
	const gap = ({ at, belly }: ReturnType<typeof lies>) => {
		let least = 9;
		for (let i = 0; i < at.length; i += 3)
			if (Math.abs(at[i + 1]! - belly) < 0.1 && at[i + 2]! > 0.05)
				least = Math.min(least, Math.abs(at[i]!));
		return least;
	};
	const blazer = { top: "tee", over: "blazer", bottom: "straight" };
	expect(gap(lies({ ...blazer, undone: 0 }, "blazer"))).toBeLessThan(0.02);
	expect(gap(lies({ ...blazer, undone: 1 }, "blazer"))).toBeGreaterThan(0.045);
	const low = (at: Float32Array) =>
		at.reduce((n, y, i) => (i % 3 === 1 ? Math.min(n, y) : n), 9);
	const [down, up] = [0, 1].map((rolled) =>
		low(
			lies({ top: "tee", over: "none", bottom: "chinos", rolled }, "chinos").at,
		),
	) as [number, number];
	expect(up - down).toBeGreaterThan(0.03);
});
