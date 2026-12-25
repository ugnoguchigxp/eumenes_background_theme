/** One goes through arches: what there is of one from before it is there from within it too. */
import { expect, test } from "bun:test";
import { BLOCK, STRIDE } from "../src/parts/town/kinds";
import { buildTown } from "../src/parts/steamtown/block";
import { ARCH, Kind, plan } from "../src/parts/steamtown/kinds";
import { cityWay } from "../src/themes/walk/way";
import { createTownStreet } from "../src/places/town/street";
import { createWalker } from "../src/parts/walking/walker";

const rowsOf = (values: readonly number[]) =>
	Array.from({ length: values.length / STRIDE }, (_, i) =>
		values.slice(i * STRIDE, (i + 1) * STRIDE),
	);
/** Where a place in the world is in a box, whose middle is `row`'s, from `origin`. */
function within(
	row: readonly number[],
	origin: readonly number[],
	at: readonly number[],
) {
	const [dx, dz] = [
		at[0]! - origin[0]! - row[0]!,
		at[2]! - origin[1]! - row[2]!,
	];
	const turn = row[3]! + row[18]!;
	const [c, t] = [Math.cos(turn), Math.sin(turn)];
	return [dx * c + dz * t, at[1]! - row[1]!, dz * c - dx * t] as const;
}

test("every arch has an inside as large as its opening, and one who goes through a wall goes through that", () => {
	const met = { gate: 0, viaduct: 0 };
	for (const seed of [2, 3, 5, 7]) {
		const road = createTownStreet(plan, seed);
		const way = cityWay(road);
		for (let index = 0; index < 100; index++)
			for (const coarse of [false, true]) {
				const { origin, signs } = buildTown(road, index, coarse);
				const rows = rowsOf(signs);
				const insides = rows.filter((row) => row[7] === Kind.vault);
				const walls = rows.filter(
					(row) => row[7] === Kind.gate || row[7] === Kind.viaduct,
				);
				expect(insides.length).toBe(walls.length);
				walls.forEach((wall, i) => {
					const vault = insides[i]!;
					const gate = wall[7] === Kind.gate;
					expect(vault[0]).toBeCloseTo(wall[0]!, 6);
					expect(vault[2]).toBeCloseTo(wall[2]!, 6);
					// From mouth to mouth, whichever way one goes through the wall.
					expect(vault[6]).toBe(wall[gate ? 4 : 6]);
					expect(vault[18]! - wall[18]!).toBeCloseTo(gate ? Math.PI / 2 : 0, 6);
					const { beside } = gate ? ARCH.gate : ARCH.viaduct;
					expect(vault[4]).toBeCloseTo(wall[gate ? 6 : 4]! - 2 * beside, 6);
					expect(vault[1]).toBeLessThan(wall[1]!);
					expect(vault[1]! + vault[5]!).toBeLessThan(wall[1]! + wall[5]! - 1);
					expect(vault[5]!).toBeGreaterThan(vault[4]! / 2);
				});
				if (coarse) continue;
				for (let s = index * BLOCK - 4; s < (index + 1) * BLOCK + 4; s += 0.5) {
					if (s < 0) continue;
					const { eye } = createWalker(way, s).pose(0, true);
					walls.forEach((wall, i) => {
						const [x, y, z] = within(wall, origin, eye);
						if (Math.abs(x) > wall[4]! / 2 || Math.abs(z) > wall[6]! / 2)
							return;
						if (y < 0 || y > wall[5]!) return;
						met[wall[7] === Kind.gate ? "gate" : "viaduct"]++;
						const vault = insides[i]!;
						const [aside, up] = within(vault, origin, eye);
						// (A good way from its stones, and under where it begins to bend.)
						expect(Math.abs(aside)).toBeLessThan(vault[4]! / 2 - 1);
						expect(up).toBeLessThan(vault[5]! - vault[4]! / 2);
					});
				}
			}
	}
	expect(met.gate).toBeGreaterThan(100);
	expect(met.viaduct).toBeGreaterThan(10);
});
