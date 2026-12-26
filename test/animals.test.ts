import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { Vector3 } from "three";
import { inspectGeometry, makeAnimal } from "../scripts/animals/animal";
import { settled } from "../scripts/animals/asked";
import {
	ALL_DIAL_BOUNDS,
	COAT_PATTERNS,
	PUPIL_SHAPES,
} from "../scripts/animals/dials";
import { eyelids } from "../scripts/animals/face";
import { agreeHeadDials } from "../scripts/animals/head-rules";
import { readAnimalBank } from "../scripts/animals/model";
import { buildMoodMotion, moods } from "../scripts/animals/mood";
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
import {
	legs,
	walkDistance,
	walkDuty,
	walkPose,
} from "../scripts/animals/support";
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
	"all 17 species + 50 random individuals have valid geometry, weights, and motions",
	async () => {
		const bank = readAnimalBank(
			new Uint8Array(await Bun.file(BIN_PATH).arrayBuffer()),
		);
		expect(ALL_SPECIES_NAMES.length).toBe(17);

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

test.skipIf(!hasBin)(
	"golden has its own skull and pendant ears, with feathering behind the legs and below the tail",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		const asked = { species: "golden", seed: 12, sex: 0.6 };
		const dog = makeAnimal(bank, asked);
		const short = makeAnimal(bank, { ...asked, coat: { kind: "smooth" } });
		const other = makeAnimal(bank, { ...asked, species: "retriever" });
		expect(dog.settled.coat.kind).toBe("long");
		expect(dog.pieces.some((p) => p.name === "feathering")).toBe(true);
		expect(short.pieces.some((p) => p.name === "feathering")).toBe(false);
		expect(dog.rest.head[BONE_INDEX.eye_l * 3]!).toBeGreaterThan(
			other.rest.head[BONE_INDEX.eye_l * 3]!,
		);
		const h = dog.shoulderHeight;
		const reach = new Float32Array(9);
		let lowEar = Infinity;
		for (let v = 0; v < dog.at.length / 3; v++) {
			const part = dog.anat[5 * v + 3]!;
			if (part === 2) lowEar = Math.min(lowEar, dog.at[v * 3 + 1]!);
			const k = 3 * v + (part < 4 ? 1 : 2);
			reach[part] = Math.max(reach[part]!, (short.at[k]! - dog.at[k]!) / h);
		}
		expect(lowEar).toBeLessThan(
			dog.rest.head[BONE_INDEX.eye_l * 3 + 1]! - 0.07 * h,
		);
		expect(reach[1]).toBeGreaterThan(0.045);
		expect(reach[3]).toBeGreaterThan(0.14);
		for (const part of [4, 5, 6, 7]) expect(reach[part]).toBeGreaterThan(0.053);
		expect(reach[8]).toBe(0);
	},
);

test.skipIf(!hasBin)(
	"long coats keep the fringe above the floor and paws planted at rest",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["retriever", "golden", "cat"]) {
			for (const pose of ["sit", "lie"] as const) {
				const dog = makeAnimal(bank, {
					species,
					seed: 12,
					pose,
					coat: { kind: "long" },
				});
				const fringe = dog.pieces.find((p) => p.name === "feathering")!;
				expect(fringe.at.every(Number.isFinite)).toBe(true);
				for (let i = 1; i < fringe.at.length; i += 3)
					expect(fringe.at[i]!).toBeGreaterThanOrEqual(0);
				const paws = [Infinity, Infinity, Infinity, Infinity];
				for (let i = 0; i < dog.at.length / 3; i++) {
					const leg = dog.anat[5 * i + 3]! - 4;
					if (leg >= 0 && leg < 4 && dog.anat[i * 5 + 2]! > 0.84)
						paws[leg] = Math.min(paws[leg]!, dog.at[3 * i + 1]!);
				}
				expect(Math.max(...paws), species + " " + pose).toBeLessThan(
					0.005 * dog.shoulderHeight,
				);
			}
		}
	},
);

