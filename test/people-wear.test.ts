import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { type Asked, settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { hairdresser, hairKinds, plainHair } from "../scripts/people/hair";
import { buried, headReader } from "../scripts/people/hair-head";
import { walk } from "../scripts/people/motion";
import { alike, type Piece } from "../scripts/people/piece";
import { hanging } from "../scripts/people/pose";
import { bent, moved } from "../scripts/people/rig";
import { rounded } from "../scripts/people/rounded";
import { tailor } from "../scripts/people/wear";
import type { V3 } from "../scripts/people/wear-body";
import { reached } from "./people-cover.fixture";
import { make, model } from "./people.fixture";

const { rig, dress } = dresser(model);
const wear = tailor(model, rig);
const plain = { top: "longTee", over: "none", bottom: "straight" };
const bodies: Asked[] = [
	{ sex: 0, body: {} },
	{ sex: -1, body: { weight: 3.2 } },
	{ sex: 1, body: { weight: -3.5, height: 3 } },
	{ sex: 1, body: { muscle: 2.2 } },
];
test.each([
	["longSkirt", "bottom"],
	["borderSkirt", "bottom"],
	["gatheredDress", "top"],
	["looseDress", "top"],
	["kimono", "top"],
	["apronKimono", "top"],
	["hakama", "bottom"],
] as const)("knees that walk stay within %s", (name, slot) => {
	for (const who of bodies) {
		const bottom = slot === "top" ? { bottom: "none" } : {};
		const { made, person, fit, pieces } = dress(
			settled({
				seed: 5,
				age: 30,
				...who,
				wear: { ...plain, ...bottom, [slot]: name },
			}),
		);
		const cloth = pieces.find((p) => p.name === name)!;
		const { at, seconds } = walk(
			{ rig, joints: made.joints, sight: made.sight, age: person.age },
			fit,
		);
		let least = 1;
		for (let i = 0; i < 8; i++) {
			const bones = moved(rig, made.joints, at((i / 8) * seconds));
			const now = bent(cloth.at, cloth, bones);
			for (const joint of ["left_knee", "right_knee"]) {
				const j = rig.names.indexOf(joint);
				const p = bent(
					made.joints.slice(j * 3, j * 3 + 3),
					{
						of: Uint8Array.of(j, 0, 0, 0),
						hold: Uint8Array.of(255, 0, 0, 0),
					},
					bones,
				);
				for (const way of [
					[0, 0, 1],
					[Math.sign(p[0]!), 0, 0],
					[0, 0, -1],
				] as V3[])
					least = Math.min(
						least,
						reached(now, cloth.index, [p[0]!, p[1]!, p[2]!], way),
					);
			}
		}
		// The knee itself is thinner than this. What is wrapped round the legs lies closer than a skirt, whose sides go along with them.
		const room = name.endsWith("imono") ? 0.08 : 0.09;
		expect([name, who, least > room, least]).toEqual([name, who, true, least]);
	}
});

test("hair lies on the head and on what is worn, not in them", () => {
	const dressHair = hairdresser(model, rig);
	const read = headReader(model, rig);
	for (const [seed, who, most] of [
		[63, { sex: -1 }, 0.06],
		// Braids sink a little into a collar on a very thick neck.
		[5, { sex: 1, body: { weight: 3, muscle: 2 } }, 0.13],
	] as const) {
		const person = settled({
			seed,
			age: 30,
			...who,
			wear: { ...plain, top: "shirt", over: "coat" },
		});
		const { made, pieces } = dress(person);
		const worn = pieces.filter((p) => !/^(hair|hat|beard)/.test(p.name));
		const skull = read(made, worn);
		for (const { name } of hairKinds)
			for (const piece of dressHair(
				made,
				{ ...person, hair: { ...plainHair, kind: name } },
				worn,
			)) {
				const part = buried(skull, piece) / new Set(piece.index).size;
				expect([name, part < most, part]).toEqual([name, true, part]);
			}
	}
});

test("the same is asked and the same is made, whoever was dressed before", () => {
	const who = { seed: 105, sex: -1, age: 30 };
	const wide = { top: "sweater", bottom: "straight", fit: 1 };
	const high = { top: "turtleneck", bottom: "longSkirt", over: "blazer" };
	for (const [before, after] of [
		[{ wear: { ...wide, fit: -1 } }, { wear: wide }],
		[{ look: { beard: "none" } }, { look: { beard: "longFull" } }],
		[{ wear: high }, { wear: high, face: { chinLong: 1.5, jawWide: 1.5 } }],
		[{ wear: { ...high, over: "none" } }, { wear: high }],
	] as Asked[][]) {
		dress(settled({ ...who, ...before }));
		const [own, fresh] = [dress, dresser(model).dress].map((make) => {
			const { made, pieces, bare, skin } = make(settled({ ...who, ...after }));
			// Only what draws a picture cannot be compared; its name says all of it.
			const plain = pieces.map(({ art, ...rest }) => ({
				...rest,
				key: art.key,
			}));
			return { at: made.at, plain, bare, skin };
		});
		expect(own).toEqual(fresh!);
	}
});

test("every corner of what is worn faces some way and lies on its picture", () => {
	for (const seed of [105, 1213, 15851, 403882, 443477])
		for (const { name, normal, uv } of dress(settled({ seed })).pieces) {
			let [short, off] = [0, 0];
			for (let i = 0; i < normal.length; i += 3) {
				const long = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!);
				if (Math.abs(long - 1) > 0.001) short++;
			}
			for (const n of uv) if (n < -1e-6 || n > 1 + 1e-6) off++;
			expect([seed, name, short, off]).toEqual([seed, name, 0, 0]);
		}
});

