/** Stations as stages (src/stages/station): what falls on whoever stands there, and what lights them. */
import { expect, test } from "bun:test";
import { eras, GROUND, lands, shaped } from "../src/algorithms/station";
import { builtGeometry } from "../src/parts/grounds/shape";
import { overheadOf } from "../src/stages/open-overhead";
import { groundOf, playedAt } from "../src/stages/station/plan";
import { outOf, rowOn } from "../src/stages/station/put";

test("under a roof it neither rains nor snows, of glass or not; only one that is not of glass makes it dark", () => {
	for (const land of lands)
		for (const cover of ["glass", "folded"]) {
			const made = playedAt("station-platform", {
				land,
				roof: "flat",
				cover,
				covered: 1,
			});
			const { plan, put, stage } = made;
			const { shape, panes } = shaped(plan);
			const [town, clear] = [shape, panes].map((it) =>
				builtGeometry([{ shape: it, ...put, y: -GROUND }]),
			);
			const land_ = { stands: groundOf(made) };
			const over = overheadOf(stage, land_, town!, clear);
			for (const [mark, { at }] of Object.entries(stage.marks)) {
				const head = land_.stands(...at) + 1.6;
				expect([cover, mark, over.roofed(at[0], head, at[1])]).toEqual([
					cover,
					mark,
					1,
				]);
			}
			const { at } = stage.marks.waiting!;
			const half = (over.cells * 0.175) / 2;
			const cell =
				Math.floor((at[1] + half) / 0.175) * over.cells +
				Math.floor((at[0] + half) / 0.175);
			const [dry, dark] = [2, 3].map((k) => over.data[cell * 4 + k]!);
			expect(dry).toBeGreaterThan(0.95);
			if (cover === "glass") expect(dark).toBeLessThan(0.5);
			else expect(dark).toBeGreaterThan(0.95);
		}
});

test("each lamp of a row is where it hangs, whichever way the station lies", () => {
	for (const name of ["station-platform", "station-hall"] as const)
		for (const laid of ["facing", "terminus"])
			for (const built of eras) {
				const { plan, put } = playedAt(name, { laid, built });
				for (const it of plan.lights) {
					const own = rowOn(put, it);
					const [along, aside] =
						own.apart < 0 ? [0, -own.apart] : [own.apart, 0];
					const all = Array.from({ length: it.more + 1 }, (_, k) => [
						own.x + k * along,
						own.z + k * aside,
					]);
					for (let k = 0; k <= it.more; k++) {
						const [x, z] = outOf(put, [it.x + k * it.apart, it.z]);
						const off = all.map(([a, b]) => Math.hypot(a! - x, b! - z));
						expect(Math.min(...off)).toBeLessThan(1e-6);
					}
				}
			}
});
