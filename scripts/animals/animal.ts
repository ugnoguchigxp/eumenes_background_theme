/**
 * Pure TypeScript quadruped shape generator (zero DOM / three.js / Blender dependency).
 * Generates an animal's rest vertices, normals, bones, anatomical metadata, and attached Pieces
 * using affine bone rest transforms + quantized residual blendshapes + head constraint solver
 * + uniform shoulder scaling.
 */
import { type AskedAnimal, settled, type SettledAnimal } from "./asked";
import { muzzleDetails } from "./face";
import { buildFurPieces, featherLegs, shapeCoat } from "./fur";
import { agreeHeadDials, fitHead, fitPendantEars } from "./head-rules";
import { buildHornsPiece } from "./horns";
import type { AnimalBank, FamilyModel, FamilyName } from "./model";
import { facing, type Piece } from "./piece";
import { poseRotationsFor } from "./pose";
import {
	applyAffineLBS,
	BONE_COUNT,
	BONE_INDEX,
	type BoneRest,
	buildAffineMatrices,
	rotateBoneChain,
} from "./rig";
import { settleSkin, softenJoints } from "./skin";
import { restPose, seatHeight } from "./support";
import { speciesOf } from "./species";

export interface MadeAnimal {
	family: FamilyName;
	species: string;
	settled: SettledAnimal;
	shoulderHeight: number;
	baseColour: string;
	subColour: string;
	/** Rest pose vertices (scaled to metres, standing on y = 0). */
	at: Float32Array;
	/** Rest pose vertex normals. */
	normal: Float32Array;
	uv: Float32Array;
	anat: Float32Array;
	skin: Uint32Array;
	eye: Uint32Array;
	of: Uint8Array;
	hold: Uint8Array;
	/** Posed joints (after optional static pose). */
	joints: Float32Array;
	/** Unposed rest bones (for skinning inverse-bind matrices and motion IK). */
	rest: BoneRest;
	/** Optional attached Pieces (horns, mane, ruff, wool, beard, tail fluff, whiskers) in rest space. */
	pieces: Piece[];
	/** Head constraint violations (should always be empty). */
	violations: string[];
	/** Pure geometry core time in ms. */
	ms: number;
}

export function findFamilyForSpecies(
	bank: AnimalBank,
	species: string,
): { family: FamilyModel; index: number } {
	for (const fam of [bank.families.carnivore, bank.families.ungulate]) {
		const idx = fam.species.findIndex((s) => s.name === species);
		if (idx >= 0) return { family: fam, index: idx };
	}
	throw new Error(`Unknown species: ${species}`);
}

export function inspectGeometry(animal: MadeAnimal): {
	nanCount: number;
	degenerateTris: number;
	minY: number;
	maxY: number;
	lengthZ: number;
	leftEarMeanX: number;
	rightEarMeanX: number;
} {
	let nanCount = 0;
	let minY = Infinity;
	let maxY = -Infinity;
	let minZ = Infinity;
	let maxZ = -Infinity;
	const n = animal.at.length / 3;
	let lEarX = 0;
	let lEarN = 0;
	let rEarX = 0;
	let rEarN = 0;
	for (let v = 0; v < n; v++) {
		const x = animal.at[v * 3]!;
		const y = animal.at[v * 3 + 1]!;
		const z = animal.at[v * 3 + 2]!;
		if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
			nanCount++;
			continue;
		}
		if (y < minY) minY = y;
		if (y > maxY) maxY = y;
		if (z < minZ) minZ = z;
		if (z > maxZ) maxZ = z;
		if (Math.round(animal.anat[v * 5 + 3]!) === 2) {
			const side = animal.anat[v * 5 + 4]!;
			if (side > 0) {
				lEarX += x;
				lEarN++;
			} else if (side < 0) {
				rEarX += x;
				rEarN++;
			}
		}
	}
	let degenerateTris = 0;
	for (let i = 0; i < animal.skin.length; i += 3) {
		const a = animal.skin[i]! * 3;
		const b = animal.skin[i + 1]! * 3;
		const c = animal.skin[i + 2]! * 3;
		const ex = animal.at[b]! - animal.at[a]!;
		const ey = animal.at[b + 1]! - animal.at[a + 1]!;
		const ez = animal.at[b + 2]! - animal.at[a + 2]!;
		const fx = animal.at[c]! - animal.at[a]!;
		const fy = animal.at[c + 1]! - animal.at[a + 1]!;
		const fz = animal.at[c + 2]! - animal.at[a + 2]!;
		const cx = ey * fz - ez * fy;
		const cy = ez * fx - ex * fz;
		const cz = ex * fy - ey * fx;
		if (cx * cx + cy * cy + cz * cz < 1e-16) degenerateTris++;
	}
	return {
		nanCount,
		degenerateTris,
		minY,
		maxY,
		lengthZ: maxZ - minZ,
		leftEarMeanX: lEarN ? lEarX / lEarN : 0,
		rightEarMeanX: rEarN ? rEarX / rEarN : 0,
	};
}

