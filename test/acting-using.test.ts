/** Somebody does with a thing what it is there for: it is where that has to be, in either hand, however they are built. */
import { expect, test } from "bun:test";
import { type Matrix4, Raycaster, Vector3 } from "three";
import { LOWERS, type Lying, type Use } from "../src/play";
import { palmOf, placed } from "./acting.fixture";
import {
	extremes,
	type Id,
	middleOf,
	offGrip,
	pairs,
	PICTURE,
	played,
	rig,
	type Scene2,
	type Thing,
	things,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
/** One does it with their right hand, and the other, who gets it from them, with their left. */
const uses = {
	drink: { what: "mug" },
	call: { what: "phone" },
	show: { what: "letter" },
	cut: { what: "knife", on: "barrel" },
	swing: { what: "hammer", on: "barrel" },
	aim: { what: "pistol", at: "one" },
	guard: { what: "shield", at: "one" },
	toast: { what: "mug", at: "one" },
} satisfies Partial<Record<Use, { what: Thing; on?: Thing; at?: Id }>>;
/** All but what is poured, and what is built in: those are in ./acting-working.test.ts. */
type Used = keyof typeof uses;

/** Metres that a wrist goes from one picture to the next, at the most: a blow falls faster than all else that is done. */
const quickest = {
	drink: 0.04,
	call: 0.04,
	show: 0.04,
	cut: 0.055,
	swing: 0.2,
	aim: 0.05,
	guard: 0.04,
	toast: 0.045,
};

/** Both use it, one after the other; what is cut or struck lies before the second of them. */
function using(how: Used, pair: (typeof pairs)[number]) {
	const { what, on, at } = uses[how] as {
		what: Thing;
		on?: Thing;
		at?: Id;
	};
	const s = played(
		pair,
		[
			{ do: "pickUp", who: "one", what },
			// (Nothing lies before the first: they swing at nothing.)
			...(how === "cut" ? [] : [{ do: "use", who: "one", what, how }]),
			{ do: "give", who: "one", what, to: "two" },
			{ do: "use", who: "two", what, how, ...((on || at) && { on: on ?? at }) },
		],
		{
			one: "here",
			two: "beside",
			[what]: "here",
			...(on && { [on]: "beside" }),
		},
	);
	const all = (["one", "two"] as const).flatMap((id) =>
		s.moves
			.get(id)!
			.moves.flatMap((it) => (it.act === "use" ? [{ ...it, id }] : [])),
	);
	return { s, what, on, all };
}
/** The pairs by fives: all twenty at once take a slow machine too long for one test. */
const fives = [0, 5, 10, 15] as const;
const five = (from: number) =>
	pairs.slice(from, from + 5).map((pair, i) => [from + i, pair] as const);
/** Where the one place of a thing is that something is done with. */
const usedOf = (what: Thing, how: Used, holds: Matrix4) =>
	new Vector3(...things[what].uses![how]!.at).applyMatrix4(holds);
function marked(s: Scene2, id: Id, second: number, names: string[]) {
	const { acted } = s.at(id, second);
	const body = placed(s.cast[id], acted);
	const { at } = s.cast[id].dressed.made;
	const own = names.map((name) => rig.marks[name]!);
	const each = <T>(of: ArrayLike<T>, many: number) =>
		own.flatMap((v) =>
			Array.from({ length: many }, (_, k) => of[v * many + k]!),
		);
	return middleOf(
		body.shape({
			at: Float32Array.from(each(at, 3)),
			of: Uint8Array.from(each(rig.of, 4)),
			hold: Uint8Array.from(each(rig.hold, 4)),
		}),
	);
}

test.each(
	(Object.keys(uses) as Used[]).flatMap((how) =>
		fives.map((from) => [how, from] as const),
	),
)(
	"to %s, twenty pairs have their palms on it all the while, and no wrist leaps, from the pair %i on",
	(how, from) => {
		const found: string[] = [];
		for (const [i, pair] of five(from)) {
			const { s, what, all } = using(how, pair);
			for (const { id, from, to } of all) {
				const palms = SIDES.map((side) => palmOf(s.cast[id], side));
				let last: Vector3[] | undefined;
				let [off, leap] = [0, 0];
				for (let second = from; second < to; second += PICTURE) {
					const { now, acted } = s.at(id, second);
					const body = placed(s.cast[id], acted);
					for (const [k, side] of SIDES.entries()) {
						const palm = middleOf(body.shape(palms[k]!));
						const own = Math.min(
							...(how === "show" ? [false, true] : [now.turned]).map(
								(turned) =>
									offGrip(
										things[what].grips,
										turned,
										side,
										palm,
										acted.holds!,
									) ?? 0,
							),
						);
						// (What is shown goes round between their hands as it is raised, and they are on its edges then.)
						const { since, long } = now.use!;
						if (how === "show" && Math.min(since, long - since) < LOWERS) {
							if (own > 0.2) found.push(`${i} ${id}: a hand is ${own} away`);
						} else if (!(own <= off)) off = own;
					}
					const wrists = SIDES.map((side) => body.joint(`${side}_hand`));
					for (const [k, wrist] of wrists.entries()) {
						const far = last ? wrist.distanceTo(last[k]!) : 0;
						if (!(far <= leap)) leap = far;
					}
					last = wrists;
				}
				if (!(off < 0.01)) found.push(`${i} ${id}: a palm is ${off} off`);
				if (!(leap < quickest[how]))
					found.push(`${i} ${id}: a wrist goes ${leap}`);
			}
		}
		expect(found).toEqual([]);
	},
);

test.each(fives)(
	"a brim comes to the lips, and what one hears with to an ear: from the pair %i on",
	(first) => {
		const found: string[] = [];
		for (const [i, pair] of five(first))
			for (const how of ["drink", "call"] as const) {
				const { s, what, all } = using(how, pair);
				for (const { id, from, to } of all)
					for (const part of [0.45, 0.55]) {
						const second = from + part * (to - from);
						const { now, acted } = s.at(id, second);
						const at = usedOf(what, how, acted.holds!);
						const side = now.turned ? "l" : "r";
						const there = marked(
							s,
							id,
							second,
							how === "drink"
								? ["lip2", "lip3"]
								: [`ear_${side}`, `earroot_${side}`],
						);
						const { round = 0 } = things[what].uses![how]!;
						const far = Math.abs(at.distanceTo(there) - round);
						if (!(far < 0.01)) found.push(`${i} ${id} ${how}: ${far}`);
					}
			}
		expect(found).toEqual([]);
	},
);

test.each(fives)(
	"a letter is held up under their face, upright and with what is written on it to those who see it: from the pair %i on",
	(first) => {
		const found: string[] = [];
		for (const [i, pair] of five(first)) {
			const { s, what, all } = using("show", pair);
			for (const { id, from, to } of all) {
				const second = (from + to) / 2;
				const { acted } = s.at(id, second);
				const way = (x: number, y: number, z: number) =>
					new Vector3(x, y, z).transformDirection(acted.holds!);
				const ahead = new Vector3(0, 0, 1).transformDirection(acted.root);
				if (way(0, 1, 0).dot(ahead) < 0.95)
					found.push(`${i} ${id}: it looks away`);
				// (Before whoever reads it lies its foot, and its head beyond that; the other has got it the other way round.)
				if (way(0, 0, 1).y < 0.95) found.push(`${i} ${id}: upside down`);
				const edges = [-1, 1].map((z) =>
					new Vector3(0, 0, 0.13 * z).applyMatrix4(acted.holds!),
				);
				const chin = marked(s, id, second, ["chin"]);
				if (Math.max(...edges.map(({ y }) => y)) > chin.y + 0.02)
					found.push(`${i} ${id}: it is before their face`);
				if (usedOf(what, "show", acted.holds!).distanceTo(chin) > 0.5)
					found.push(`${i} ${id}: it is far down`);
			}
		}
		expect(found).toEqual([]);
	},
);

test.each(fives)(
	"a pistol is aimed at the breast of whoever is there, with both hands, and a shield is between them: from the pair %i on",
	(first) => {
		const found: string[] = [];
		for (const [i, pair] of five(first))
			for (const how of ["aim", "guard"] as const) {
				const { s, what, all } = using(how, pair);
				const { from, to } = all.at(-1)!;
				const second = (from + to) / 2;
				const { acted, around } = s.at("two", second);
				const own = acted.root.clone().invert();
				const way = new Vector3(...(how === "aim" ? [0, 0, -1] : [0, -1, 0]))
					.transformDirection(acted.holds!)
					.normalize();
				const at = usedOf(what, how, acted.holds!);
				const eyes = around.seen("one");
				if (how === "aim") {
					// (As far as they are, it passes them this far from their breast.)
					const breast = eyes.clone().sub(new Vector3(0, 0.32, 0));
					const past = at
						.clone()
						.addScaledVector(way, breast.clone().sub(at).dot(way))
						.distanceTo(breast);
					if (!(past < 0.2)) found.push(`${i} aim: ${past} past them`);
					const body = placed(s.cast.two, acted);
					const [a, b] = SIDES.map((side) =>
						middleOf(body.shape(palmOf(s.cast.two, side))),
					) as [Vector3, Vector3];
					if (!(a.distanceTo(b) < 0.12))
						found.push(`${i} aim: hands are ${a.distanceTo(b)} apart`);
				} else {
					const flat = eyes.clone().sub(at).setY(0).normalize();
					if (!(way.dot(flat) > 0.9))
						found.push(`${i} guard: it looks away, ${way.dot(flat)}`);
					const { x, z } = at.applyMatrix4(own);
					if (!(Math.abs(x) < 0.16 && z > 0.2))
						found.push(`${i} guard: it is at ${x}, ${z}`);
				}
			}
		expect(found).toEqual([]);
	},
);

test.each(fives)(
	"an edge goes over the top of what is cut, and a hammer comes down on it: from the pair %i on",
	(first) => {
		const found: string[] = [];
		for (const [i, pair] of five(first))
			for (const how of ["cut", "swing"] as const) {
				const { s, what, all } = using(how, pair);
				const { id, from, to, on, lies } = all.at(-1)!;
				for (const part of how === "cut" ? [0.4, 0.5, 0.6, 0.7] : [0.65]) {
					const second = from + part * (to - from);
					const { acted, around } = s.at(id, second);
					const at = usedOf(what, how, acted.holds!);
					const thing = around.lying(on!, lies!);
					at.applyMatrix4(thing.invert());
					// (A lid of a barrel is a little within its rim.)
					if (!(at.y > 0.18 && at.y < 0.23) || Math.hypot(at.x, at.z) > 0.06)
						found.push(`${i} ${how} ${part}: ${at.toArray()}`);
				}
			}
		expect(found).toEqual([]);
	},
);

test.each([
	["cut", "knife", 0.07],
	["swing", "hammer", 0.22],
] as const)(
	"to %s what is flat, or hollow, while they go on speaking, no hand leaps, and it is done at its brim",
	(how, what, most) => {
		const text = "これはまた、ずいぶんと長い話をしながらするものだね。".repeat(
			4,
		);
		const found: string[] = [];
		for (const on of ["letter", "basket", "largest-basket", "tub"] as const)
			for (const who of [extremes.child, extremes.tall]) {
				const s = played(
					[who, extremes.old],
					[
						{ do: "pickUp", who: "one", what },
						{ do: "walk", who: "one", to: "here" },
						[
							{ do: "use", who: "one", what, how, on },
							{ do: "say", who: "one", text },
						],
					],
					{ one: "there", two: "table", [what]: "there", [on]: "here" },
				);
				const move = s.moves.get("one")!.moves.find((it) => it.act === "use")!;
				let last: Vector3[] | undefined;
				for (let t = move.from - 0.1; t < move.to + 0.3; t += PICTURE) {
					const body = placed(s.cast.one, s.at("one", t).acted);
					const now = SIDES.map((side) => body.joint(`${side}_hand`));
					for (const [k, hand] of now.entries()) {
						const far = last ? hand.distanceTo(last[k]!) : 0;
						if (!(far < (k ? most : 0.1)))
							found.push(`${on} ${SIDES[k]} ${far.toFixed(3)}`);
					}
					last = now;
				}
			}
		expect(found).toEqual([]);
	},
);

/** Its lid goes over towards those who watch: so whoever opens it, starts back from it or takes something out has it before them. */
test.each(
	["here", "table"].flatMap((at) =>
		["open", "comeOpen"].map((opens) => [at, opens] as const),
	),
)("no arm goes through the lid of a chest: %s, %s", (at, opens) => {
	const found: string[] = [];
	for (const [name, who] of Object.entries(extremes)) {
		const s = played(
			[who, extremes.old],
			[
				{ do: opens, who: "one", what: "chest" },
				{ do: "pickUp", who: "one", what: "mug" },
			],
			{ one: at, two: "there", chest: at, mug: "chest" },
		);
		const { object } = things.chest;
		let most = 0;
		for (const { from, to, act } of s.moves.get("one")!.moves)
			for (let second = from; second < to; second += 2 * PICTURE) {
				const { acted, around } = s.at("one", second);
				const box = s.scene(second).all.things.get("chest") as Lying;
				expect(box).toMatchObject({ flat: true });
				object.matrix.copy(around.lying("chest", box));
				object.updateMatrixWorld(true);
				const lid = object.children[1]!;
				most = Math.max(most, lid.matrix.elements[5]! * -1);
				const body = placed(s.cast.one, acted);
				for (const side of SIDES) {
					const joints = ["arm", "elbow", "hand"].map((it) =>
						body.joint(`${side}_${it}`),
					);
					for (const [k, joint] of joints.slice(1).entries()) {
						const way = joint.clone().sub(joints[k]!);
						const ray = new Raycaster(
							joints[k]!,
							way.clone().normalize(),
							0,
							way.length(),
						);
						if (ray.intersectObject(lid, true).length)
							found.push(`${name} ${act} ${second.toFixed(2)} ${side}`);
					}
				}
			}
		// (Upside down, and level.)
		expect(most).toBeCloseTo(1, 5);
	}
	expect(found).toEqual([]);
});

test("what has a handle is given with its edge to whoever gives it, and lies as it lay", () => {
	const s = played(
		pairs[10]!,
		[
			{ do: "pickUp", who: "one", what: "knife" },
			{ do: "give", who: "one", what: "knife", to: "two" },
			{ do: "putDown", who: "two", what: "knife" },
		],
		{ one: "here", two: "beside", knife: "here" },
	);
	const give = s.moves.get("one")!.moves.find(({ act }) => act === "give")!;
	const { acted } = s.at("one", (give.from + give.to) / 2 - 0.05);
	const edge = new Vector3(0, 0, 1).transformDirection(acted.holds!);
	const toOther = new Vector3(1, 0, 0);
	expect(edge.dot(toOther)).toBeLessThan(-0.8);
	const up = new Vector3(0, 1, 0).transformDirection(
		s.at("two", s.seconds - 0.01).around.lying("knife", {
			at: [0.95, 0.6],
			yaw: Math.PI,
			afloat: false,
			turned: true,
		}),
	);
	expect(up.y).toBeCloseTo(1, 5);
});
