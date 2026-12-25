/** All that a script may name. When one of the versions has to go up is said in docs/play.md; test/versions.test.ts looks. */
import type { Registered } from "../../src/play";
import { gardenPond } from "../../src/stages/garden-pond/plan";
import { kitchen } from "../../src/stages/kitchen/plan";
import { oldHouse } from "../../src/stages/old-house/plan";
import { riverBank } from "../../src/stages/river-bank/plan";
import { modelPlans } from "../../src/props/modelled/plans";
import { stationPlatform } from "../../src/stages/station-platform/plan";
import { stoneSquare } from "../../src/stages/stone-square/plan";
import { templeVeranda } from "../../src/stages/temple-veranda/plan";
import { misasked } from "./asked";
import { plans } from "./made";

export const registered: Registered = {
	stages: {
		"river-bank": riverBank,
		"old-house": oldHouse,
		"garden-pond": gardenPond,
		"temple-veranda": templeVeranda,
		"stone-square": stoneSquare,
		"station-platform": stationPlatform,
		kitchen,
	},
	props: {
		"giant-peach": {
			version: 1,
			means:
				"A peach so large that it takes both arms, and has room for a baby in it",
			can: ["pickUp", "putDown", "drift", "open"],
			room: () => ({ size: [0.4, 0.36, 0.36], in: [0.31, 0.14, 0.15] }),
		},
		baby: {
			version: 1,
			means: "A newborn, wrapped up, who sleeps",
			can: ["pickUp", "putDown"],
			room: () => ({ size: [0.302, 0.131, 0.145] }),
		},
		...plans,
		...modelPlans,
	},
	/** Who somebody is that is asked for, how they look, and how they move (./acting). */
	people: { version: 3, misasked },
};
