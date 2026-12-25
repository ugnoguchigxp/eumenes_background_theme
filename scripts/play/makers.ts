/** Who makes what is seen, by the names in ./registered.ts. */
import type { Makers } from "../../src/player";
import { createBaby } from "../../src/props/baby";
import { createGiantPeach } from "../../src/props/giant-peach";
import { createOldHouse } from "../../src/stages/old-house";
import { createRiverBank } from "../../src/stages/river-bank";
import { createActors } from "./acting";
import type { Model } from "./acting/people";

export const createMakers = (model: Model): Makers => ({
	stages: { "river-bank": createRiverBank, "old-house": createOldHouse },
	props: { "giant-peach": createGiantPeach, baby: createBaby },
	...createActors(model),
});
