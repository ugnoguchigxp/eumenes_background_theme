/** All that a script may name. When one of the versions has to go up is said in docs/play.md; test/versions.test.ts looks. */
import type { Registered } from "../../src/play";
import { joinedStages } from "../../src/play/own-stages";
import { bambooPath } from "../../src/stages/bamboo-path/plan";
import { cockpitStages } from "../../src/stages/rooms/cockpit-plan";
import { gardenPond } from "../../src/stages/garden-pond/plan";
import { grounds } from "../../src/stages/grounds/presets";
import { kitchen } from "../../src/stages/kitchen/plan";
import { mountainTrail } from "../../src/stages/mountain-trail/plan";
import { oldHouse } from "../../src/stages/old-house/plan";
import { riverBank } from "../../src/stages/river-bank/plan";
import { modelPlans } from "../../src/props/modelled/plans";
import { roomStages } from "../../src/stages/rooms/plan";
import { stations } from "../../src/stages/station/plan";
import { steamStreet } from "../../src/stages/steam-street/plan";
import { stoneSquare } from "../../src/stages/stone-square/plan";
import { templeVeranda } from "../../src/stages/temple-veranda/plan";
import { waterfallBasin } from "../../src/stages/waterfall-basin/plan";
import { dughole } from "../../src/props/dughole/plan";
import { horse } from "../../src/props/horse/plan";
import { veil } from "../../src/props/veil/plan";
import { sounds, voices } from "../sound/shelf";
import { large, misasked } from "./asked";
import { timesOf } from "../../src/spells/plans";
import { plans } from "./made";
import { spells } from "./spells";

export const registered: Registered = {
	stages: joinedStages(
		{
			"river-bank": riverBank,
			"old-house": oldHouse,
			"garden-pond": gardenPond,
			"temple-veranda": templeVeranda,
			"stone-square": stoneSquare,
		},
		stations,
		{
			"waterfall-basin": waterfallBasin,
			"mountain-trail": mountainTrail,
			"bamboo-path": bambooPath,
			"steam-street": steamStreet,
			kitchen,
		},
		roomStages,
		cockpitStages,
		grounds,
	),
	// Keep the getters in plans: spreading the values here would build every prop.
	props: Object.defineProperties(
		{
			"giant-peach": {
				version: 2,
				means:
					"A peach so large that it takes both arms, and has room for a baby in it",
				can: ["pickUp", "putDown", "drift", "open"],
				slows: 0.7,
				room: () => ({ size: [0.4, 0.36, 0.36], in: [0.31, 0.14, 0.15] }),
			},
			baby: {
				version: 2,
				means: "A newborn, wrapped up, who sleeps",
				can: ["pickUp", "putDown"],
				slows: 0.85,
				room: () => ({ size: [0.302, 0.131, 0.145] }),
			},
			dughole,
			horse,
			veil,
		},
		{
			...Object.getOwnPropertyDescriptors(plans),
			...Object.getOwnPropertyDescriptors(modelPlans),
		},
	),
	spells: Object.fromEntries(
		Object.entries(spells).map(([name, { version, make }]) => [
			name,
			{
				version,
				means: make.means,
				values: make.values,
				times: (far?: number) => timesOf(make, far),
				...(make.changes !== undefined && { changes: make.changes }),
			},
		]),
	),
	/** Who somebody is that is asked for, how they look, and how they move (./acting). */
	people: { version: 6, misasked, large },
	sounds,
	voices,
};
