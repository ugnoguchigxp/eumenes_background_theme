/**
 * The skin and the bones of the goat that draws the wagon. An animal of ../../animals has the muzzle of a dog, slender
 * and level: this one has a deep blunt one, a larger head, and carries it on a neck held high.
 */
import type { MadeAnimal } from "../../animals/animal";
import type { FamilyModel } from "../../animals/model";
import { facing } from "../../animals/piece";
import {
	applyAffineLBS,
	BONE_COUNT,
	BONE_INDEX,
	rotateBoneChain,
} from "../../animals/rig";
import type { P3 } from "./shape";

const smooth = (from: number, to: number, it: number) => {
	const t = Math.min(1, Math.max(0, (it - from) / (to - from)));
	return t * t * (3 - 2 * t);
};
/** Metres on from its middle: where its muzzle begins, and where it ends as it was. */
const MUZZLE = [1.15, 1.345] as const;
/** How many times as large its head is. */
const HEAD = 1.13;
/** Metres that its neck is longer, up and on. */
const NECK = [0.02, 0.06] as const;
const isHead = (part: number) => part === 1 || part === 2 || part === 8;
/** How it holds its neck and its head, in radians. */
const HOLDS = { neck1: -0.4, neck2: -0.36, head: 1.06 };

/** Where the middle of its muzzle is, so far on. */
const middleAt = (z: number) => 0.968 - 0.016 * smooth(1.18, 1.27, z);
/** The top of the muzzle as it was, every 2 cm from 1.16 m on. */
const TOP = [
	1.07, 1.057, 1.029, 1.011, 0.997, 0.993, 0.987, 0.985, 0.981, 0.977,
];
/** How many times as deep it is above its middle there: from its brow to its nose it is all but straight. */
function bridge(z: number) {
	const i = Math.min(TOP.length - 1.001, Math.max(0, (z - 1.16) / 0.02));
	const k = Math.floor(i);
	const was = TOP[k]! + (TOP[k + 1]! - TOP[k]!) * (i - k);
	const along = i / (TOP.length - 1);
	const is = 1.073 - 0.062 * along + 0.007 * Math.sin(Math.PI * along);
	return (is - middleAt(z)) / (was - middleAt(z));
}
function muzzled([x, y, z]: P3): P3 {
	const t = smooth(...MUZZLE, z);
	const middle = middleAt(z);
	const above = y > middle;
	const deep = above
		? smooth(1.12, 1.16, z) * (bridge(z) - 1) + 1
		: 1 + 0.7 * smooth(1.17, 1.3, z) + 0.35 * t ** 4;
	return [
		x * (1 - 0.1 * smooth(1.18, 1.27, z) + 0.22 * t ** 3),
		middle + (y - middle) * deep,
		z > MUZZLE[0] ? MUZZLE[0] + (z - MUZZLE[0]) * 0.9 : z,
	];
}

/** Its pictures, with its pupils level as it stands: a goat keeps them so. */
function leveled({ uv, at, eye }: MadeAnimal) {
	const out = new Float32Array(uv);
	const by = HOLDS.neck1 + HOLDS.neck2 + HOLDS.head;
	for (const side of [1, -1]) {
		const own = [...new Set(eye)].filter((v) => at[v * 3]! * side > 0);
		const middle = [0, 1].map(
			(j) => own.reduce((sum, v) => sum + uv[v * 2 + j]!, 0) / own.length,
		) as [number, number];
		const [c, s] = [Math.cos(by), Math.sin(by)];
		for (const v of own) {
			const [x, y] = [uv[v * 2]! - middle[0], uv[v * 2 + 1]! - middle[1]];
			out[v * 2] = middle[0] + x * c - y * s;
			out[v * 2 + 1] = middle[1] + x * s + y * c;
		}
	}
	return out;
}
/** How dark each place of its coat is besides its picture: a line along its back, its shanks, and its face from its eyes to its nose. */
function markings({ at, normal, anat }: MadeAnimal) {
	return Float32Array.from({ length: at.length / 3 }, (_, v) => {
		const [x, y, z] = [Math.abs(at[v * 3]!), at[v * 3 + 1]!, at[v * 3 + 2]!];
		const under = Math.max(0, -normal[v * 3 + 1]! - 0.1);
		const head = isHead(anat[v * 5 + 3]!);
		const back = head
			? 0
			: smooth(0.075, 0.02, x) * smooth(0.55, 0.85, normal[v * 3 + 1]!);
		const shank = head ? 0 : smooth(0.4, 0.22, y);
		const face = head
			? smooth(0.03, 0.055, x) * smooth(1.13, 1.2, z) * smooth(0.95, 0.97, y)
			: 0;
		return (
			(1 - 0.3 * under) *
			(1 - 0.42 * back) *
			(1 - 0.5 * shank) *
			(1 - 0.4 * face)
		);
	});
}

