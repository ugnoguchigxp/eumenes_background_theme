/** What moves of a wagon as it goes: its wheels turn, two goats leap along before it, and what they draw it by goes with them. By the metres that it has gone, and has left, alone. */
import { Group, Matrix4 } from "three";
import { sub, type V } from "../../algorithms/vector";
import { drawnTeam, type TeamDrawn } from "../goats";

export type Rolls = {
	/** The line along x about which they turn, and metres from it to the ground. */
	wheels: { axle: V; round: number };
	/** Where the two that draw it stand, the middle of what lies on the withers of both, and where the pole to it is hung. */
	team: { at: readonly [V, V]; yoke: V; pole: V };
};
/** The parts of a file that move so. */
const parts = ["wheels", "pole", "yoke"] as const;
type Part = (typeof parts)[number];
export const isRolling = (name: string) =>
	(parts as readonly string[]).includes(name);

export type Rolling = {
	object: Group;
	groups: Readonly<Record<Part, Group>>;
	ready: Promise<void>;
	/** `second`: what the two do as they stand goes by that. */
	set(gone: number, left?: number, second?: number): void;
	dispose(): void;
};
/** `middle`: where the middle of the whole is in its file. */
export function rolling(
	{ wheels: { axle, round }, team: { at, yoke, pole } }: Rolls,
	middle: V,
	team: TeamDrawn = drawnTeam({ at }),
): Rolling {
	const object = new Group();
	team.object.position.set(-middle[0], -middle[1], -middle[2]);
	object.add(team.object);
	const groups = Object.fromEntries(
		parts.map((name) => {
			const group = new Group();
			group.matrixAutoUpdate = false;
			object.add(group);
			return [name, group];
		}),
	) as Record<Part, Group>;
	const show = (name: Part, matrix: Matrix4) => {
		groups[name].matrix.copy(matrix);
		groups[name].matrixWorldNeedsUpdate = true;
	};
	/** Turned about a place, and gone on from there. */
	const about = (at: V, turn: Matrix4, on: V = [0, 0, 0]) => {
		const [x, y, z] = sub(at, middle);
		return turn
			.setPosition(x + on[0], y + on[1], z + on[2])
			.multiply(new Matrix4().makeTranslation(-x, -y, -z));
	};
	const [, high, far] = sub(yoke, pole);
	const wide = at[1][0] - at[0][0];
	const set = (gone: number, left = Infinity, second = 0) => {
		show("wheels", about(axle, new Matrix4().makeRotationX(gone / round)));
		const [one, other] = team.set(gone, left, second) as [
			readonly [number, number],
			readonly [number, number],
		];
		// It lies on both: aslant where one is up and the other down, or the one before the other.
		const up = (one[0] + other[0]) / 2;
		const on = (one[1] + other[1]) / 2;
		const lies = new Matrix4()
			.makeRotationY(Math.atan2(one[1] - other[1], wide))
			.multiply(
				new Matrix4().makeRotationZ(Math.atan2(other[0] - one[0], wide)),
			);
		show("yoke", about(yoke, lies, [0, up, on]));
		const turns = Math.atan2(high, far) - Math.atan2(high + up, far + on);
		show("pole", about(pole, new Matrix4().makeRotationX(turns)));
	};
	set(0, 0);
	return { object, groups, ready: team.ready, set, dispose: team.dispose };
}
