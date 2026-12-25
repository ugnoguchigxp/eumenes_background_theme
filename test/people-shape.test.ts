import { expect, test } from "bun:test";
import { type Asked, settled } from "../scripts/people/asked";
import {
	beards,
	brows,
	type Feature,
	kinds,
	type Origin,
	origins,
} from "../scripts/people/choices";
import { bodyDials, faceDials, lookDials } from "../scripts/people/dials";
import { bodyShapings } from "../scripts/people/figure";
import { type Made } from "../scripts/people/person";
import { shapings } from "../scripts/people/sculpt";
import { all, make, middling, model, own, stirred } from "./people.fixture";

test("every dial is on the screen once, and the screen has none that does nothing", () => {
	const face = all(faceDials).map(({ name }) => name);
	const body = all(bodyDials).map(({ name }) => name);
	expect(face.toSorted()).toEqual(
		[
			...model.measures.face.map(({ name }) => name),
			...Object.keys(shapings),
		].toSorted(),
	);
	expect(body.toSorted()).toEqual(
		[
			...model.measures.body.map(({ name }) => name),
			...bodyShapings,
		].toSorted(),
	);
	const look = settled({}).look as unknown as Record<string, unknown>;
	for (const [name] of Object.values(lookDials).flat())
		expect(typeof look[name]).toBe("number");
});

test("a kind of feature has a name of its own, and turns only dials there are", () => {
	expect(brows).toHaveLength(15);
	for (const list of [brows, beards, ...Object.values(kinds)])
		expect(new Set(list.map(({ name }) => name)).size).toBe(list.length);
	const known = new Set([
		...model.measures.face.map(({ name }) => name),
		...Object.keys(shapings),
	]);
	for (const { dials } of Object.values(kinds).flat())
		for (const name of Object.keys(dials)) expect(known).toContain(name);
	expect(model.origins.names).toEqual(Object.keys(origins));
});

test("a measure comes out as it was asked for", () => {
	const flat = middling();
	// A measure and a shaping of one name would leave one of them without effect.
	for (const { name } of model.measures.face)
		expect(name in shapings).toBe(false);
	for (const { name } of model.measures.face)
		for (const much of [-3, 3]) {
			const got =
				middling({ face: { [name]: much } }).face[name]! - flat.face[name]!;
			expect(got / much).toBeWithin(0.95, 1.02);
		}
});

const balls = [1, -1].map((g) =>
	[...Array(model.head).keys()].filter(
		(v) => model.gaze[v * 3 + 2] && model.at[v * 3]! * g > 0,
	),
);
const { skin } = model.parts;
/** Where each triangle of the face's and the neck's skin begins in the list of them. The head's own
 * mesh goes on down to the chest. */
const faces = [...Array(skin.length / 3).keys()]
	.map((i) => i * 3)
	.filter(
		(i) =>
			skin[i]! < model.head &&
			!model.zones[skin[i]! * 3 + 2] &&
			model.at[skin[i]! * 3 + 1]! > 1.4,
	);
/** Which way a triangle faces, as long as twice its size. */
function cross(at: Float32Array, i: number): [number, number, number] {
	const [a, b, c] = [skin[i]! * 3, skin[i + 1]! * 3, skin[i + 2]! * 3];
	const [x, y, z] = [at[a]!, at[a + 1]!, at[a + 2]!];
	const [ex, ey, ez] = [at[b]! - x, at[b + 1]! - y, at[b + 2]! - z];
	const [fx, fy, fz] = [at[c]! - x, at[c + 1]! - y, at[c + 2]! - z];
	return [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx];
}

/** The middle of an eyeball and half its size each way. */
function ballOf(at: Float32Array, ball: number[]) {
	const [low, high] = [Math.min, Math.max].map((of) =>
		[0, 1, 2].map((k) =>
			ball.reduce((a, v) => of(a, at[v * 3 + k]!), of === Math.min ? 9 : -9),
		),
	) as [number[], number[]];
	return {
		middle: low.map((n, k) => (n + high[k]!) / 2),
		half: low.map((n, k) => (high[k]! - n) / 2),
	};
}
/** The very edges of the lids, which turn inward and lie under the lashes' line: no nearer is anything seen
 * of the skin round an eye. */
const edges = (() => {
	const round = balls.map((ball) => ballOf(model.at, ball));
	return new Set(
		[...Array(model.head).keys()].filter((v) =>
			round.some(
				({ middle, half }) =>
					Math.hypot(...middle.map((n, k) => model.at[v * 3 + k]! - n)) <
					half[0]! + 0.0022,
			),
		),
	);
})();

/** Square millimetres of a face that are turned over, and how far a lid's edge is inside its eyeball,
 * which a drawing makes taller than wide. */
function harm(made: Made, flat: Made) {
	let over = 0;
	for (const i of faces) {
		const now = cross(made.at, i);
		const [x, y, z] = now;
		// Under the jaw, far behind the chin, nobody looks.
		const v = skin[i]! * 3;
		if (model.at[v + 1]! < 1.49 && model.at[v + 2]! < 0.075) continue;
		if ([0, 1, 2].some((k) => edges.has(skin[i + k]!))) continue;
		const [p, q, r] = cross(flat.at, i);
		if (x * p + y * q + z * r < 0) over += Math.hypot(x, y, z) * 5e5;
	}
	let deep = 0;
	balls.forEach((ball, side) => {
		const { middle, half } = ballOf(made.at, ball);
		for (const v of model.lids[side]!) {
			const far = Math.hypot(
				...middle.map((n, k) => (made.at[v * 3 + k]! - n) / half[k]!),
			);
			deep = Math.max(deep, half[0]! * (1 - far) * 1000);
		}
	});
	return { over, deep };
}

