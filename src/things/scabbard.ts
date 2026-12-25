import { forged, swords } from "./kit/forged";
import { thing } from "./kit/thing";

export const scabbard = thing({
	means:
		"A sheath to have at one's side, with its sword in it or empty: curved like a samurai's, or straight like those of old tales",
	values: {
		long: swords.long,
		blade: swords.blade,
		holds: {
			means: "whether the sword is in it, or has been drawn",
			usual: "sword",
			of: ["sword", "nothing"],
		},
		stuff: {
			means: "what it is of",
			usual: "lacquer",
			of: ["lacquer", "lacquer-red", "walnut"],
		},
		metal: swords.metal,
	},
	make({ long, blade, holds, stuff, metal }) {
		const { parts, on, thick } = forged({
			long,
			curved: blade === "curved",
			metal,
			sheath: stuff,
			empty: holds === "nothing",
		});
		const held = (x: number) => {
			const [, high, z] = on(x);
			return { palm: [x, high - thick / 2, z], into: [0, 1, 0] } as const;
		};
		const far = long * 0.15;
		return {
			parts,
			grips: { both: { left: held(far), right: held(-far) } },
		};
	},
});
