import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { inspectGeometry, makeAnimal } from "../scripts/animals/animal";
import { settled } from "../scripts/animals/asked";
import {
	ALL_DIAL_BOUNDS,
	COAT_PATTERNS,
	PUPIL_SHAPES,
} from "../scripts/animals/dials";
import { agreeHeadDials } from "../scripts/animals/head-rules";
import { readAnimalBank } from "../scripts/animals/model";
import {
	applyExpressiveOverlay,
	blendMotionFrames,
	buildAllMotions,
	buildLieMotion,
	buildMotion,
	buildStretchMotion,
	computeLookAngles,
} from "../scripts/animals/motion";
import { getAnatMap, paintAnimalTexture } from "../scripts/animals/paint";
import {
	ALL_SPECIES_NAMES,
	another,
	between,
} from "../scripts/animals/species";
import { BONE_INDEX, rotateBoneChain } from "../scripts/animals/rig";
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

test.skipIf(!hasBin)(
	"all 16 species + 50 random individuals have valid geometry, weights, and motions",
	async () => {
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
	},
);

test("explicit zero mane/horns respected and mixed lion/deer honor sex scaling", () => {
	expect(
		settled({ species: "lion", sex: 1, coat: { mane: 0 } }).coat.mane,
	).toBe(0);
	expect(
		settled({ species: "deer", sex: 1, horns: { amount: 0 } }).horns.amount,
	).toBe(0);

	const femaleLionMix = settled({
		species: "cat",
		mixWith: "lion",
		mixAmount: 0.6,
		sex: -1,
	});
	const maleLionMix = settled({
		species: "cat",
		mixWith: "lion",
		mixAmount: 0.6,
		sex: 1,
	});
	expect(femaleLionMix.coat.mane).toBeLessThan(maleLionMix.coat.mane);

	const femaleDeerMix = settled({
		species: "goat",
		mixWith: "deer",
		mixAmount: 0.8,
		sex: -1,
	});
	const maleDeerMix = settled({
		species: "goat",
		mixWith: "deer",
		mixAmount: 0.8,
		sex: 1,
	});
	expect(femaleDeerMix.horns.amount).toBeLessThan(maleDeerMix.horns.amount);
});

test.skipIf(!hasBin)(
	"sit and graze motions compute grounded rootOffsetY and ear/tail overrides move vertices",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		for (const sp of ["shiba", "deer"]) {
			const s = settled({ species: sp, seed: 3, sex: 0.5 });
			const a = makeAnimal(bank, s, { includePieces: false, applyPose: false });
			const sit = buildMotion("sit", a.rest, a.family, a.shoulderHeight);
			const graze = buildMotion("graze", a.rest, a.family, a.shoulderHeight);
			const sitY = sit.at(0.5).rootOffsetY;
			const grazeY = graze.at(0.5).rootOffsetY;
			expect(Number.isFinite(sitY)).toBe(true);
			expect(Number.isFinite(grazeY)).toBe(true);
			expect(Math.abs(sitY)).toBeGreaterThan(0.005);
		}

		const baseShiba = makeAnimal(
			bank,
			settled({
				species: "shiba",
				seed: 1,
				ears: { droop: 0 },
				tail: { curl: 0.9 },
			}),
			{ includePieces: false, applyPose: false },
		);
		const moddedShiba = makeAnimal(
			bank,
			settled({
				species: "shiba",
				seed: 1,
				ears: { droop: 1 },
				tail: { curl: 0 },
			}),
			{ includePieces: false, applyPose: false },
		);
		let maxDiff = 0;
		for (let i = 0; i < baseShiba.at.length; i++) {
			maxDiff = Math.max(
				maxDiff,
				Math.abs(baseShiba.at[i]! - moddedShiba.at[i]!),
			);
		}
		expect(maxDiff).toBeGreaterThan(0.02);
	},
);