export function shaped(animal: MadeAnimal, family: FamilyModel) {
	const { rest, anat, of, hold } = animal;
	const at = new Float32Array(animal.at);
	const many = at.length / 3;
	const joint = BONE_INDEX.head * 3;
	const [jointY, jointZ] = [rest.head[joint + 1]!, rest.head[joint + 2]!];
	/** Of its head, by how much of it goes with that. */
	const larger = ([x, y, z]: P3, much: number): P3 => {
		const by = 1 + (HEAD - 1) * much;
		return [
			x * by,
			jointY + (y - jointY) * by + NECK[0] * much,
			jointZ + (z - jointZ) * by + NECK[1] * much,
		];
	};
	const headed = (v: number) => {
		let much = 0;
		for (let k = 0; k < 4; k++) {
			const bone = of[v * 4 + k]!;
			if (bone >= BONE_INDEX.head && bone <= BONE_INDEX.ear_r_3)
				much += hold[v * 4 + k]! / 255;
		}
		return much;
	};
	for (let v = 0; v < many; v++) {
		const place = [at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!] as const;
		const much = headed(v);
		if (much <= 0) continue;
		const own = isHead(anat[v * 5 + 3]!) ? muzzled(place) : place;
		at.set(larger(own, much), v * 3);
	}
	for (let j = BONE_INDEX.head; j <= BONE_INDEX.ear_r_3; j++)
		for (const all of [rest.head, rest.tail])
			all.set(
				larger([all[j * 3]!, all[j * 3 + 1]!, all[j * 3 + 2]!], 1),
				j * 3,
			);

	const { matrices } = rotateBoneChain(
		rest,
		Object.fromEntries(
			Object.entries(HOLDS).map(([name, x]) => [
				BONE_INDEX[name as keyof typeof HOLDS],
				[x, 0, 0] as [number, number, number],
			]),
		),
	);
	const bent = (places: Float32Array, of: Uint8Array, hold: Uint8Array) =>
		applyAffineLBS(places, of, hold, matrices, places);
	const heads = new Float32Array(rest.head);
	const by = Uint8Array.from({ length: BONE_COUNT * 4 }, (_, i) =>
		i % 4 ? 0 : i / 4,
	);
	const whole = by.map((_, i) => (i % 4 ? 0 : 255));
	/** Where something is on its head as it holds it, that is said as if it held it level. */
	const placed = (place: P3, bone: number = BONE_INDEX.head): P3 => {
		const one = new Float32Array(larger(place, 1));
		bent(one, new Uint8Array([bone, 0, 0, 0]), new Uint8Array([255, 0, 0, 0]));
		return [one[0]!, one[1]!, one[2]!];
	};
	bent(at, of, hold);
	bent(heads, by, whole);
	const index = new Uint32Array(animal.skin.length + animal.eye.length);
	index.set(animal.skin);
	index.set(animal.eye, animal.skin.length);
	return {
		at,
		of,
		hold,
		uv: leveled(animal),
		skin: animal.skin,
		eye: animal.eye,
		normal: facing(at, index, family.same),
		shade: markings(animal),
		/** Where each bone begins. */
		heads,
		placed,
		bent,
		middleAt,
	};
}
export type Body = ReturnType<typeof shaped>;