test.skipIf(!hasBin)(
	"ear length extends down from the hinge on both retrievers",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["golden", "retriever"]) {
			const tip = (length: number) => {
				const dog = makeAnimal(
					bank,
					{ species, seed: 12, dials: { ear_len: length } },
					{ includePieces: false },
				);
				let low = Infinity;
				for (let i = 0; i < dog.at.length / 3; i++)
					if (dog.anat[5 * i + 3] === 2)
						low = Math.min(low, dog.at[3 * i + 1]!);
				return [low, dog.rest.tail[BONE_INDEX.ear_l_3 * 3 + 1]!];
			};
			const short = tip(-0.6),
				normal = tip(0),
				long = tip(1.2);
			for (const i of [0, 1]) {
				expect(short[i]!).toBeGreaterThan(normal[i]!);
				expect(long[i]!).toBeLessThan(normal[i]!);
			}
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

test.skipIf(!hasBin)(
	"the cat keeps a shorter profile at both ends of the full dial range",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		const tip = (species: string, dials: Record<string, number>) => {
			const a = makeAnimal(bank, { species, dials, shoulderHeight: 1, sex: 0 });
			return (
				a.rest.tail[3 * BONE_INDEX.head + 2]! -
				a.rest.head[3 * BONE_INDEX.eye_l + 2]!
			);
		};
		const bounds = (end: "min" | "max") =>
			Object.fromEntries(
				Object.entries(ALL_DIAL_BOUNDS).map(([key, b]) => [key, b[end]]),
			);
		const min = tip("cat", bounds("min")),
			neutral = tip("cat", {}),
			max = tip("cat", bounds("max"));
		expect(min).toBeGreaterThan(0.8 * neutral);
		expect(min).toBeLessThan(neutral);
		expect(max).toBeGreaterThan(neutral);
		expect(max).toBeLessThan(1.25 * neutral);
		expect(tip("cat", { muzzle_len: 1.2 })).toBeLessThan(tip("shiba", {}));
	},
);

test.skipIf(!hasBin)(
	"sitting settles both the coat and the four feet onto the floor",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["shiba", "cat", "dachshund", "corgi"]) {
			const a = makeAnimal(bank, {
				species,
				pose: "sit",
				sex: species === "cat" ? -0.5 : 0.6,
			});
			for (const p of [0, 4, 5, 6, 7]) {
				let min = Infinity;
				for (let v = 0; v < a.at.length / 3; v++) {
					if (a.anat[5 * v + 3] !== p || (p === 0 && a.anat[5 * v]! >= 0.32))
						continue;
					min = Math.min(min, a.at[3 * v + 1]!);
				}
				expect(min / a.shoulderHeight, species + " part " + p).toBeLessThan(
					0.005,
				);
			}
		}
	},
);

test.skipIf(!hasBin)(
	"eyelid motion is local, reversible and independent of frame order",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["shiba", "cat"]) {
			const a = makeAnimal(bank, { species, seed: 3 });
			const uv = a.uv.slice(),
				at = a.at.slice();
			const eyes = eyelids(a);
			eyes.close(0, [1, -0.7]);
			expect(eyes.at).toEqual(at);
			expect(eyes.uv).not.toEqual(uv);
			for (let i = 0; i < a.at.length / 3; i++) {
				if (
					a.anat[5 * i + 3] !== 8 &&
					(eyes.uv[2 * i] !== uv[2 * i] || eyes.uv[2 * i + 1] !== uv[2 * i + 1])
				)
					throw Error("Gaze moved the coat");
			}
			eyes.close(1);
			const shut = eyes.at.slice();
			let widest = 0;
			for (let v = 0; v < a.at.length / 3; v++) {
				const offset = 3 * v;
				const shift = Math.abs(shut[offset + 1]! - at[offset + 1]!);
				if (a.anat[v * 5 + 3] === 8) widest = Math.max(widest, shift);
				else if (shift !== 0) throw Error("Blink changed the body");
			}
			expect(widest).toBeGreaterThan(0.02 * a.shoulderHeight);
			expect(eyes.uv).not.toEqual(uv);
			eyes.close(0.33);
			eyes.close(1);
			expect(eyes.at).toEqual(shut);
			eyes.close(0);
			expect(eyes.at).toEqual(at);
			expect(eyes.uv).toEqual(uv);
			expect(a.uv).toEqual(uv);
			expect(a.at).toEqual(at);
		}
	},
);

