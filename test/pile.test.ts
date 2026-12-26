import { expect, test } from "bun:test";
import { createPile, LEAST, OWN } from "../src/parts/household/pile";
import { laid, roomNumber } from "../src/parts/rooms/kinds";

const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const corner = {
	position: new Float32Array(9),
	normal: Float32Array.of(0, 1, 0, 0, 1, 0, 0, 1, 0),
	on: new Float32Array(9),
	index: Uint32Array.of(0, 1, 2),
};

test("a pile tells every stuff of a house and of a room from all others", () => {
	// (The lamps of a room were once drawn as blue cotton: there were more stuffs than a pile could count.)
	expect(Object.keys(laid)).toContain("lit-glass");
	const wrong = Object.entries(roomNumber).filter(([, stuff]) =>
		[0, 127].some((own) => {
			const pile = createPile();
			pile.add({ ...corner, stuff }, { to: SAME, own });
			// (As ../src/parts/household/skin-glsl.ts reads it.)
			const all = pile.heap().on[3]! - LEAST;
			return all % OWN !== stuff || Math.floor(all / OWN) !== own;
		}),
	);
	expect(wrong).toEqual([]);
});
