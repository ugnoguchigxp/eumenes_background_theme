/**
 * What somebody does unawares who has asked a horse for a number: they bend a little to see its foot, and as it has struck
 * often enough their head goes up, before any of them knows it (O. Pfungst, 1911). How much of that is to be seen, a
 * script says: so small as it was, or so that whoever watches sees it too.
 */
import { type Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { about, type Bones, X } from "./turns";

type Asks = NonNullable<PersonNow["asks"]>;
/**
 * Degrees that the back bends, and that the head goes up again of a sudden as the number is there; and how much of the
 * back comes up with it. `slight` is about what was measured, `plain` is made larger to be seen.
 */
const SIGNS: Record<Asks["sign"], { back: number; up: number; rises: number }> =
	{
		slight: { back: 9, up: 2, rises: 0.04 },
		plain: { back: 25, up: 9, rises: 0.55 },
		stoop: { back: 40, up: 0, rises: 0 },
	};
/** How far a back goes from the hips, and how far of itself. */
const HIPS = 0.62;
/** So much of the way their eyes go to its foot, and stay there as the head goes up. */
const [LOOKS, STILL] = [0.9, 0.35] as const;

/** Bends their back, and says how far they are bent at the hips: their legs go by that. */
export function bentToAsk(bones: Bones, { sign, bent, up }: Asks) {
	const { back: most, rises } = SIGNS[sign];
	const back = most * bent * (1 - rises * up);
	const pitch = HIPS * back;
	bones.add("hips", about(X, pitch));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, ((1 - HIPS) * back) / 3));
	bones.hips.z -= 0.2 * Math.sin((back * Math.PI) / 180);
	return { deep: 0, open: 0, pitch };
}
/** How their head is meanwhile. */
export const headUp = ({ sign, bent, up }: Asks) =>
	about(X, -SIGNS[sign].up * up * bent);
/** Where their eyes are, seen from themselves, and how much. */
export const atItsFoot = ({ sign, bent, up, foot }: Asks, back: Matrix4) => ({
	at: new Vector3(foot[0], 0, foot[1]).applyMatrix4(back),
	much: LOOKS * bent * (1 - (sign === "plain" ? 1 - STILL : 0) * up),
});