test.skipIf(!hasBin)(
	"sharp reversals stay localized at the front leg sockets",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		// Compare the geometric face normals across each welded edge once.
		// Both triangles must be on the upper portion of the forelimb.

		for (const species of ["shiba", "cat"])
			for (const pose of ["stand", "lie", "sit"] as const) {
				const a = makeAnimal(bank, {
					species,
					sex: species === "cat" ? -0.5 : 0.6,
					pose,
					shoulderHeight: 1,
				});
				const f = bank.families[a.family];
				const edges = new Map<number, Vector3>();
				let folds = 0;
				for (let i = 0; i < a.skin.length; i += 3) {
					const ids = a.skin.subarray(i, i + 3);
					if (
						!ids.every(
							(v) =>
								[4, 5].includes(a.anat[v * 5 + 3]!) &&
								a.anat[v * 5 + 2]! <= 0.53,
						)
					)
						continue;
					const p = new Vector3().fromArray(a.at, 3 * ids[0]!);
					const n = new Vector3()
						.fromArray(a.at, 3 * ids[1]!)
						.sub(p)
						.cross(new Vector3().fromArray(a.at, 3 * ids[2]!).sub(p));
					for (let k = 0; k < 3; k++) {
						const u = f.same[ids[k]!]!,
							v = f.same[ids[(k + 1) % 3]!]!;
						const key = Math.min(u, v) * f.corners + Math.max(u, v);
						const prior = edges.get(key);
						if (prior && n.dot(prior) < 0) folds++;
						edges.set(key, n);
					}
				}
				expect(folds, species + " " + pose).toBeLessThanOrEqual(
					{ stand: 5, lie: 15, sit: 19 }[pose],
				);
			}
	},
);

test.skipIf(!hasBin)(
	"a stopping walk plants the last steps in world space and stays planted through the next breath",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["golden", "shiba", "dachshund", "deer"]) {
			const {
				rest,
				family,
				shoulderHeight: h,
			} = makeAnimal(bank, { species, seed: 12, sex: 0.6 });
			const walk = buildMotion("walk", rest, family, h);
			const stride = walk.speed * walk.seconds;
			const stop = 4.63;
			if (species === "golden") expect(stride / h).toBeGreaterThan(1);
			const placed = new Map<string, Vector3>();
			let previous = -Infinity;
			for (let i = 0; i <= 512; i++) {
				const cycle = 2 + i / 128;
				const forward = walkDistance(cycle, stop) * stride;
				expect(forward).toBeGreaterThanOrEqual(previous);
				previous = forward;
				const st = walkPose(
					rest,
					h,
					stride,
					cycle,
					stop,
					Math.sin(cycle * 2.5),
				);
				const fk = rotateBoneChain(rest, st.rotations);
				for (const { toe, phase } of legs) {
					const p = new Vector3().fromArray(fk.positions, 3 * BONE_INDEX[toe]);
					p.z += forward;
					p.y += st.rootOffsetY;
					expect(p.y / h).toBeGreaterThan(-0.001);
					if ((cycle + phase) % 1 > walkDuty && cycle < stop) {
						placed.delete(toe);
						continue;
					}
					if (!placed.has(toe)) placed.set(toe, p);
					expect(Math.abs(p.y) / h).toBeLessThan(0.001);
					expect(p.distanceTo(placed.get(toe)!) / h).toBeLessThan(0.001);
				}
			}
		}
	},
);
test.skipIf(!hasBin)(
	"walk and idle match across the loop and the toe leaves the ground without a jerk in speed",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		const {
			rest,
			family,
			shoulderHeight: h,
		} = makeAnimal(bank, { species: "golden", seed: 12 });
		for (const kind of ["walk", "idle"] as const) {
			const m = buildMotion(kind, rest, family, h);
			const samples = (phase: number) => {
				const st = m.at(phase * m.seconds);
				return rotateBoneChain(rest, st.rotations).positions.map(
					(v, i) => v + (i % 3 === 1 ? st.rootOffsetY : 0),
				);
			};
			const a = samples(0),
				b = samples(1);
			for (let i = 0; i < a.length; i++)
				expect(Math.abs(a[i]! - b[i]!) / h).toBeLessThan(1e-5);
			if (kind === "idle") continue;
			const epsilon = 0.0005;
			for (const { phase, toe } of legs) {
				for (const x of [0, walkDuty]) {
					const left = samples(x - phase - epsilon),
						right = samples(x - phase + epsilon);
					const j = BONE_INDEX[toe] * 3 + 2;
					const speed =
						(right[j]! - left[j]!) / (2 * epsilon * m.seconds) + m.speed;
					expect(Math.abs(speed) / m.speed).toBeLessThan(0.01);
				}
			}
		}
	},
);

