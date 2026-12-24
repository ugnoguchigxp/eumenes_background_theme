/** An islet: worn land out of the sea, granite strewn over it, a pine, and a landing stage from its shore. */
import { mountain, mountainKinds } from "../../src/algorithms/mountain";
import { beam, post, works, type V } from "../../src/algorithms/works";
import { Kind } from "../../src/parts/trees/species";
import { recipe } from "../models/recipe";

export default recipe({
	values: { metres: [44, 30, 70], high: [4.4, 2.5, 8], stage: [6, 2, 14] },
	seed: 8,
	limits: { kilobytes: 1600, triangles: 60_000 },
	make({ metres, high, stage }, seed, { land, tree, built }) {
		const sea = high * 0.1;
		const worn = { ...mountainKinds.old, peak: high, bed: high / 9, metres };
		const isle = land(mountain(worn, seed), { sea, seed });
		isle.strewn("granite", "outcrop", 5, -0.11, 0.11);
		isle.strewn("granite", "heap", 3.5, 0.16, -0.14);
		isle.strewn("granite", "outcrop", 4, -0.2, -0.09);
		isle.strewn("granite", "pebbles", 5, 0.09, 0.18);
		tree(Kind.trainedPine, isle.at(-2.4, 1.2, 0.05), 0, 0.6);

		const w = works();
		const shore = isle.shore(1);
		const at = (x: number, up: number, z: number): V => [
			shore + x,
			sea + up,
			z,
		];
		// (As far out as is asked, but no further than the water goes.)
		const long = Math.min(stage, metres / 2 - shore - 0.6);
		for (let x = -1, k = 0; x < long; x += 0.23, k++) {
			const plank = { stuff: "plank", seed: k, rough: 0.006 } as const;
			beam(w, at(x, 0.55, 0.2), at(x, 0.55, 1.8), [0.05, 0.2], plank);
		}
		for (const z of [0.4, 1.6]) {
			const end = at(long - 0.1, 0.46, z);
			beam(w, at(-1.1, 0.46, z), end, [0.14, 0.1], { stuff: "plank" });
			// (The posts stand just outside.)
			for (let x = 0.6; x < long; x += 2)
				post(w, at(x, -0.6, z * 1.2 - 0.2), 1.9, 0.075, { stuff: "bark" });
		}
		built(w);
	},
});