test("every dial of the face does something, and at its end neither folds the skin nor puts a lid into the eye", () => {
	const flat = middling();
	const bad = all(faceDials).flatMap(({ name, low, high }) =>
		[low, high].flatMap((much) => {
			const made = middling({ face: { [name]: much } });
			if (much) expect(stirred(made, flat)).toBeGreaterThan(0.8);
			const { over, deep } = harm(made, flat);
			// Behind an ear that stands out there is a fold. The head is that of a drawing, so it is large.
			return over > (name.startsWith("ear") ? 80 : 66) || deep > 1.1
				? [
						`${name} ${much}: ${over.toFixed(1)} mm² over, ${deep.toFixed(2)} mm deep`,
					]
				: [];
		}),
	);
	expect(bad).toEqual([]);
}, 30_000);

// A thin neck has hollows where a middling one has none: more of it may turn.
test("neither does any kind of feature, nor a heavy or a light body", () => {
	const flat = middling();
	const asked: [string, Asked][] = [
		...(Object.keys(kinds) as Feature[]).flatMap((feature) =>
			kinds[feature].map(({ name }): [string, Asked] => [
				`${feature} ${name}`,
				{ kinds: { ...own, [feature]: name } },
			]),
		),
		["light", { body: { weight: -3.5 } }],
		["heavy", { body: { weight: 3.5 } }],
	];
	const bad = asked.flatMap(([name, it]) => {
		const { over, deep } = harm(middling(it), flat);
		return over > (it.body ? 85 : 40) || deep > 1.1
			? [`${name}: ${over.toFixed(1)} mm² over, ${deep.toFixed(2)} mm deep`]
			: [];
	});
	expect(bad).toEqual([]);
}, 30_000);

test("men are taller and broader than women, and everybody is of a height people have", () => {
	const [woman, man] = [-1, 1].map((sex) => middling({ sex }));
	// With the head of a drawing, which is taller.
	expect(woman!.height).toBeWithin(1.58, 1.71);
	expect(man!.height).toBeWithin(1.72, 1.87);
	for (let seed = 0; seed < 40; seed++)
		expect(make(settled({ seed })).height).toBeWithin(1.4, 2.08);
});

test("where people come from shows in the face, and a mixture lies between", () => {
	const lips = (origin: Partial<Record<Origin, number>>) =>
		middling({ origin }).face.upperLip!;
	const [a, b] = [lips({ white: 1 }), lips({ black: 1 })];
	expect(b - a).toBeGreaterThan(0.5);
	expect(lips({ white: 1, black: 1 })).toBeCloseTo((a + b) / 2, 1);
});

test("a dial that is only touched does not make the face jump", () => {
	const asked: Asked = {
		seed: 12,
		age: 70,
		kinds: {
			contour: "long",
			nose: "long",
			eyes: "deep",
			mouth: "full",
			ears: "large",
		},
	};
	const still = make(settled(asked));
	for (const { name } of all(faceDials)) {
		const now = make(settled({ ...asked, face: { [name]: 0.001 } })).at;
		const most = still.at.reduce(
			(a, n, i) => Math.max(a, Math.abs(n - now[i]!)),
			0,
		);
		expect(most * 1000).toBeLessThan(0.05);
	}
}, 30_000);

test("brows are pushed out by as much as is said", () => {
	const flat = middling();
	const ridge = middling({ face: { browOut: 1.5 } }).at;
	const out = (mark: string) => {
		const v = model.marks[mark]! * 3 + 2;
		return (ridge[v]! - flat.at[v]!) * 1000;
	};
	expect(out("browin_l")).toBeWithin(4, 7);
	expect(out("glabella")).toBeWithin(3, 7);
});

test("the bones of the eyes stay in the middle of the eyeballs", () => {
	const middle = (made: Made, g: number) => {
		const ball = [...Array(model.head).keys()].filter(
			(v) => model.gaze[v * 3 + 2] && model.at[v * 3]! * g > 0,
		);
		// Half way from its lowest corner to its highest: its outer side is drawn in.
		const by = ball.toSorted(
			(a, c) => made.at[a * 3 + 1]! - made.at[c * 3 + 1]!,
		);
		const ends = [by[0]!, by.at(-1)!];
		return [0, 1, 2].map(
			(k) => (made.at[ends[0]! * 3 + k]! + made.at[ends[1]! * 3 + k]!) / 2,
		);
	};
	const off = (made: Made, g: number) => {
		const bone =
			model.bones.names.indexOf(g > 0 ? "left_eye" : "right_eye") * 3;
		return middle(made, g).map((n, k) => n - made.joints[bone + k]!);
	};
	const flat = middling();
	for (const asked of [
		{ face: { eyeUp: 1.5, eyeApart: 1.5, eyeOut: 1.5 } },
		{ body: { neckLong: 2, headSize: 2 } },
	])
		for (const g of [1, -1])
			off(middling(asked), g).forEach((n, k) => {
				expect(Math.abs(n - off(flat, g)[k]!) * 1000).toBeLessThan(0.4);
			});
});
