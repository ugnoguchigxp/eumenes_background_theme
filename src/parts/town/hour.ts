import type { Atmosphere } from "../climate/atmosphere";

/** How much of `day`, `dusk` and `night` it is, the evening being while the sun on Earth is low or hardly gone. */
export function hourOf({ sky }: Pick<Atmosphere, "sky">) {
	const high = sky.sun[1];
	const share = (from: number, to: number) =>
		Math.min(1, Math.max(0, (high - from) / (to - from)));
	const day = share(0.12, 0.34);
	const night = 1 - share(-0.3, -0.12);
	return { day, dusk: 1 - day - night, night };
}