test.skipIf(!hasBin)(
	"paintAnimalTexture produces valid RGBA and dilates UV gutters across all 9 patterns & 3 pupils",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		const fam = bank.families.carnivore;
		const size = 128;
		const map = getAnatMap(fam, size);

		// Verify there is at least one border gutter pixel adjacent to a UV island
		let borderIdx = -1;
		for (let y = 1; y < size - 1 && borderIdx < 0; y++) {
			for (let x = 1; x < size - 1; x++) {
				const idx = y * size + x;
				if (
					!map.mask[idx] &&
					(map.mask[idx - 1] ||
						map.mask[idx + 1] ||
						map.mask[idx - size] ||
						map.mask[idx + size])
				) {
					borderIdx = idx;
					break;
				}
			}
		}

		for (const pattern of COAT_PATTERNS) {
			const pupil =
				PUPIL_SHAPES[COAT_PATTERNS.indexOf(pattern) % PUPIL_SHAPES.length]!;
			const s = settled({
				species: "shiba",
				seed: 12,
				coat: { pattern, baseColour: "#5b554e", subColour: "#eae5dc" },
				look: { pupil },
			});
			const rgba = paintAnimalTexture(fam, s, 1.4, size);
			expect(rgba.length).toBe(size * size * 4);
			let minLum = 255;
			let maxLum = 0;
			for (let i = 0; i < size * size; i++) {
				expect(rgba[i * 4 + 3]).toBe(255);
				const lum =
					rgba[i * 4]! * 0.299 +
					rgba[i * 4 + 1]! * 0.587 +
					rgba[i * 4 + 2]! * 0.114;
				if (lum < minLum) minLum = lum;
				if (lum > maxLum) maxLum = lum;
			}
			expect(maxLum - minLum).toBeGreaterThan(20);
			if (borderIdx >= 0) {
				expect(rgba[borderIdx * 4 + 3]).toBe(255);
			}
		}
	},
);

test.skipIf(!hasBin)(
	"expressive quadruped motions (lie, stretch, blend, overlay, lookAngles) stay finite and grounded",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		const shiba = makeAnimal(bank, settled({ species: "shiba", seed: 1 }), {
			includePieces: false,
			applyPose: false,
		});
		const lie = buildLieMotion(shiba.rest, shiba.family, shiba.shoulderHeight);
		const stretch = buildStretchMotion(
			shiba.rest,
			shiba.family,
			shiba.shoulderHeight,
		);
		expect(lie.speed).toBe(0);
		expect(stretch.speed).toBe(0);

		const lieF = lie.at(1.2);
		const stretchStart = stretch.at(0);
		const stretchMid = stretch.at(stretch.seconds * 0.5);
		const stretchEnd = stretch.at(stretch.seconds);
		expect(Number.isFinite(lieF.rootOffsetY)).toBe(true);
		expect(Number.isFinite(stretchMid.rootOffsetY)).toBe(true);
		expect(Math.abs(stretchStart.rootOffsetY)).toBeLessThan(0.02);
		expect(Math.abs(stretchEnd.rootOffsetY)).toBeLessThan(0.02);

		const midBlend = blendMotionFrames(lieF, stretchMid, 0.5);
		expect(Number.isFinite(midBlend.rootOffsetY)).toBe(true);
		const atZero = blendMotionFrames(lieF, stretchMid, 0);
		expect(atZero.rootOffsetY).toBeCloseTo(lieF.rootOffsetY, 6);

		const overlaid = applyExpressiveOverlay(midBlend, {
			lookYaw: 0.5,
			lookPitch: -0.2,
			headTilt: 0.15,
			earMood: 0.8,
			tailWag: { second: 0.25, speed: 3.0, amp: 0.3, lift: 0.2 },
			bark: 0.8,
		});
		expect(Number.isFinite(overlaid.rootOffsetY)).toBe(true);
		expect(Object.keys(overlaid.rotations).length).toBeGreaterThan(5);

		// Look target directly left (+X) should give positive yaw (~+PI/2)
		const leftLook = computeLookAngles(
			[0, 0, 0],
			0,
			[0, 0.3, 0.2],
			[1, 0.3, 0.2],
		);
		expect(leftLook.yaw).toBeGreaterThan(1.0);
		// Look target higher (+Y) should give negative pitch (-rx looks UP)
		const upLook = computeLookAngles(
			[0, 0, 0],
			0,
			[0, 0.3, 0.2],
			[0, 1.3, 1.2],
		);
		expect(upLook.pitch).toBeLessThan(-0.3);
	},
);

