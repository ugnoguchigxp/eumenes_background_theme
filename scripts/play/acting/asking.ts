/**
 * What somebody does unawares who has asked a horse for a number: they bend a little to see its foot, and as it has struck
 * often enough their head goes up, before any of them knows it (O. Pfungst, 1911). How much of that is to be seen, a
 * script says: so small as it was, or so that whoever watches sees it too.
 */
import type { PersonNow } from "../../../src/play";
import { about, type Bones, X } from "./turns";

type Asks = NonNullable<PersonNow["asks"]>;
/** Degrees that the back bends and the head is down, and that the head goes up again of a sudden. */
const SIGNS: Record<Asks["sign"], { back: number; head: number; up: number }> = {
	slight: { back: 5, head: 10, up: 2.5 },
	plain: { back: 15, head: 17, up: 13 },
	stoop: { back: 40, head: 12, up: 0 },
};
/** How far a back goes from the hips, and how far of itself. */
const HIPS = 0.62;

/** Bends their back, and says how far they are bent at the hips: their legs go by that. */
export function bentToAsk(bones: Bones, { sign, bent }: Asks) {
	const back = SIGNS[sign].back * bent;
	const pitch = HIPS * back;
	bones.add("hips", about(X, pitch));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, ((1 - HIPS) * back) / 3));
	bones.hips.z -= 0.2 * Math.sin((back * Math.PI) / 180);
	return { deep: 0, open: 0, pitch };
}
/** How their head is meanwhile. */
export const lookingDown = ({ sign, bent, up }: Asks) =>
	about(X, SIGNS[sign].head * bent - SIGNS[sign].up * up * bent);
