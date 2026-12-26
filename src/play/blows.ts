/** Blows of a fist, a foot or a blade: how long each takes, when it lands, and whom it is for. When they do: ./striking.ts. */
import type { Event } from "./script";

/** Seconds after they have begun in which each lands, and that all of it takes. */
export const BLOWS = {
	punch: { lands: 0.66, long: 1.7 },
	kick: { lands: 0.74, long: 2 },
	slash: { lands: 0.98, long: 2.5 },
} as const;
export type Blow = keyof typeof BLOWS;
/** Seconds that it takes to have both arms, or a blade, before oneself, or to be out of the way. */
export const MEETS = 0.46;
/** Whether a blow gets through to whom it is for, or meets both their arms or their blade. */
export type Struck = "hits" | "met";

/** Who strikes whom, if it is that; nobody is struck by a blow into the air. */
export function blowOf(
	event: Event,
	people: ReadonlySet<string>,
): { how: Blow; who: string; to: string } | undefined {
	const [how, to] =
		event.do === "gesture"
			? [event.how, event.to]
			: event.do === "use"
				? [event.how, event.on]
				: [];
	if (how !== "punch" && how !== "kick" && how !== "slash") return undefined;
	const { who } = event as { who: string };
	return to !== undefined && people.has(to) ? { how, who, to } : undefined;
}
