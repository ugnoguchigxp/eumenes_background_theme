import { expect, test } from "bun:test";
import {
	figureDarkness,
	figureFloorShadow,
	figureShare,
} from "../src/parts/climate/figure";

/** The formulas as the themes each had them, before they were in one place: to the last digit. */
test("the light on the figure is worked out as the themes worked it out", () => {
	const shares = [0, 0.02, 0.1, 0.3, 0.33, 0.5, 0.7, 0.77, 0.9, 1];
	const strengths = [0, 0.04, 0.2, 0.5, 0.859, 0.86, 0.861, 1.11, 1.28, 1.36];
	const off: string[] = [];
	for (const night of shares) {
		if (figureFloorShadow({ night }) !== 1 - night * 0.45)
			off.push(`floor shadow at night ${night}`);
		for (const sunStrength of strengths) {
			const old =
				(0.36 + (0.14 - 0.36) * night) *
				(0.45 + 0.55 * Math.min(1, sunStrength / 0.86));
			if (figureShare({ night, sunStrength }) !== old)
				off.push(`share at night ${night}, sun ${sunStrength}`);
		}
		for (const cloud of shares)
			for (const thick of shares)
				if (
					figureDarkness({ night, cloud, thick }) !==
					Math.min(1, night * 0.72 + cloud * thick * 0.18)
				)
					off.push(`darkness at night ${night}, cloud ${cloud} by ${thick}`);
	}
	expect(off).toEqual([]);
});
