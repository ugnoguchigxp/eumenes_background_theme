import type { Atmosphere } from "../../parts/climate/atmosphere";
import {
	figureDarkness,
	figureFloorShadow,
	figureShare,
} from "../../parts/climate/figure";
import { landLamp, skyOf } from "../../parts/sky/lamps";
import { smooth } from "../../parts/vector";

type Way = [number, number, number];
/** How much further north than the other lands, which are Japan's, the bay lies: 48.6 degrees and 35. */
const NORTH = ((48.6 - 35) * Math.PI) / 180;
/**
 * Where something in their sky stands in this one: the other way round, and at noon nearer to the south by as much as one is
 * further north. Towards the east and the west there is less and less of that, so that it rises and sets here when it does
 * there: how bright the sky and the land are goes by that.
 */
const over = ([x, y, z]: Way): Way => {
	const flat = Math.hypot(x, z);
	const turn = flat > 0 ? NORTH * smooth(0, 0.5, z / flat) : 0;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	return [-x, y * cos - z * sin, z * cos + y * sin];
};

/**
 * The light of the day where it belongs. In the other lands the sun comes up on the left, over -x. Here places are real:
 * +x is east and +z south, and it comes up over the one and stands over the other at noon, as high as it does there.
 */
export function overTheBay(light: Atmosphere): Atmosphere {
	const { sky } = light;
	const lamps = {
		...light.lamps,
		sun: over(light.lamps.sun),
		moon: over(light.lamps.moon),
	};
	return {
		...light,
		lamps,
		sun: landLamp(lamps),
		sky: skyOf(
			sky.air,
			{ sun: over(sky.sun), moon: over(sky.moon), month: sky.month },
			sky.over,
		),
	};
}

/** What is about one: how far under a roof (0 to 1), and how much of the day comes there and of the lamps' light, as the eyes have it (0 to 1). */
export type About = { roof: number; day: number; lamps: number };
/** The colour of the lamps (./glsl.ts has it too). */
const LAMP = [1, 0.78, 0.56] as const;

/**
 * The light on the figure in front, who looks along `yaw`: r, g, b, amount, dirX, dirY, darkness, floorShadow. Under a roof the
 * sun is not on them: what there is comes from above, as much as there is of it, and has the lamps' colour as far as it is theirs.
 */
export function figureLight(
	light: Atmosphere,
	yaw: number,
	{ roof, day, lamps }: About = { roof: 0, day: 1, lamps: 0 },
) {
	const mixed = (open: number, under: number) => open + (under - open) * roof;
	const there = Math.min(1, day + lamps);
	const theirs = lamps / Math.max(1e-4, day + lamps);
	return [
		...light.sunColour.map((v, k) => mixed(v, v + (LAMP[k]! - v) * theirs)),
		figureShare(light) * mixed(1, there),
		mixed(-Math.sin(yaw) * light.sun[0] + Math.cos(yaw) * light.sun[2], 0),
		mixed(light.sun[1], 1),
		mixed(figureDarkness(light), Math.max(0, 1 - there) * 0.72),
		mixed(figureFloorShadow(light), 0.5),
	];
}
