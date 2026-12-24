/** The skins there are, by name. */
import type { RockName } from "../../../src/parts/rocks/kinds";
import type { Skin } from "../skin";
import { ripples, sand, turf } from "./ground";
import { prop } from "./prop";
import { rock } from "./rock";
import { bark, sprays } from "./tree";
import { works } from "./works";

const plain = { prop, works, sand, turf, ripples };
/** What a name goes on with after its dash: a kind of rock, or a model of a tree (../../../src/parts/trees/species.ts). */
const kinds = {
	rock: (kind: string) => rock(kind as RockName),
	bark: (model: string) => bark(Number(model)),
	sprays: (model: string) => sprays(Number(model)),
};
export type SkinName =
	| keyof typeof plain
	| `rock-${RockName}`
	| `bark-${number}`
	| `sprays-${number}`;

export function skinOf(name: SkinName): Skin {
	if (name in plain) return plain[name as keyof typeof plain]();
	const dash = name.indexOf("-");
	return kinds[name.slice(0, dash) as keyof typeof kinds](name.slice(dash + 1));
}
