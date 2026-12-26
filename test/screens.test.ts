/** Screens of things (src/things/kit/screens.ts): what they show lies on their glass, however that is bent. */
import { expect, test } from "bun:test";
import { thingOf } from "../scripts/things/all";
import { randomOf } from "../src/algorithms/random";
import type { V } from "../src/algorithms/vector";
import { heap, type Heap } from "../src/things/kit/heap";
import { pictured } from "../src/things/kit/pictures";
import { bend, glassOf } from "../src/things/kit/screens";

const LIFT = 0.0004;
const [WIDE, HIGH] = [0.4, 0.3];

/** The three corners of each face of what is called so. */
const facesOf = (all: Heap, isIt: (name: string) => boolean) =>
	all
		.boxes()
		.filter(([name]) => isIt(name))
		.flatMap(([, { box }]) =>
			Array.from(
				{ length: box.index.length / 3 },
				(_, i) =>
					[0, 1, 2].map((k) => {
						const at = box.index[i * 3 + k]! * 3;
						return box.position.slice(at, at + 3);
					}) as unknown as readonly [V, V, V],
			),
		);
/** How far ahead a face is at a place that it covers. */
function aheadAt(
	faces: ReturnType<typeof facesOf>,
	[x, y]: readonly [number, number],
) {
	for (const [a, b, c] of faces) {
		const [p, q, r, s] = [b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]];
		const whole = p * s - q * r;
		const u = ((x - a[0]) * s - (y - a[1]) * r) / whole;
		const v = ((y - a[1]) * p - (x - a[0]) * q) / whole;
		if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
		return a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v;
	}
	return undefined;
}
/** How far the middle of each face of a picture is before the glass, in sheets. */
function sheetsOf(all: Heap) {
	const glass = facesOf(all, (name) => name === "black-glass");
	return facesOf(all, (name) => name !== "black-glass").flatMap((face) => {
		const [x, y, z] = [0, 1, 2].map(
			(k) => face.reduce((sum, at) => sum + at[k]!, 0) / 3,
		) as unknown as V;
		const under = aheadAt(glass, [x, y]);
		return under === undefined ? [] : [(z - under) / LIFT];
	});
}

test.each([
	[2, 2],
	[3, 3],
	[5, 4],
] as const)(
	"on a tube of %i by %i flat pieces, each sheet of a picture is as far before the glass as it was drawn",
	(across, along) => {
		const all = heap();
		glassOf(all, [WIDE, HIGH], "desk", randomOf(1), {
			lift: LIFT,
			pieces: [across, along],
		});
		const sheets = sheetsOf(all);
		expect(sheets.length).toBeGreaterThan(200);
		// (The ground behind round corners is half a sheet before it.)
		expect(
			sheets.filter((far) => Math.abs(far * 2 - Math.round(far * 2)) > 0.02),
		).toEqual([]);
		expect(Math.min(...sheets)).toBeCloseTo(0.5, 1);
	},
);

test("and so it is on a screen that is bent about whoever sits before it", () => {
	const all = heap();
	all.of("black-glass");
	pictured(all, "desk", [WIDE, HIGH], randomOf(1), { lift: LIFT });
	const [x, y] = [WIDE / 2, HIGH / 2];
	const { position, normal, index } = all.of("black-glass");
	position.push(-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0);
	normal.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
	index.push(0, 1, 2, 0, 2, 3);
	bend(all, WIDE, 1, 0.002);
	expect(Math.min(...sheetsOf(all))).toBeGreaterThan(0.9);
});

test.each([
	["homecomputer", { kind: "round" }],
	["laptop", {}],
	["laptop", { kind: "business", open: 135 }],
	["monitor", { tilt: 15 }],
	["monitor", { kind: "tube" }],
	["bigscreen", { up: 1.2 }],
] as const)(
	"the colours of a sky lie where the sky is: %s %j",
	async (name, values) => {
		const make = await thingOf(name);
		for (const shows of ["view", "game"]) {
			const sky = make({ ...values, shows }).parts.find(
				({ washes }) => washes?.length,
			)!;
			const { position } = sky.shape;
			const ys = position.filter((_, i) => i % 3 === 1);
			const [low, high] = [Math.min(...ys), Math.max(...ys)];
			for (const { from, to } of sky.washes!)
				for (const [, y] of [from, to]) {
					expect(y).toBeGreaterThan(low);
					expect(y).toBeLessThan(high);
				}
		}
	},
);
test("a sky that is laid flat has one colour all over", async () => {
	const make = await thingOf("laptop");
	const { parts } = make({ kind: "business", open: 180, shows: "view" });
	expect(parts.filter(({ washes }) => washes)).toEqual([]);
});