test.skipIf(!hasBin)(
	"walk keeps all four paws on the floor throughout each stance, including the loop seam",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		for (const species of ALL_SPECIES_NAMES) {
			const a = makeAnimal(
				bank,
				{ species, seed: 5, sex: 0.85 },
				{ includePieces: false },
			);
			const walk = buildMotion("walk", a.rest, a.family, a.shoulderHeight);
			for (const [toe, offset] of [
				["front_toe_l", 0],
				["front_toe_r", 0.5],
				["hind_toe_l", 0.25],
				["hind_toe_r", 0.75],
			] as const) {
				const j = BONE_INDEX[toe] * 3;
				let startZ = 0;
				for (let f = 0; f <= 24; f++) {
					const time = (f / 32 - offset) * walk.seconds;
					const st = walk.at(time);
					const pos = rotateBoneChain(a.rest, st.rotations).positions;
					const z = pos[j + 2]! + time * walk.speed;
					if (!f) startZ = z;
					const height = pos[j + 1]! + st.rootOffsetY;
					if (f <= 20) {
						expect(Math.abs(z - startZ)).toBeLessThan(0.005 * a.shoulderHeight);
						expect(Math.abs(height)).toBeLessThan(0.005 * a.shoulderHeight);
					}
					if (f === 24) expect(height).toBeGreaterThan(0.05 * a.shoulderHeight);
				}
			}
		}
	},
);

test.skipIf(!hasBin)(
	"lying brings the chest and paws of both film animals to the boards",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		for (const asked of [
			{ species: "shiba", seed: 12, sex: 0.6 },
			{ species: "cat", seed: 27, sex: -0.5 },
		]) {
			const a = makeAnimal(bank, { ...asked, pose: "lie" });
			for (const id of [0, 4, 5, 6, 7]) {
				let y = Infinity;
				for (let i = 0; i < a.at.length / 3; i++)
					if (a.anat[i * 5 + 3] === id) y = Math.min(y, a.at[i * 3 + 1]!);
				expect(Math.abs(y)).toBeLessThan(0.005 * a.shoulderHeight);
			}
		}
	},
);

test.skipIf(!hasBin)(
	"eye separation, ear shape, coat length and tail brush each affect their own region",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		const base = { species: "shiba", seed: 12 };
		const a = makeAnimal(bank, base);
		for (const [id, change] of [
			[8, { dials: { eye_apart: 0.5 } }],
			[2, { ears: { kind: "lopLong" } }],
			[0, { coat: { kind: "long" } }],
			[3, { tail: { bushiness: 0 } }],
		] as const) {
			const b = makeAnimal(bank, { ...base, ...change });
			let moved = 0;
			for (let i = 0; i < a.at.length / 3; i++) {
				if (a.anat[i * 5 + 3] !== id) continue;
				for (let k = 0; k < 3; k++)
					moved = Math.max(
						moved,
						Math.abs(a.at[3 * i + k]! - b.at[3 * i + k]!),
					);
			}
			expect(moved).toBeGreaterThan(0.001);
		}
	},
);

test.skipIf(!hasBin)(
	"each family responds to all body and head dials, including lateral eye spacing",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["shiba", "deer"]) {
			const base = { species, seed: 7, sex: 0 };
			const opts = { includePieces: false };
			const a = makeAnimal(bank, base, opts);
			for (const [key, bound] of Object.entries(ALL_DIAL_BOUNDS)) {
				const b = makeAnimal(
					bank,
					{ ...base, dials: { [key]: bound.max } },
					opts,
				);
				let distance = 0;
				for (let i = 0; i < a.at.length; i++) {
					if (
						(key === "eye_apart" || key === "eye_size") &&
						a.anat[Math.floor(i / 3) * 5 + 3] !== 8
					)
						continue;
					distance = Math.max(distance, Math.abs(a.at[i]! - b.at[i]!));
				}
				expect(distance, species + " " + key).toBeGreaterThan(
					0.001 * a.shoulderHeight,
				);
				expect(inspectGeometry(b).degenerateTris).toBe(0);
			}
		}
	},
);