/** Builds a full quadruped (skin + eyes + horns + fur pieces) from `AskedAnimal | SettledAnimal`. */
export function makeAnimal(
	bank: AnimalBank,
	input: AskedAnimal | SettledAnimal,
	options: { includePieces?: boolean; applyPose?: boolean } = {},
): MadeAnimal {
	const t0 = performance.now();
	const s: SettledAnimal =
		"family" in input && "coat" in input && "look" in input
			? input
			: settled(input as AskedAnimal);

	const { family, index } = findFamilyForSpecies(bank, s.species);
	const spA = family.species[index]!;
	let spB = spA;
	let mixT = 0;
	if (s.mixWith && s.mixAmount > 0) {
		const idxB = family.species.findIndex((x) => x.name === s.mixWith);
		if (idxB < 0) {
			throw new Error(
				`Cannot mix across families: ${s.species} + ${s.mixWith}`,
			);
		}
		spB = family.species[idxB]!;
		mixT = Math.max(0, Math.min(1, s.mixAmount));
	}

	// Solve linear head constraints before building bones/deltas
	const presetA = speciesOf(s.species);
	const presetB = s.mixWith ? speciesOf(s.mixWith) : presetA;
	const baseline = mixT < 0.5 ? presetA : presetB;
	const changedEar = s.ears.kind !== baseline.ears.kind;
	const earForm = {
		pointed: [0.1, 0, 0, 0],
		rounded: [-0.25, 0.95, 0.12, 0.12],
		lopLong: [0.91, 0.85, 1, 0.91],
		lopShort: [-0.18, 0.8, 0.91, 0.7],
		folded: [-0.24, 0.36, 0.62, 0.32],
		rose: [-0.39, 0.47, 0.38, 0.53],
	} as const;
	const [length, round, fold, flare] = earForm[s.ears.kind];
	const agreed = agreeHeadDials(
		changedEar ? { ear_len: length, ear_round: round, ...s.dials } : s.dials,
	);

	const rest: BoneRest = {
		head: new Float32Array(BONE_COUNT * 3),
		tail: new Float32Array(BONE_COUNT * 3),
		up: new Float32Array(BONE_COUNT * 3),
	};
	const girth = new Float32Array(BONE_COUNT);

	for (let i = 0; i < BONE_COUNT * 3; i++) {
		rest.head[i] = spA.boneHead[i]! * (1 - mixT) + spB.boneHead[i]! * mixT;
		rest.tail[i] = spA.boneTail[i]! * (1 - mixT) + spB.boneTail[i]! * mixT;
		rest.up[i] = spA.boneUp[i]! * (1 - mixT) + spB.boneUp[i]! * mixT;
	}
	for (let i = 0; i < BONE_COUNT; i++) {
		girth[i] = spA.girth[i]! * (1 - mixT) + spB.girth[i]! * mixT;
	}

	const dials = fitHead(agreed.dials, rest);
	const pendant =
		!changedEar &&
		baseline.family === "carnivore" &&
		baseline.ears.kind === "lopShort";
	const dialWeights: Array<{ idx: number; w: number }> = [];
	for (const [name, w] of Object.entries(dials)) {
		if (Math.abs(w) < 1e-6 || (pendant && name.startsWith("ear_"))) continue;
		const di = family.dials.findIndex((d) => d.name === name);
		if (di < 0) continue;
		dialWeights.push({ idx: di, w });
		const d = family.dials[di]!;
		for (let i = 0; i < BONE_COUNT * 3; i++) {
			rest.head[i]! += d.boneHead[i]! * w;
			rest.tail[i]! += d.boneTail[i]! * w;
			rest.up[i]! += d.boneUp[i]! * w;
		}
		for (let i = 0; i < BONE_COUNT; i++) {
			girth[i]! = Math.max(0.45, Math.min(2.2, girth[i]! + d.girth[i]! * w));
		}
	}

	// 1. Affine bone rest transform
	const mats = buildAffineMatrices(family.bones.rest, rest, girth);
	const at = applyAffineLBS(
		family.at,
		family.bones.of,
		family.bones.hold,
		mats,
	);

	// 2. Add quantized residual shapes
	const n3 = family.corners * 3;
	for (let i = 0; i < n3; i++) {
		at[i]! +=
			spA.delta[i]! * spA.step * (1 - mixT) + spB.delta[i]! * spB.step * mixT;
	}
	for (const { idx, w } of dialWeights) {
		const d = family.dials[idx]!;
		const sc = d.step * w;
		for (let i = 0; i < n3; i++) {
			at[i]! += d.delta[i]! * sc;
		}
	}

	if (pendant) fitPendantEars(family, rest, at, dials);

	// 3. Scale uniformly to real-world shoulderHeight and ground to y = 0
	const shoulderHeight = s.shoulderHeight;
	let minY = Infinity;
	for (let v = 0; v < family.corners; v++) {
		const y = at[v * 3 + 1]!;
		if (y < minY) minY = y;
	}
	for (let v = 0; v < family.corners; v++) {
		at[v * 3]! *= shoulderHeight;
		at[v * 3 + 1] = (at[v * 3 + 1]! - minY) * shoulderHeight;
		at[v * 3 + 2]! *= shoulderHeight;
	}
	for (let j = 0; j < BONE_COUNT; j++) {
		rest.head[j * 3]! *= shoulderHeight;
		rest.head[j * 3 + 1] = (rest.head[j * 3 + 1]! - minY) * shoulderHeight;
		rest.head[j * 3 + 2]! *= shoulderHeight;
		rest.tail[j * 3]! *= shoulderHeight;
		rest.tail[j * 3 + 1] = (rest.tail[j * 3 + 1]! - minY) * shoulderHeight;
		rest.tail[j * 3 + 2]! *= shoulderHeight;
	}

	const allTris = new Uint32Array(
		family.parts.skin.length + family.parts.eye.length,
	);
	allTris.set(family.parts.skin, 0);
	allTris.set(family.parts.eye, family.parts.skin.length);

	// 3b. Apply ear/tail rest overrides to the blended skeleton.
	const baseDroop = presetA.ears.droop * (1 - mixT) + presetB.ears.droop * mixT;
	const baseTilt = presetA.ears.tilt * (1 - mixT) + presetB.ears.tilt * mixT;
	const baseCurl = presetA.tail.curl * (1 - mixT) + presetB.tail.curl * mixT;
	const dDroop =
		s.ears.droop -
		baseDroop +
		(changedEar ? fold - earForm[baseline.ears.kind][2] : 0);
	const dTilt =
		s.ears.tilt -
		baseTilt +
		(changedEar ? flare - earForm[baseline.ears.kind][3] : 0);
	const dCurl = s.tail.curl - baseCurl;
	if (
		Math.abs(dDroop) > 0.02 ||
		Math.abs(dTilt) > 0.02 ||
		Math.abs(dCurl) > 0.02
	) {
		const deltaRots: Record<number, [number, number, number]> = {};
		if (Math.abs(dDroop) > 0.02) {
			for (const [j, side] of [
				[BONE_INDEX.ear_l_2, -1],
				[BONE_INDEX.ear_r_2, 1],
			] as const) {
				const forward = s.ears.kind === "folded" ? 1.28 : 0.32;
				deltaRots[j] = [forward * dDroop, 0, side * 1.06 * dDroop];
				deltaRots[j + 1] = [0.43 * dDroop, 0, side * 0.52 * dDroop];
			}
		}
		if (Math.abs(dTilt) > 0.02) {
			const eRoll = Math.max(-0.85, Math.min(0.85, 0.78 * dTilt));
			deltaRots[BONE_INDEX.ear_l_1] = [0, 0, -eRoll];
			deltaRots[BONE_INDEX.ear_r_1] = [0, 0, eRoll];
		}
		if (Math.abs(dCurl) > 0.02) {
			// Tail extends along -Z: +rx pitches tail upward/curling forward over the back
			const tPitch = Math.max(-0.8, Math.min(0.95, 0.35 * dCurl));
			deltaRots[BONE_INDEX.tail2] = [tPitch, 0, 0];
			deltaRots[BONE_INDEX.tail3] = [tPitch, 0, 0];
			deltaRots[BONE_INDEX.tail4] = [tPitch, 0, 0];
			deltaRots[BONE_INDEX.tail5] = [tPitch, 0, 0];
		}
		const fkDelta = rotateBoneChain(rest, deltaRots);
		applyAffineLBS(
			at,
			family.bones.of,
			family.bones.hold,
			fkDelta.matrices,
			at,
		);
		for (let j = 0; j < BONE_COUNT; j++) {
			const o = j * 12;
			const hx = rest.head[j * 3]!;
			const hy = rest.head[j * 3 + 1]!;
			const hz = rest.head[j * 3 + 2]!;
			const tx = rest.tail[j * 3]!;
			const ty = rest.tail[j * 3 + 1]!;
			const tz = rest.tail[j * 3 + 2]!;
			rest.head[j * 3] =
				fkDelta.matrices[o]! * hx +
				fkDelta.matrices[o + 1]! * hy +
				fkDelta.matrices[o + 2]! * hz +
				fkDelta.matrices[o + 3]!;
			rest.head[j * 3 + 1] =
				fkDelta.matrices[o + 4]! * hx +
				fkDelta.matrices[o + 5]! * hy +
				fkDelta.matrices[o + 6]! * hz +
				fkDelta.matrices[o + 7]!;
			rest.head[j * 3 + 2] =
				fkDelta.matrices[o + 8]! * hx +
				fkDelta.matrices[o + 9]! * hy +
				fkDelta.matrices[o + 10]! * hz +
				fkDelta.matrices[o + 11]!;
			rest.tail[j * 3] =
				fkDelta.matrices[o]! * tx +
				fkDelta.matrices[o + 1]! * ty +
				fkDelta.matrices[o + 2]! * tz +
				fkDelta.matrices[o + 3]!;
			rest.tail[j * 3 + 1] =
				fkDelta.matrices[o + 4]! * tx +
				fkDelta.matrices[o + 5]! * ty +
				fkDelta.matrices[o + 6]! * tz +
				fkDelta.matrices[o + 7]!;
			rest.tail[j * 3 + 2] =
				fkDelta.matrices[o + 8]! * tx +
				fkDelta.matrices[o + 9]! * ty +
				fkDelta.matrices[o + 10]! * tz +
				fkDelta.matrices[o + 11]!;
		}
	}

	const normal = facing(at, allTris, family.same);

	const out: MadeAnimal = {
		family: family.family,
		species: s.mixWith ? `${s.species}+${s.mixWith}` : s.species,
		settled: s,
		shoulderHeight,
		baseColour: s.coat.baseColour,
		subColour: s.coat.subColour,
		at,
		normal,
		uv: family.uv,
		anat: family.anat,
		skin: family.parts.skin,
		eye: family.parts.eye,
		of: family.bones.of,
		hold: family.bones.hold,
		joints: rest.head.slice(),
		rest,
		pieces: [],
		violations: agreed.violations,
		ms: 0,
	};

	shapeCoat(out, family.same);
	softenJoints(family, at, 1);
	featherLegs(out, family.same);
	out.normal = facing(at, allTris, family.same);
	rest.bellyClearance = Infinity;
	for (let v = 0; v < family.corners; v++) {
		if (family.anat[5 * v + 3] === 0 && family.anat[5 * v + 1]! > 2.68)
			rest.bellyClearance = Math.min(rest.bellyClearance, at[3 * v + 1]!);
	}

	if (s.coat.kind === "long")
		rest.tailClearance = shoulderHeight * (0.175 + 0.117 * s.tail.bushiness);
	seatHeight(out);

	// 4. Attach optional horns & fur Pieces in REST space (before pose)
	if (options.includePieces !== false) {
		const horns = buildHornsPiece(s, rest.head, rest.tail, shoulderHeight);
		if (horns) out.pieces.push(horns);
		out.pieces.push(...buildFurPieces(s, out), ...muzzleDetails(out));
	}

	// 5. Optional baked static pose (for static sheet rendering; GLB keeps rest pose + animations)
	if (options.applyPose !== false && s.pose !== "stand") {
		const resting =
			s.pose === "sit" || s.pose === "lie"
				? restPose(rest, family.family, shoulderHeight, s.pose)
				: undefined;
		const rots =
			resting?.rotations ??
			poseRotationsFor(
				s.pose,
				family.family,
				rest,
				shoulderHeight,
				s.ears.droop,
			);
		const fk = rotateBoneChain(rest, rots);
		applyAffineLBS(out.at, out.of, out.hold, fk.matrices, out.at);
		for (const p of out.pieces) {
			applyAffineLBS(p.at, p.of, p.hold, fk.matrices, p.at);
			p.normal = facing(p.at, p.index);
		}
		if (resting) settleSkin(family, out, out.at, resting.rootOffsetY);
		out.joints = fk.positions;
		let poseMinY = Infinity;
		for (let v = 0; v < family.corners; v++) {
			const y = out.at[v * 3 + 1]!;
			if (y < poseMinY) poseMinY = y;
		}
		for (let v = 0; v < family.corners; v++) out.at[v * 3 + 1]! -= poseMinY;
		for (const p of out.pieces) {
			for (let v = 0; v < p.at.length / 3; v++) p.at[v * 3 + 1]! -= poseMinY;
		}
		for (let j = 0; j < BONE_COUNT; j++) out.joints[j * 3 + 1]! -= poseMinY;
		out.normal = facing(out.at, allTris, family.same);
	}

	out.ms = performance.now() - t0;
	return out;
}
