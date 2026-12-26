/** 「柔道の投げ技」 小内刈、大外刈、背負投、巴投げと、巴投げ返し。組んだ所から、フェイントで崩して投げ、受け身まで。実速のあと、別の側からゆっくり見せる。 */
import { castFighters } from "../../film/fighting/body";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import { thrower, thrown } from "./cast";
import { LONG, shown } from "./cuts";
import { createDojo } from "./dojo";
import { soundtrack } from "./heard";
import { paired, type Throw } from "./pair";

const HOUR = { time: "day", weather: "clear" } as const;
export default {
	duration: LONG,
	fps: 30,
	size: [1920, 1080],
	seed: 5,
	subtitle({ time }) {
		const { thrown, slow, second } = shown(time);
		if (!slow) return thrown.name;
		return second < thrown.sets ? thrown.breaks : thrown.says;
	},
	async create({ renderer, width, height, seed }) {
		const cast = castFighters(await people());
		const [white, blue] = [cast(thrower), cast(thrown)];
		const pairs = new Map<Throw, ReturnType<typeof paired>>();
		const pair = (one: Throw) => {
			const made = pairs.get(one) ?? paired(white.built, blue.built, one);
			pairs.set(one, made);
			return made;
		};
		const stage = createDojo(renderer, { seed });
		stage.resize(width, height, 1);
		const dispose = () => {
			white.dispose();
			blue.dispose();
			stage.dispose();
		};
		try {
			await stage.prepare(undefined, [HOUR]);
			stage.actors.add(white.object, blue.object);
		} catch (error) {
			dispose();
			throw error;
		}
		let state = {};
		return {
			audio: soundtrack(),
			draw({ time }) {
				const { cut, thrown, second, view } = shown(time);
				const now = pair(thrown).at(second);
				white.stand(now.white);
				blue.stand(now.blue);
				stage.draw(view, time, HOUR, [white.standing(), blue.standing()]);
				state = { cut, second };
			},
			inspect: () => state,
			dispose,
		};
	},
} satisfies Film;