test("cloth that is rounded gets no hole, and is held as firmly as before", () => {
	for (const seed of [12, 33]) {
		const person = settled({ seed });
		const cloth = wear(make(person), person).pieces[0]!;
		const more = rounded(cloth);
		expect(more.index.length).toBeGreaterThan(cloth.index.length);
		/** How many edges have no other side, however the seams of the picture run. */
		const open = ({ at, index }: Piece) => {
			const same = alike(at);
			const sides = new Map<string, number>();
			for (let i = 0; i < index.length; i++) {
				const next = i % 3 === 2 ? i - 2 : i + 1;
				const [a, b] = [same[index[i]!]!, same[index[next]!]!];
				const key = `${Math.min(a, b)} ${Math.max(a, b)}`;
				sides.set(key, (sides.get(key) ?? 0) + 1);
			}
			let long = 0;
			for (const [key, many] of sides) {
				if (many !== 1) continue;
				const [a, b] = key.split(" ").map((v) => Number(v) * 3);
				long += Math.hypot(...[0, 1, 2].map((k) => at[a! + k]! - at[b! + k]!));
			}
			return long;
		};
		// The rims themselves become a little longer, as they are rounder.
		expect(open(more)).toBeLessThan(open(cloth) * 1.03 + 0.001);
		for (let v = 0; v < more.hold.length; v += 4) {
			let all = 0;
			for (let k = 0; k < 4; k++) all += more.hold[v + k]!;
			if (all !== 255) expect([seed, v, all]).toEqual([seed, v, 255]);
		}
	}
});

test("sleeves are pushed up to below the elbow, whoever wore them down before", () => {
	const long = (pushed: number) => {
		const person = settled({
			seed: 5,
			age: 30,
			sex: 0.8,
			wear: { ...plain, top: "sweater", pushed },
		});
		const { at } = wear(make(person), person).pieces.find(
			({ name }) => name === "sweater",
		)!;
		return at.reduce((far, x, k) => (k % 3 ? far : Math.max(far, x)), 0);
	};
	const down = long(0);
	expect(down - long(0.8)).toBeGreaterThan(0.095);
	expect(long(0)).toBeCloseTo(down, 6);
});

