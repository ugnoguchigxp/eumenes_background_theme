/** Vessels of upright boards with hoops round them: tubs, pails and barrels. */
import { rounds, type Outline, type Solid, spun } from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";

/** What the hoops are of. */
export const hoops = ["bamboo", "iron"] as const;
export const hoopStuff: Record<(typeof hoops)[number], StuffName> = {
	// (Old and dark: light ones are not seen on light boards.)
	bamboo: "straw-dark",
	iron: "iron",
};

/** How deep the line between two boards is, and half as wide. */
const LINE = [0.0022, 0.0028] as const;

/**
 * A round wall of boards, so many metres out to its face at the most, as an outline to carry a section round. Near the
 * middle it is plain: a floor and a lid have no lines there.
 */
export function staved(far: number): Outline {
	// (An even number of them, one in the middle of each side: there hands take hold.)
	const many = Math.max(4, Math.round((far * Math.PI) / 0.075)) * 2;
	const each = (Math.PI * 2) / many;
	return (inward) => {
		const own = far - inward;
		const deep = inward < far * 0.5 ? LINE[0] : 0;
		const half = LINE[1] / far;
		return Array.from({ length: many }, (_, k) =>
			(
				[
					[0, deep],
					[half, 0],
					[each / 2, 0],
					[each - half, 0],
				] as const
			).map(([on, less]) => {
				const turn = (k - 0.5) * each + on;
				const look = [Math.cos(turn), Math.sin(turn)] as const;
				return {
					at: [look[0] * (own - less), look[1] * (own - less)] as const,
					look,
				};
			}),
		).flat();
	};
}

/** A hoop round a wall that is `far(up)` metres out, its middle `at` metres up. */
export function hooped(
	out: Solid,
	far: (up: number) => number,
	at: number,
	kind: (typeof hoops)[number],
) {
	const [high, thick] = kind === "iron" ? [0.022, 0.0022] : [0.017, 0.0075];
	const [low, top] = [at - high / 2, at + high / 2];
	const round = kind === "iron" ? 0.0008 : 0.006;
	spun(
		out,
		rounds(
			[
				[far(low) - 0.004, low],
				[far(low) + thick, low, round],
				[far(top) + thick, top, round],
				[far(top) - 0.004, top],
			],
			2,
		),
		40,
	);
}
