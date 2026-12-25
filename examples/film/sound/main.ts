import type { Film } from "../../../film/types";
import { sound } from "../../../film/audio";
import orrery from "../orrery/main";

/** Use a pre-existing local effect. No audio is played on the host. */
export default {
	...orrery,
	subtitle: ({ time }) => (time >= 0.2 && time < 1.2 ? "星の箱" : undefined),
	async create(ctx) {
		const shot = await orrery.create(ctx);
		return {
			...shot,
			audio: sound([
				{
					url: new URL(
						"../../../scripts/sound/samples/momotaro/opens-1.mp3",
						import.meta.url,
					),
					start: 0.2,
					gain: 0.65,
				},
			]),
		};
	},
} satisfies Film;
