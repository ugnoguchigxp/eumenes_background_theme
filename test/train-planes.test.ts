/** Nothing that is built beside the line has two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { shaped } from "../src/algorithms/station";
import { Kind, STRIDE } from "../src/parts/buildings/writer";
import { buildChunk } from "../src/places/railway/city";
import { EYE } from "../src/places/railway/parts";
import {
	CHUNK,
	createRoute,
	landscapes,
	type Route,
} from "../src/places/railway/route";
import { borne, stationAt } from "../src/places/railway/stations";
import { doubled } from "./coplanar";
import { flickers, pieceOf, turned, type Scene, type V } from "./planes";

/** Metres from the line within which what is built is looked at: further on a wall is a few pixels wide. */
const DEEP = 130;

/** The boxes beside a line, as its vertex shader puts them, and the window that goes by. */
function passed(route: Route): Scene {
	return {
		kinds: Kind,
		// (Light is added to what lies behind it, whichever of the two comes first.)
		plain: [Kind.glow],
		clear: [
			Kind.fence,
			Kind.balcony,
			Kind.glow,
			Kind.frame,
			Kind.lamp,
			Kind.light,
		],
		// (The near plane of ../src/places/railway/scene.ts.)
		near: 0.5,
		pieces(index) {
			const { box } = buildChunk(route, index);
			return Array.from({ length: box.length / STRIDE }, (_, i) =>
				Array.from(box.slice(i * STRIDE, (i + 1) * STRIDE)),
			)
				.filter((row) => row[2]! > -DEEP)
				.map((row) => {
					const [own, y, z, turn, w, h, d, kind] = row as [
						...V,
						number,
						...V,
						number,
					];
					const [c, s] = [row[16]!, row[17]!];
					const x = own + index * CHUNK;
					const at = `${x.toFixed(1)}, ${z.toFixed(2)}, ${y.toFixed(1)} up`;
					return pieceOf(
						{ kind, size: [w, h, d], at },
						Array.from({ length: 8 }, (_, i): V => {
							const along = (i & 1 ? 0.5 : -0.5) * w;
							const [a, up] = turned(along, i & 2 ? h : 0, turn);
							const out = (i & 4 ? 0.5 : -0.5) * d;
							return [x + a * c + out * s, y + up, z - a * s + out * c];
						}),
					);
				});
		},
		eyes: (index) =>
			Array.from({ length: 80 }, (_, i): V => [
				(index + 0.5) * CHUNK - 160 + i * 4,
				EYE,
				0,
			]),
	};
}

for (const [landscape, seed] of [
	["city", 3],
	["city", 11],
	["suburb", 3],
	["suburb", 5],
	["industry", 3],
	["industry", 5],
] as const)
	test(`beside the line of number ${seed} no two faces that show lie in one plane: ${landscape}`, () => {
		const scene = passed(createRoute(seed, landscape));
		expect(flickers(scene, 0, 14)).toEqual([]);
	}, 60_000);

test("nor at any of the stations along it", () => {
	const known = new Set<string>();
	const wrong: string[] = [];
	for (const landscape of landscapes)
		for (let seed = 0; seed < 6; seed++) {
			const route = createRoute(seed, landscape);
			const stop = route.nextStop(0);
			const event = route
				.between(stop - 1, stop + 1)
				.find(({ kind }) => kind === "station")!;
			const { plan } = stationAt(route, event);
			known.add(JSON.stringify(plan.asked));
			const { shape, panes } = shaped(plan);
			for (const [what, own] of [
				["shape", shape],
				["panes", panes],
				["what bears it", borne(plan)],
			] as const)
				for (const one of doubled(own))
					wrong.push(`${landscape} ${seed} ${what} ${JSON.stringify(one)}`);
		}
	expect(known.size).toBeGreaterThan(8);
	expect(wrong.slice(0, 5)).toEqual([]);
}, 60_000);
