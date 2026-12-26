/**
 * Lighting cues for a scene: what each mood or cue means in time, and how cues blend by second alone.
 * Nothing here remembers a previous frame.
 */
import { gently } from "../algorithms/vector";

export type ActiveLight = "spotlight" | "shock" | "gloom" | "radiant";
export type SustainedLight = Exclude<ActiveLight, "shock">;

/** One lighting change placed on a timetable. A pulse has `until`; a sustained cue stays until the next one. */
export type LightCue = {
	from: number;
	how: ActiveLight | "off";
	on?: string;
	/** Subjective point-of-view lighting: shown only while `on` is visible in the current shot. */
	pov?: true;
	/** Present only for a momentary pulse (`shock`). */
	until?: number;
	/** Relative strength (0 to 1, defaults to 1). */
	power?: number;
};

/** The blended lighting state at a single second of a scene. */
export type LightNow = {
	how?: SustainedLight;
	on?: string;
	/** 0 to 1. */
	much: number;
	pov?: true;
	pulse?: { how: "shock"; on?: string; much: number };
};

/** Fade durations in seconds: `[rise, fall]`. */
export const FADE: Readonly<
	Record<SustainedLight, readonly [rise: number, fall: number]>
> = {
	spotlight: [0.25, 0.5],
	gloom: [0.6, 0.8],
	radiant: [0.3, 0.3],
};

/** Shock pulse envelope in seconds. */
export const SHOCK_RISE = 0.08;
export const SHOCK_HOLD = 0.15;
export const SHOCK_FALL = 0.9;
export const SHOCK_LONG = SHOCK_RISE + SHOCK_HOLD + SHOCK_FALL;

/** Minimum seconds from one automatic sustained cue to the next (except `radiant`, `shock`, and going out). */
export const COOL = 2.5;

const EPS = 0.001;

/** Envelope (0 to 1) of a shock pulse at `elapsed` seconds since its start. */
export function shockAt(elapsed: number, total = SHOCK_LONG): number {
	if (elapsed <= 0 || elapsed >= total) return 0;
	if (elapsed < SHOCK_RISE) return gently(elapsed / SHOCK_RISE);
	if (elapsed < SHOCK_RISE + SHOCK_HOLD) return 1;
	const fall = Math.max(0.05, total - (SHOCK_RISE + SHOCK_HOLD));
	return 1 - gently((elapsed - (SHOCK_RISE + SHOCK_HOLD)) / fall);
}

/** Whether two sustained cues describe the same lighting. */
export const sameLight = (
	a: Pick<LightCue, "how" | "on" | "pov"> | undefined,
	b: Pick<LightCue, "how" | "on" | "pov"> | undefined,
) => a?.how === b?.how && a?.on === b?.on && !!a?.pov === !!b?.pov;

/** Blended lighting state at `t` seconds, computed purely from the cue list. */
export function lightAt(
	cues: readonly LightCue[],
	t: number,
): LightNow | undefined {
	if (!cues.length) return undefined;

	let sustained:
		{ how: SustainedLight; on?: string; much: number; pov?: true } | undefined;
	const ongoing = cues.filter(
		(cue) => cue.until === undefined && cue.from <= t,
	);
	if (ongoing.length) {
		const last = ongoing.at(-1)!;
		const prev = ongoing.at(-2);
		const elapsed = t - last.from;
		if (last.how === "off") {
			if (prev && prev.how !== "off" && prev.how !== "shock") {
				const fall = FADE[prev.how][1];
				const much = 1 - gently(elapsed / fall);
				if (much > EPS) {
					sustained = {
						how: prev.how,
						much,
						...(prev.on !== undefined && { on: prev.on }),
						...(prev.pov && { pov: true }),
					};
				}
			}
		} else if (last.how !== "shock") {
			const rise = FADE[last.how][0];
			// One that takes over from another is there at once: to rise from nothing would flash the natural light.
			const takesOver =
				prev !== undefined && prev.how !== "off" && prev.how !== "shock";
			const much = takesOver ? 1 : gently(elapsed / rise);
			if (much > EPS) {
				sustained = {
					how: last.how,
					much,
					...(last.on !== undefined && { on: last.on }),
					...(last.pov && { pov: true }),
				};
			}
		}
	}

	let pulse: LightNow["pulse"];
	for (const cue of cues) {
		if (cue.until === undefined || cue.how !== "shock") continue;
		if (t < cue.from || t >= cue.until) continue;
		const much = shockAt(t - cue.from, cue.until - cue.from) * (cue.power ?? 1);
		if (much > EPS && (!pulse || much > pulse.much)) {
			pulse = {
				how: "shock",
				much,
				...(cue.on !== undefined && { on: cue.on }),
			};
		}
	}

	if (!sustained && !pulse) return undefined;
	if (!sustained) return { much: 0, pulse };
	return {
		...sustained,
		...(pulse && { pulse }),
	};
}
