import { forged, swords } from "./kit/forged";
import { thing } from "./kit/thing";

export const sword = thing({
	means:
		"A sword, in its sheath or bare: curved like a samurai's, or straight like those of old tales",
	values: {
		long: swords.long,
		blade: swords.blade,
		sheath: {
			means: "what its sheath is of; none leaves the blade bare",
			usual: "lacquer",
			of: ["lacquer", "lacquer-red", "walnut", "none"],
		},
		metal: swords.metal,
	},
	make({ long, blade, sheath, metal }) {
		const { parts, on, thick } = forged({
			long,
			curved: blade === "curved",
			metal,
			...(sheath !== "none" && { sheath }),
		});
		/** It lies on both hands, on either side of its middle. */
		const held = (x: number) => {
			const [, high, z] = on(x);
			return { palm: [x, high - thick / 2, z], into: [0, 1, 0] } as const;
		};
		const far = long * 0.15;
		return { parts, grips: { both: { left: held(far), right: held(-far) } } };
	},
});
