/**
 * Registry of named real-person portraits split into a shared `base` (skeleton, origin, kinds, face, invariants)
 * and age/era `variants`. Resolving merges them and passes through `understood()`.
 */
import type { Asked } from "../asked";
import { understood } from "../understood";
import { firstWave } from "./first-wave";
import { secondWave } from "./second-wave";

export interface PortraitDef {
	name: string;
	base: Asked;
	variants: Record<string, Asked>;
}

export const portraits: Record<string, PortraitDef> = {
	...firstWave,
	...secondWave,
};

function mergeLayer(base: Asked, over: Asked): Asked {
	return {
		...base,
		...over,
		...(base.origin || over.origin
			? { origin: { ...base.origin, ...over.origin } }
			: {}),
		...(base.kinds || over.kinds
			? { kinds: { ...base.kinds, ...over.kinds } }
			: {}),
		...(base.face || over.face ? { face: { ...base.face, ...over.face } } : {}),
		...(base.body || over.body ? { body: { ...base.body, ...over.body } } : {}),
		...(base.mood || over.mood ? { mood: { ...base.mood, ...over.mood } } : {}),
		...(base.hair || over.hair ? { hair: { ...base.hair, ...over.hair } } : {}),
		...(base.wear || over.wear ? { wear: { ...base.wear, ...over.wear } } : {}),
		...(base.look || over.look ? { look: { ...base.look, ...over.look } } : {}),
	};
}

/** Resolve one portrait variant merged with optional extra overrides (e.g., existing tale wear). */
export function resolvePortrait(
	id: string,
	variant: string,
	extra: Asked = {},
): Asked {
	const entry = portraits[id];
	if (!entry) throw new Error(`unknown portrait: ${id}`);
	const era = entry.variants[variant];
	if (!era) throw new Error(`unknown variant ${variant} for portrait ${id}`);
	return understood(mergeLayer(mergeLayer(entry.base, era), extra));
}