test("the two sides of a seam stay together when the arms come down", () => {
	for (const who of [...bodies, { sex: 1, body: { muscle: 1.6, weight: 1 } }])
		for (const top of ["tee", "sweater", "shirtRolled", "kimono", "noragi"]) {
			const person = settled({
				seed: 5,
				age: 30,
				...who,
				wear: { ...plain, top },
			});
			const made = make(person);
			const cloth = wear(made, person).pieces.find((it) => it.name === top)!;
			const bones = moved(rig, made.joints, hanging(rig, made.joints));
			const at = bent(cloth.at, cloth, bones);
			let apart = 0;
			for (const [v, to] of alike(cloth.at).entries())
				apart = Math.max(
					apart,
					Math.hypot(...[0, 1, 2].map((k) => at[v * 3 + k]! - at[to * 3 + k]!)),
				);
			expect([top, who.body, apart < 0.0005]).toEqual([top, who.body, true]);
		}
});

test("a sleeve falls from the shoulder in one line, without a lump over a hollow", () => {
	for (const who of bodies.slice(1))
		for (const outfit of [
			{ top: "longTee", over: "none" },
			{ top: "sweater", over: "none" },
			{ top: "tee", over: "blazer" },
			{ top: "tee", over: "denimJacket" },
		]) {
			const person = settled({
				seed: 5,
				age: 30,
				...who,
				wear: { ...plain, ...outfit },
			});
			const made = make(person);
			const bones = moved(rig, made.joints, hanging(rig, made.joints));
			const own = outfit.over === "none" ? outfit.top : outfit.over;
			const cloth = wear(made, person).pieces.find((it) => it.name === own)!;
			const at = bent(cloth.at, cloth, bones);
			const elbow = made.joints[rig.names.indexOf("left_arm") * 3 + 1]!;
			/** How far out it reaches, centimetre by centimetre from the armhole down. */
			const out = Array.from({ length: 34 }, () => 0);
			for (let i = 0; i < cloth.index.length; i++) {
				const [a, b] = [
					cloth.index[i]!,
					cloth.index[i % 3 === 2 ? i - 2 : i + 1]!,
				];
				for (let t = 0; t < 1; t += 0.1) {
					const [x, y] = [0, 1].map(
						(n) => at[a * 3 + n]! * (1 - t) + at[b * 3 + n]! * t,
					);
					const k = Math.floor((elbow - y!) * 100);
					if (k >= 0 && k < out.length) out[k] = Math.max(out[k]!, x!);
				}
			}
			const seen = out.flatMap((x, k) => (x ? [[k, x] as const] : []));
			let hollow = 0;
			for (const [k, x] of seen)
				for (const [i, a] of seen)
					for (const [j, b] of seen)
						if (i < k && j > k)
							hollow = Math.max(hollow, a + ((b - a) * (k - i)) / (j - i) - x);
			expect([own, who.body, hollow < 0.013]).toEqual([own, who.body, true]);
		}
});

test("wide legs are closed in front where they part", () => {
	for (const who of bodies.slice(1))
		for (const bottom of ["wide", "palazzo", "culottes", "straight"]) {
			const person = settled({
				seed: 5,
				age: 30,
				...who,
				wear: { ...plain, bottom },
			});
			const made = make(person);
			const bones = moved(rig, made.joints, hanging(rig, made.joints));
			const cloth = wear(made, person).pieces.find((it) => it.name === bottom)!;
			const at = bent(cloth.at, cloth, bones);
			const waist = made.joints[1]!;
			const open = (down: number) =>
				reached(at, cloth.index, [0.0007, waist - down, 1], [0, 0, -1]) < 0;
			const holes = Array.from({ length: 14 }, (_, i) => i / 100).filter(open);
			expect([bottom, who.body, holes]).toEqual([bottom, who.body, []]);
			// Between the shins there is nothing to meet.
			if (bottom === "straight") expect(open(0.6)).toBe(true);
		}
});