test.skipIf(!hasBin)(
	"dog moods loop, keep stance feet planted and work on short legs",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		for (const species of ["golden", "dachshund", "shiba"]) {
			const a = makeAnimal(bank, { species, seed: 12, sex: 0.6 });
			const { rest, shoulderHeight: h } = a;
			for (const name of moods) {
				const clip = buildMoodMotion(a, name);
				const sample = (cycle: number) => {
					const f = clip.at(cycle * clip.seconds);
					return rotateBoneChain(rest, f.rotations).positions.map(
						(v, i) => v + (i % 3 === 1 ? f.rootOffsetY : 0),
					);
				};
				const start = sample(0),
					end = sample(1);
				for (let i = 0; i < start.length; i++)
					expect(Math.abs(start[i]! - end[i]!) / h).toBeLessThan(1e-5);
				const planted = new Map<string, Vector3>();
				for (let i = 0; i <= 64; i++) {
					const cycle = i / 64;
					const pos = sample(cycle);
					for (const { toe, phase } of legs) {
						const p = new Vector3().fromArray(pos, 3 * BONE_INDEX[toe]);
						p.z += cycle * clip.speed * clip.seconds;
						expect(p.y / h).toBeGreaterThan(-0.001);
						if (name !== "play" && (cycle + phase) % 1 > walkDuty) {
							planted.delete(toe);
							continue;
						}
						if (!planted.has(toe)) planted.set(toe, p);
						expect(p.distanceTo(planted.get(toe)!) / h).toBeLessThan(0.001);
						expect(Math.abs(p.y) / h).toBeLessThan(0.001);
					}
				}
				expect(sample(0)).toEqual(start);
			}
		}
	},
);

test.skipIf(!hasBin)(
	"prance lifts the wrists, anger and sadness carry the tail differently, play bows",
	async () => {
		const bank = readAnimalBank(await Bun.file(BIN_PATH).bytes());
		const a = makeAnimal(bank, { species: "golden", seed: 12, sex: 0.6 });
		const { rest, shoulderHeight: h } = a;
		const walk = buildMotion("walk", rest, a.family, h);
		const height = (
			clip: Pick<typeof walk, "at" | "seconds">,
			bone: number,
			cycle: number,
		) => {
			const f = clip.at(clip.seconds * cycle);
			return (
				(rotateBoneChain(rest, f.rotations).positions[3 * bone + 1]! +
					f.rootOffsetY) /
				h
			);
		};
		const peak = (clip: Pick<typeof walk, "at" | "seconds">) =>
			Math.max(
				...Array.from({ length: 64 }, (_, i) =>
					height(clip, BONE_INDEX.front_toe_l, i / 64),
				),
			);
		const joy = buildMoodMotion(a, "joy"),
			half = buildMoodMotion(a, "joy", 0.5);
		expect(peak(buildMoodMotion(a, "joy", 0))).toBeCloseTo(peak(walk), 6);
		expect(peak(half)).toBeGreaterThan(peak(walk));
		expect(peak(half)).toBeLessThan(peak(joy));
		expect(peak(joy)).toBeGreaterThan(2 * peak(walk));
		const angry = buildMoodMotion(a, "anger"),
			sad = buildMoodMotion(a, "sadness");
		expect(sad.speed).toBeLessThan(angry.speed);
		expect(
			height(angry, BONE_INDEX.tail5, 0.5) - height(sad, BONE_INDEX.tail5, 0.5),
		).toBeGreaterThan(0.4);
		const bow = buildMoodMotion(a, "play");
		expect(bow.speed).toBe(0);
		expect(
			height(bow, BONE_INDEX.upper_arm_l, 0) -
				height(bow, BONE_INDEX.upper_arm_l, 0.5),
		).toBeGreaterThan(0.15);
		expect(height(bow, BONE_INDEX.pelvis, 0.5)).toBeGreaterThan(0.75);
		const face = eyelids(a);
		const mouth = a.pieces.find((p) => p.name === "muzzle")!.at;
		face.close(0, undefined, angry.at(0).expression);
		const squint = face.at.slice();
		const frown = face.detail(mouth);
		face.close(0, undefined, joy.at(0).expression);
		expect(face.at).not.toEqual(squint);
		expect(face.detail(mouth)).not.toEqual(frown);
		face.close(0);
		expect(face.at).toEqual(a.at.slice());
		expect(face.detail(mouth)).toBe(mouth);
	},
);
