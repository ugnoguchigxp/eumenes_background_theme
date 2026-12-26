import { expect, test } from "bun:test";
import { train, trainKinds, trainNames } from "../src/algorithms/train";

const range = (mesh: ReturnType<typeof train>, k: number) => {
	const own = [...mesh.position].filter((_, i) => i % 3 === k);
	return [Math.min(...own), Math.max(...own)] as const;
};
test("every kind is as long, wide and high as it says", () => {
	for (const name of trainNames) {
		const kind = trainKinds[name];
		const mesh = train(kind, 7);
		const [x, y, z] = [range(mesh, 0), range(mesh, 1), range(mesh, 2)];
		expect(z[1] - z[0]).toBeCloseTo(kind.long, 0);
		expect(x[1] - x[0]).toBeGreaterThan(kind.wide * 0.8);
		expect(y[1]).toBeGreaterThan(kind.high * 0.85);
		expect(mesh.position.length).toBe(mesh.normal.length);
		expect(mesh.extra.part!.data.length).toBe(mesh.position.length / 3);
		for (let i = 0; i < mesh.normal.length; i += 3)
			expect(
				Math.hypot(mesh.normal[i]!, mesh.normal[i + 1]!, mesh.normal[i + 2]!),
			).toBeCloseTo(1, 5);
	}
});
test("the same values make the same shape, and a longer nose narrows the front", () => {
	const e5 = trainKinds.shinkansen;
	expect(train(e5, 3).position).toEqual(train(e5, 3).position);
	const blunt = train({ ...e5, nose: 0, tipWide: 1, tipHigh: 1 }, 3);
	const front = (mesh: ReturnType<typeof train>) => {
		let most = 0;
		for (let i = 0; i < mesh.position.length; i += 3)
			if (mesh.position[i + 2]! > 8)
				most = Math.max(most, Math.abs(mesh.position[i]!));
		return most;
	};
	expect(front(train(e5, 3))).toBeLessThan(front(blunt));
});
test("values outside their range stop it by name", () => {
	expect(() => train({ ...trainKinds.metro, wide: 9 }, 0)).toThrow(RangeError);
	expect(() => train({ ...trainKinds.metro, wide: 9 }, 0)).toThrow(/wide/);
	expect(() => train({ ...trainKinds.steam, drivers: 9 }, 0)).toThrow(
		/drivers/,
	);
});