test("no thigh comes out through the shorts above their hem", () => {
	for (const body of [
		{},
		{ weight: 1.5, muscle: 1.8 },
		{ weight: 3, muscle: 1.8 },
		{ weight: -2 },
	])
		for (const bottom of ["sportShorts", "shorts"]) {
			const { pieces, skin, bare, made } = dress(
				settled({
					seed: 5,
					sex: 0.8,
					age: 30,
					body,
					wear: { ...plain, bottom },
				}),
			);
			const cloth = pieces.find((it) => it.name === bottom)!;
			let hem = 9;
			for (let v = 1; v < cloth.at.length; v += 3)
				hem = Math.min(hem, cloth.at[v]!);
			// Skin that is drawn and lies more than a finger above the hem, on the outside of the legs.
			const out = [...new Set(bare)].filter((v) => {
				const from = [0, 1, 2].map((k) => skin[v * 3 + k]!) as V3;
				// Level, or it would leave a wide leg by its open end.
				const way: V3 = [made.normal[v * 3]!, 0, made.normal[v * 3 + 2]!];
				const higher = from[1] - hem;
				const outside = way[0] * from[0] > 0 || Math.abs(way[2]) > 0.7;
				return (
					higher > 0.015 &&
					higher < 0.12 &&
					Math.abs(from[0]) < 0.24 &&
					outside &&
					reached(cloth.at, cloth.index, from, way) < 0
				);
			});
			// Between the legs of the heaviest a corner looks out behind.
			expect([bottom, body, out.length < 2]).toEqual([bottom, body, true]);
		}
});

test("padded outerwear keeps both shoulders intact on narrow frames", () => {
	const armIndex = rig.names.indexOf("left_arm") * 3;
	const cases: [string, Asked, string][] = [
		[
			"aide",
			{
				seed: 7032,
				sex: -1,
				age: 33,
				wear: { top: "shirt", over: "blazer", bottom: "straight" },
			},
			"blazer",
		],
		[
			"narrow short blazer",
			{
				seed: 12,
				sex: -1,
				age: 30,
				body: { weight: -2.4, height: -2 },
				wear: { top: "shirt", over: "blazer", bottom: "straight" },
			},
			"blazer",
		],
		[
			"narrow longCoat",
			{
				seed: 19,
				sex: -1,
				age: 30,
				body: { weight: -2.2 },
				wear: { top: "shirt", over: "longCoat", bottom: "straight" },
			},
			"longCoat",
		],
	];
	for (const [label, asked, overName] of cases) {
		const { made, pieces } = dress(settled(asked));
		const armY = made.joints[armIndex + 1]!;
		const over = pieces.find((it) => it.name === overName)!;
		let [lMax, rMax] = [-9, -9];
		for (let i = 0; i < over.at.length; i += 3) {
			const [x, y] = [over.at[i]!, over.at[i + 1]!];
			if (y <= armY - 0.15) continue;
			if (x > 0.125 && x < 0.24) lMax = Math.max(lMax, y);
			if (x < -0.125 && x > -0.24) rMax = Math.max(rMax, y);
		}
		expect([label, Math.abs(lMax - rMax) < 0.025, lMax, rMax]).toEqual([
			label,
			true,
			lMax,
			rMax,
		]);
		expect([label, Math.min(lMax, rMax) > armY + 0.05, armY]).toEqual([
			label,
			true,
			armY,
		]);
	}
});

