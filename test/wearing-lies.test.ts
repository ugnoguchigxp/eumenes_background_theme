/** How what somebody has on lies on them, and how they lie when they have fallen flat. */
import { describe, expect, test } from "bun:test";
import { Vector3 } from "three";
import { bent, moved } from "../scripts/play/acting/people";
import { extremes, pairs } from "./acting-two.fixture";
import { reached } from "./people-cover.fixture";
import { bodyOf, dressedUp, rig, sides, wornBy } from "./wearing.fixture";

const all = [
	...new Map(pairs.flat().map((it) => [JSON.stringify(it), it])).values(),
];
describe("on whoever has it on", () => {
	test("a necklace lies on their breast and their shoulders, and nowhere in them", () => {
		for (const who of all) {
			const it = dressedUp([who, {}], [{ do: "wait", long: "short" }], {
				necklace: "one",
			});
			it.set(0.5);
			const neck = it.cast.one.acted().bones.at("neck");
			const from = new Vector3(0, neck.y - 0.1, neck.z);
			const body = bodyOf(it, "one").map(({ at, index }) => ({
				at,
				index: index.filter((_, i) => {
					const own = index.subarray(i - (i % 3), i - (i % 3) + 3);
					return own.some(
						(v) =>
							Math.abs(at[v * 3 + 1]! - neck.y) < 0.16 &&
							Math.abs(at[v * 3]!) < 0.2,
					);
				}),
			}));
			/** Metres from what is under a corner out to it, seen from within their breast. */
			const off: number[] = [];
			for (const { at } of wornBy(it, "one"))
				for (let v = 0; v < at.length; v += 3 * 67) {
					const way = new Vector3().fromArray(at, v).sub(from);
					const long = way.length();
					way.normalize();
					const under = Math.max(
						...body.map((it) =>
							reached(it.at, it.index, from.toArray(), way.toArray()),
						),
					);
					if (under > 0) off.push(long - under);
				}
			off.sort((a, b) => a - b);
			const of = JSON.stringify(who);
			expect([of, off.length > 30]).toEqual([of, true]);
			expect([of, off[0]! > -0.003]).toEqual([of, true]);
			// (Half of its corners are the outer side of its stones.)
			expect([of, off[Math.floor(off.length / 10)]! < 0.02]).toEqual([
				of,
				true,
			]);
		}
	}, 60_000);

	test("a veil is before eyes, nose and mouth from wherever one looks at a face, and nothing of a head comes through it", () => {
		for (const who of all) {
			const it = dressedUp([who, {}], [{ do: "wait", long: "short" }], {
				veil: "one",
			});
			it.set(0.5);
			const { built, acted } = it.cast.one;
			const { bones } = acted();
			const [cloth] = wornBy(it, "one") as [
				{ at: Float32Array; index: Uint32Array },
			];
			const turn = bones.turn("head");
			const rest = bones.rest("head");
			const placed = (at: Vector3) =>
				at.clone().sub(rest).applyQuaternion(turn).add(bones.at("head"));
			const nose = built.profile.reduce((a, b) => (b.z > a.z ? b : a));
			const face = {
				...Object.fromEntries(
					sides.map((side) => [side, bones.at(`${side}_eye`)]),
				),
				nose: placed(nose),
				lips: placed(built.lips),
			};
			const bare: string[] = [];
			for (const [name, at] of Object.entries(face))
				for (const aside of [-60, -30, 0, 30, 60])
					for (const up of [-10, 25]) {
						const [a, b] = [aside, up].map((it) => (it * Math.PI) / 180) as [
							number,
							number,
						];
						const way = new Vector3(
							Math.sin(a) * Math.cos(b),
							Math.sin(b),
							Math.cos(a) * Math.cos(b),
						).applyQuaternion(turn);
						const far = reached(
							cloth.at,
							cloth.index,
							at.toArray(),
							way.toArray(),
						);
						if (far < 0) bare.push(`${name} ${aside} ${up}`);
					}
			expect([who, bare]).toEqual([who, []]);
			// Out from the middle of the head, the cloth comes after the skin.
			const middle = bones.at("left_eye").lerp(bones.at("right_eye"), 0.5);
			middle.add(new Vector3(0, 0.03, -0.09).applyQuaternion(turn));
			const [skin] = bodyOf(it, "one") as [
				{ at: Float32Array; index: Uint32Array },
			];
			const out: number[] = [];
			const place = new Vector3();
			for (let v = 0; v < skin.at.length; v += 3 * 97) {
				place.fromArray(skin.at, v).sub(middle);
				const far = place.length();
				if (far > 0.17 || far < 0.05) continue;
				const way = place.divideScalar(far).toArray();
				const over = reached(cloth.at, cloth.index, middle.toArray(), way);
				if (over > 0 && over < far - 0.001) out.push(far - over);
			}
			expect([who, out]).toEqual([who, []]);
		}
	}, 60_000);
});

test("whoever falls flat comes to lie on the ground with all of their back, on a slope too", () => {
	for (const [name, slope] of [
		["level", 0],
		["uphill", -0.09],
		["downhill", 0.09],
	] as const)
		for (const [who, body] of Object.entries(extremes)) {
			const ground = (_: number, z: number) => slope * z;
			const it = dressedUp(
				[body, {}],
				[{ do: "startle", who: "one", how: "flat" }],
				{ veil: "one" },
				ground,
			);
			it.set(it.table.to - 0.05);
			const { built, acted } = it.cast.one;
			const { stance, root, bones } = acted();
			const own = moved(rig, built.joints, stance);
			const back = bent(built.back.at, built.back, own);
			const place = new Vector3();
			const over = new Map<string, number>();
			for (let v = 0; v < back.length / 3; v++) {
				place.fromArray(back, v * 3).applyMatrix4(root);
				const off = place.y - ground(place.x, place.z);
				// (By what of them it is: what of them it went with the most.)
				const bone = rig.names[built.back.of[v * 4]!]!;
				over.set(bone, Math.min(over.get(bone) ?? Infinity, off));
			}
			const of = `${who} ${name}`;
			const least = Math.min(...over.values());
			expect([of, least > -0.02 && least < 0.01]).toEqual([of, true]);
			for (const part of ["right_foot", "hips", "spine_3", "head"]) {
				const off = over.get(part)!;
				expect([of, part, off < 0.025]).toEqual([of, part, true]);
			}
			// They look up to the sky.
			const way = new Vector3(0, 0, 1).applyQuaternion(bones.turn("head"));
			expect([of, way.transformDirection(root).y > 0.8]).toEqual([of, true]);
		}
});
