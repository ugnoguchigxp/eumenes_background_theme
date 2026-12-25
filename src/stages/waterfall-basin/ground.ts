/** Where the stage lies in the mountains, by a way that goes straight on past a waterfall, and how high one stands there. */
import { createLand } from "../../places/nature/land";
import { PATH_HALF } from "../../places/nature/lies";
import { createRoute } from "../../places/nature/route";

/** The same land in every work: the rocks stand where the shots look past them. */
const SEED = 5;
/** Metres along the way of a wood, of the fall in the middle, and of the wood after it. */
const [BEFORE, FALL] = [90, 90];
const about = {
	view: "mountain",
	side: -1,
	country: { main: "cedars", other: "beeches" },
} as const;
const route = createRoute(
	SEED,
	[
		{ ...about, scene: "woods", dress: "cedars", form: "hollow", long: BEFORE },
		{
			...about,
			scene: "waterfall",
			dress: "slender",
			unique: "greatFall",
			long: FALL,
		},
	],
	undefined,
	true,
);
/** Metres along the way to the middle of the stage, where the brook goes under it; and where in the land that is. */
export const ALONG = BEFORE + FALL / 2;
const { x: MIDDLE_X, z: MIDDLE_Z } = route.at(ALONG);
export const MIDDLE = [MIDDLE_X, MIDDLE_Z] as const;
/** From where it is looked at to the pool nothing grows. */
export const land = createLand(route, {
	x: MIDDLE_X,
	z: MIDDLE_Z - 2,
	round: 13,
});
const plan = land.plan(route.visitAt(ALONG));

/** The ground is drawn as a grid of so many metres, and even between its corners. */
const CELL = 0.5;
const corners = new Map<number, number>();
function cornerAt(i: number, j: number) {
	const key = i * 1e5 + j;
	let own = corners.get(key);
	if (own === undefined)
		corners.set(key, (own = land.height(i * CELL, j * CELL)));
	return own;
}
function drawnAt(x: number, z: number) {
	const [a, b] = [x / CELL, z / CELL];
	const [i, j] = [Math.floor(a), Math.floor(b)];
	const [s, t] = [a - i, b - j];
	const along = (j: number) =>
		cornerAt(i, j) * (1 - s) + cornerAt(i + 1, j) * s;
	return along(j) * (1 - t) + along(j + 1) * t;
}
/** Metres over which one comes down from the path's edge onto what lies beside it. */
const EDGE = 0.4;

/** How high one stands: on the path and the bridge, which are level, or on the ground. */
export function groundAt(x: number, z: number) {
	const off = (Math.abs(z) - PATH_HALF) / EDGE;
	if (off <= 0) return 0;
	const ground = drawnAt(x + MIDDLE_X, z + MIDDLE_Z);
	return off < 1 ? ground * off : ground;
}
/** (This is asked for many times in every picture.) */
const stream = plan.stream!.map(({ x, z, level }) => ({
	down: plan.within(x, z).down,
	level,
}));
/** How high the water stands in the pool and the brook, by how far down from the way it is. */
export function waterAt(_x: number, z: number) {
	const at = stream.find(({ down }) => down >= -z);
	return at?.level ?? Number.NEGATIVE_INFINITY;
}
