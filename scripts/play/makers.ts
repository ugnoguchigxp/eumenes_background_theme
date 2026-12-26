/** Who makes what is seen, by the names in ./registered.ts. */
import type { Makers } from "../../src/player";
import { createBaby } from "../../src/props/baby";
import { createDughole } from "../../src/props/dughole";
import { createGiantPeach } from "../../src/props/giant-peach";
import { drawnBy } from "../../src/props/made-drawn";
import { modelled } from "../../src/props/modelled";
import { createHorseProp } from "../../src/props/horse";
import { createVeil } from "../../src/props/veil";
import { createBambooPath } from "../../src/stages/bamboo-path";
import { createCockpit } from "../../src/stages/rooms/cockpit";
import { createGardenPond } from "../../src/stages/garden-pond";
import { createGround } from "../../src/stages/grounds";
import { type PresetName, presets } from "../../src/stages/grounds/presets";
import { createKitchen } from "../../src/stages/kitchen";
import { createMountainTrail } from "../../src/stages/mountain-trail";
import { createOldHouse } from "../../src/stages/old-house";
import { createRiverBank } from "../../src/stages/river-bank";
import { createRoom } from "../../src/stages/rooms";
import { createStation } from "../../src/stages/station";
import { stationStages } from "../../src/stages/station/plan";
import { createSteamStreet } from "../../src/stages/steam-street";
import { createStoneSquare } from "../../src/stages/stone-square";
import { createTempleVeranda } from "../../src/stages/temple-veranda";
import { createWaterfallBasin } from "../../src/stages/waterfall-basin";
import { createActors } from "./acting";
import type { Model } from "./acting/people";
import { made } from "./made";
import { spells } from "./spells";

export const createMakers = (
	model: Model,
): Makers & ReturnType<typeof createActors> => ({
	stages: {
		"river-bank": createRiverBank,
		"old-house": createOldHouse,
		"garden-pond": createGardenPond,
		"temple-veranda": createTempleVeranda,
		"stone-square": createStoneSquare,
		...Object.fromEntries(
			stationStages.map((name) => [name, createStation(name)]),
		),
		"waterfall-basin": createWaterfallBasin,
		"mountain-trail": createMountainTrail,
		"bamboo-path": createBambooPath,
		"steam-street": createSteamStreet,
		kitchen: createKitchen,
		room: createRoom,
		cockpit: createCockpit,
		...Object.fromEntries(
			Object.keys(presets).map((name) => [
				name,
				createGround(name as PresetName),
			]),
		),
	},
	props: {
		"giant-peach": createGiantPeach,
		baby: createBaby,
		dughole: createDughole,
		horse: createHorseProp,
		veil: createVeil,
		...Object.fromEntries(
			Object.entries(made).map(([name, { make }]) => [name, drawnBy(make)]),
		),
		...modelled,
	},
	spells: Object.fromEntries(
		Object.entries(spells).map(([name, { make }]) => [name, make]),
	),
	...createActors(model),
});
