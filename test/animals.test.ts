import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { inspectGeometry, makeAnimal } from "../scripts/animals/animal";
import { settled } from "../scripts/animals/asked";
import { agreeHeadDials } from "../scripts/animals/head-rules";
import { readAnimalBank } from "../scripts/animals/model";
import { buildAllMotions } from "../scripts/animals/motion";
import {
	ALL_SPECIES_NAMES,
	another,
	between,
} from "../scripts/animals/species";
import { understood } from "../scripts/animals/understood";

const BIN_PATH = "verification-reports/animals/animals.bin";
const hasBin = existsSync(BIN_PATH);

test("head-rules enforces linear constraints continuously", () => {
	const agreed = agreeHeadDials({
		eye_size: 1.1,
		skull_wide: -0.7,
		eye_apart: 1.1,
		ear_wide: 1.2,
		jaw_wide: 1.2,
		muzzle_wide: -0.7,
		stop_angle: 1.2,
		muzzle_len: 1.2,
	});
	expect(agreed.violations).toEqual([]);
	expect(agreed.dials.eye_apart!).toBeLessThanOrEqual(
		agreed.dials.skull_wide! + 0.56,
	);
	expect(agreed.dials.ear_wide!).toBeLessThanOrEqual(
		agreed.dials.skull_wide! + 0.91,
	);
});

test("between and understood reject cross-family mixes", () => {
	expect(() => between("wolf", "deer", 0.5)).toThrow();
	expect(() =>
		settled({ species: "wolf", mixWith: "deer", mixAmount: 0.5 }),
	).toThrow();
	const ok = between("dachshund", "greyhound", 0.4);
	expect(ok.mixWith).toBe("greyhound");
	const clean = understood({
		species: "wolf",
		mixWith: "deer",
		mixAmount: 0.5,
		dials: { muzzle_len: 999, unknownDial: 1 },
	});
	expect(clean.mixWith).toBeUndefined();
	expect(clean.dials?.muzzle_len).toBeLessThanOrEqual(1.2);
	expect(clean.dials?.unknownDial).toBeUndefined();
});

test("all 16 species + 50 random individuals have valid geometry, weights, and motions", async () => {
	if (!hasBin) return;
	const bank = readAnimalBank(
		new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
	);
	expect(ALL_SPECIES_NAMES.length).toBe(16);

	for (const sp of ALL_SPECIES_NAMES) {
		const s = settled({ species: sp, seed: 7, sex: 0.9 });
		const a = makeAnimal(bank, s, { includePieces: true, applyPose: false });
		const info = inspectGeometry(a);
		expect(info.nanCount).toBe(0);
		expect(info.degenerateTris).toBe(0);
		expect(info.minY).toBeCloseTo(0, 3);
		expect(info.leftEarMeanX).toBeGreaterThan(0);
		expect(info.rightEarMeanX).toBeLessThan(0);
		expect(a.violations).toEqual([]);

		// Verify Piece skin weights sum to 255
		for (const p of a.pieces) {
			const nV = p.at.length / 3;
			for (let v = 0; v < nV; v++) {
				const sum =
					p.hold[v * 4]! +
					p.hold[v * 4 + 1]! +
					p.hold[v * 4 + 2]! +
					p.hold[v * 4 + 3]!;
				expect(sum).toBe(255);
			}
		}

		// Verify all 6 motions return finite values and positive speed for locomotion
		const motions = buildAllMotions(a.rest, a.family, a.shoulderHeight);
		expect(motions.length).toBe(6);
		for (const m of motions) {
			if (m.name === "walk" || m.name === "trot" || m.name === "run") {
				expect(m.speed).toBeGreaterThan(0);
			} else {
				expect(m.speed).toBe(0);
			}
			const st = m.at(m.seconds * 0.37);
			expect(Number.isFinite(st.rootOffsetY)).toBe(true);
		}
	}

	// 50 random individuals across both families
	for (let i = 0; i < 50; i++) {
		const sp = ALL_SPECIES_NAMES[i % ALL_SPECIES_NAMES.length]!;
		const v = another(sp, 500 + i * 19);
		const a = makeAnimal(bank, v, { includePieces: false, applyPose: false });
		const info = inspectGeometry(a);
		expect(info.nanCount).toBe(0);
		expect(info.degenerateTris).toBe(0);
		expect(a.violations).toEqual([]);
	}
});
