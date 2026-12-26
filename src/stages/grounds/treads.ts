/**
 * The prints of those who have gone over snow or sand while one watched. All of them are kept as heights round where they
 * go; which are there hangs on the time alone, for the deeper print stays whichever came first.
 */
import {
	ClampToEdgeWrapping,
	DataTexture,
	DataUtils,
	HalfFloatType,
	LinearFilter,
	RedFormat,
	Vector4,
} from "three";
import { REACH, type Soft, treading } from "../../algorithms/floors";
import type { Tread } from "../../player/drawn";
import type { Shared } from "../open-light";

/** Metres from one height to the next, if so many are enough for all that is gone over; else they lie further apart. */
const [CELL, MOST] = [0.0125, 1024] as const;
/** How far the ground gives way under a foot, in metres: the snow that others have trodden before, and dry sand. */
const DEEP: Record<"snow" | "sand", number> = { snow: 0.03, sand: 0.022 };

/** Where all of them lie: the middle, and how far it is from edge to edge; as if they were in a square. */
function squareOf(steps: readonly Tread[]) {
	const all = [0, 1].map((k) => steps.map(({ at }) => at[k]!));
	const [x, z] = all.map(
		(list) => (Math.min(...list) + Math.max(...list)) / 2,
	) as [number, number];
	const wide = Math.max(
		...all.map((list) => Math.max(...list) - Math.min(...list)),
	);
	return { x, z, wide: wide + 4 * REACH };
}

export function createTreads(shared: Shared) {
	const none = new DataTexture(
		new Uint16Array(1),
		1,
		1,
		RedFormat,
		HalfFloatType,
	);
	none.needsUpdate = true;
	const map = { value: none };
	/** The middle of what the map shows, how wide that is, and whether anybody has gone there. */
	const where = { value: new Vector4(0, 0, 1, 0) };
	Object.assign(shared, { uTreads: map, uTreadsAt: where });
	type Kept = {
		steps: readonly Tread[];
		soft: Soft;
		landed: number;
		field: ReturnType<typeof treading>;
		square: ReturnType<typeof squareOf>;
		cell: number;
		map: DataTexture;
		data: Uint16Array;
	};
	let kept: Kept | undefined;
	function begun(steps: readonly Tread[], soft: "snow" | "sand"): Kept {
		kept?.map.dispose();
		const square = squareOf(steps);
		const many = Math.min(MOST, Math.ceil(square.wide / CELL));
		const cell = square.wide / many;
		const data = new Uint16Array(many * many);
		const map = new DataTexture(data, many, many, RedFormat, HalfFloatType);
		map.wrapS = map.wrapT = ClampToEdgeWrapping;
		map.minFilter = map.magFilter = LinearFilter;
		map.unpackAlignment = 1;
		map.needsUpdate = true;
		const field = treading({ nx: many, nz: many, cell }, soft, DEEP[soft]);
		return { steps, soft, landed: 0, field, square, cell, map, data };
	}
	return {
		/** `steps`: all of a scene, the first first; `landed`: how many of them there are by now. */
		set(steps: readonly Tread[], landed: number, soft: "snow" | "sand") {
			where.value.w = 0;
			if (!landed) return;
			// (Whoever goes back in time has those gone that are yet to come.)
			if (kept?.steps !== steps || kept.soft !== soft || kept.landed > landed)
				kept = begun(steps, soft);
			const { field, square, data } = kept;
			if (kept.landed < landed) {
				for (const { at, turn, left } of steps.slice(kept.landed, landed))
					field.step(
						{ x: at[0] - square.x, z: at[1] - square.z, turn, left },
						(k) => {
							data[k] = DataUtils.toHalfFloat(field.at(k));
						},
					);
				kept.landed = landed;
				kept.map.needsUpdate = true;
			}
			map.value = kept.map;
			where.value.set(square.x, square.z, square.wide, 1);
		},
		dispose() {
			kept?.map.dispose();
			none.dispose();
		},
	};
}
