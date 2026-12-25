/** Whoever bends to a big thing keeps their face out of it, however small they are. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { skin } from "../src/props/giant-peach/shape";
import { asked, placed, player, times } from "./acting.fixture";

/** The corners of the skin of a face. */
function faceOf({ dressed: { made }, built }: ReturnType<typeof player>) {
	const all = Array.from({ length: made.at.length / 3 }, (_, v) => v).filter(
		(v) => {
			const [x, y, z] = made.at.subarray(v * 3, v * 3 + 3);
			return y! > built.eyes - 0.14 && z! > 0.02 && Math.abs(x!) < 0.1;
		},
	);
	const picked = (list: Float32Array | Uint8Array, wide: number) =>
		all.flatMap((v) => [...list.subarray(v * wide, v * wide + wide)]);
	return {
		at: Float32Array.from(picked(made.at, 3)),
		of: Uint8Array.from(picked(made.of, 4)),
		hold: Uint8Array.from(picked(made.hold, 4)),
	};
}

test("no face goes into the peach that is picked up and put down", () => {
	const near = asked.map((who) => {
		const one = player(who);
		const face = faceOf(one);
		let least = Infinity;
		for (const { from, to } of [2, 5].map((i) => one.table.events[i]!))
			for (const second of times(one, 0.1, from, to)) {
				const acted = one.at(second);
				const { now, around } = one.scene(second);
				const { lift } = now;
				const place = acted.holds ?? around.lying(lift!.what, lift!.lies);
				const back = place.clone().invert();
				const at = placed(one, acted).shape(face);
				for (let i = 0; i < at.length; i += 3) {
					const spot = new Vector3().fromArray(at, i).applyMatrix4(back);
					const far = spot.length();
					if (far > 0.4) continue;
					const round = Math.atan2(spot.x, spot.z);
					const out = Math.hypot(...skin(Math.acos(spot.y / far), round));
					least = Math.min(least, far - out);
				}
			}
		return least;
	});
	expect(Math.min(...near)).toBeGreaterThan(0.04);
});