test("blazer sleeves keep their cross-section and orientation when the wrist bends sharply", () => {
	const person = settled({
		seed: 7041,
		sex: 1,
		age: 38,
		wear: { top: "shirt", over: "blazer", bottom: "straight" },
	});
	const { made, pieces } = dress(person);
	const blazer = pieces.find((it) => it.name === "blazer")!;
	const elbowJ = rig.names.indexOf("left_elbow");
	const handJ = rig.names.indexOf("left_hand");
	const elbowR = new Vector3().fromArray(made.joints, elbowJ * 3);
	const handR = new Vector3().fromArray(made.joints, handJ * 3);
	const foreR = handR.clone().sub(elbowR);
	const lower = foreR.clone().normalize();
	// 90 deg axial twist plus 85 deg wrist extension (bending perpendicular to forearm axis)
	const perp = new Vector3(0, 0, 1)
		.addScaledVector(lower, -lower.z)
		.normalize();
	const twist = (90 * Math.PI) / 180;
	const bend = (85 * Math.PI) / 180;
	const turns = new Map<string, Quaternion>([
		["left_forearm_twist", new Quaternion().setFromAxisAngle(lower, twist / 2)],
		["left_forearm_wrist", new Quaternion().setFromAxisAngle(lower, twist)],
		[
			"left_hand",
			new Quaternion()
				.setFromAxisAngle(perp, bend)
				.multiply(new Quaternion().setFromAxisAngle(lower, twist)),
		],
	]);
	const bones = moved(rig, made.joints, { turns, hips: new Vector3() });
	const pos = bent(blazer.at, blazer, bones);
	let [total, inverted, minRadius] = [0, 0, Infinity];
	for (let i = 0; i < blazer.index.length; i += 3) {
		const idx = [blazer.index[i]!, blazer.index[i + 1]!, blazer.index[i + 2]!];
		const r = idx.map(
			(v) =>
				new Vector3(
					blazer.at[v * 3],
					blazer.at[v * 3 + 1],
					blazer.at[v * 3 + 2],
				),
		);
		const rMid = r[0]!.clone().add(r[1]!).add(r[2]!).divideScalar(3);
		if (rMid.x < 0.25) continue;
		const t = rMid.clone().sub(elbowR).dot(foreR) / foreR.lengthSq();
		if (t < 0.5 || t > 1.05) continue;
		const rAxis = elbowR.clone().addScaledVector(foreR, Math.min(1, t));
		const rN = r[1]!.clone().sub(r[0]!).cross(r[2]!.clone().sub(r[0]!));
		if (rN.dot(rMid.clone().sub(rAxis)) <= 0) continue;
		total++;
		const p = idx.map(
			(v) => new Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]),
		);
		const pMid = p[0]!.clone().add(p[1]!).add(p[2]!).divideScalar(3);
		const pN = p[1]!.clone().sub(p[0]!).cross(p[2]!.clone().sub(p[0]!));
		const pT = Math.min(
			1,
			Math.max(0, pMid.clone().sub(elbowR).dot(foreR) / foreR.lengthSq()),
		);
		const pAxis = elbowR.clone().addScaledVector(foreR, pT);
		if (pN.dot(pMid.clone().sub(pAxis)) < 0) inverted++;
		minRadius = Math.min(minRadius, pMid.distanceTo(pAxis));
	}
	expect(total).toBeGreaterThan(100);
	expect(inverted / total).toBeLessThan(0.03);
	expect(minRadius).toBeGreaterThan(0.03);
});

test("rib cuffs stay snug at the wrist without doubling back outward", () => {
	for (const outfit of [
		{ top: "shirt", over: "cardigan" },
		{ top: "sweater", over: "none" },
		{ top: "hoodie", over: "none" },
	] as const) {
		const person = settled({
			seed: 7043,
			sex: -1,
			age: 25,
			wear: { ...plain, ...outfit },
		});
		const { made, pieces } = dress(person);
		const name = outfit.over === "none" ? outfit.top : outfit.over;
		const garment = pieces.find((it) => it.name === name)!;
		const elbowJ = rig.names.indexOf("right_elbow");
		const handJ = rig.names.indexOf("right_hand");
		const elbowR = new Vector3().fromArray(made.joints, elbowJ * 3);
		const handR = new Vector3().fromArray(made.joints, handJ * 3);
		const foreR = handR.clone().sub(elbowR);
		let maxRadius = 0;
		let count = 0;
		for (let v = 0; v < garment.at.length / 3; v++) {
			const p = new Vector3(
				garment.at[v * 3],
				garment.at[v * 3 + 1],
				garment.at[v * 3 + 2],
			);
			if (p.x > -0.25) continue;
			const t = p.clone().sub(elbowR).dot(foreR) / foreR.lengthSq();
			if (t < 0.95 || t > 1.02) continue;
			const d = p.clone().sub(elbowR).addScaledVector(foreR, -t).length();
			if (d >= 0.12) continue;
			count++;
			maxRadius = Math.max(maxRadius, d);
		}
		expect([name, count > 0, maxRadius < 0.055, maxRadius]).toEqual([
			name,
			true,
			true,
			maxRadius,
		]);
	}
});
