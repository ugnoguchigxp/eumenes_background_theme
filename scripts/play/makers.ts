/** Who makes what is seen, by the names in ./registered.ts. */
import type { Makers } from "../../src/player";
import { createGiantPeach } from "../../src/props/giant-peach";
import { createRiverBank } from "../../src/stages/river-bank";
import { createActors } from "./acting";
import type { Model } from "./acting/people";

export const createMakers = (model: Model): Makers => ({
	stages: { "river-bank": createRiverBank },
	props: { "giant-peach": createGiantPeach },
	...createActors(model),
});
