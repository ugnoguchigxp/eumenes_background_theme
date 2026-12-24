import { rake } from "./kinds";

/**
 * The light on raked sand as one sees it. A furrow runs on the same for metres, so what of it is seen and what lies in
 * the sun hang only on two slopes, both taken square across it: how steeply one looks down, and how the sun stands.
 * Both are worked out here once for every pair, as a wave from ridge to ridge: from afar, where many furrows lie in
 * one pixel, its finer parts fade away and leave the mean of just what one would see. Neither an eye that moves nor a
 * sun that does has it worked out again.
 */

/** Steps of the sun's slope and of the eye's, and waves to a furrow. */
export const table = { suns: 48, looks: 32, waves: 6 } as const;
/** Places looked at from one ridge to the next. */
const PLACES = 320;
const TURN = Math.PI * 2;
const STEEP = (rake.deep * Math.PI) / rake.apart;

/**
 * Metres below the ridges, `phase` furrows on from one. A tooth leaves a round trough, and between two of those the
 * sand stands in a ridge. Its grains are some millimetres wide, so that is not sharp: `RIDGE`, how nearly it is. (With
 * a sharp one, too, each slope would be as light all over, and by a low sun aslant one would not tell the furrows apart.)
 */
const RIDGE = 0.25;
export const height = (phase: number) =>
	-rake.deep *
	(RIDGE * Math.abs(Math.sin(Math.PI * phase)) +
		(1 - RIDGE) * (0.5 - 0.5 * Math.cos(TURN * phase)));
const slope = (phase: number) =>
	-STEEP *
	(RIDGE * Math.cos(Math.PI * (phase - Math.floor(phase))) +
		(1 - RIDGE) * Math.sin(TURN * phase));

/** The eye's slope, down for along, at a share of the table, and the sun's, along for up; the shaders have the same (./glsl.ts). */
export const lookAt = (share: number) =>
	(0.5 * share) / Math.max(1e-3, 1 - share);
export const sunAt = (share: number) => {
	const x = share * 2 - 1;
	return (1.5 * x) / Math.max(1e-2, 1 - Math.abs(x));
};

/** Where one sees the sand, looking down so steeply through the ridges' level at `phase`. */
export function seenAt(phase: number, look: number) {
	const step = 1 / 128;
	const below = (far: number) => -look * rake.apart * far - height(phase + far);
	let far = 0;
	if (below(0) <= 0) return phase;
	while (below(far + step) > 0) far += step;
	let [low, high] = [far, far + step];
	for (let i = 0; i < 12; i++) {
		const middle = (low + high) / 2;
		if (below(middle) > 0) low = middle;
		else high = middle;
	}
	return phase + high;
}

/**
 * How light the sand itself is there, for its mean: the ridges are dry and bleached, and between them lie its dark
 * grains and the damp. With the sun behind one that is nearly all that tells them apart.
 */
export const paleOn = (phase: number) =>
	1 + 0.3 * Math.cos(TURN * phase) + 0.05 * Math.cos(2 * TURN * phase);

/** How much sun falls there, for what falls on level sand: none where a ridge stands before it. */
export function sunOn(phase: number, sun: number) {
	const way = Math.sign(sun);
	const rise = rake.apart / Math.max(1e-4, Math.abs(sun));
	const own = height(phase);
	for (let far = 1 / 128; far < 1.5 && own + rise * far < 0; far += 1 / 128)
		if (height(phase + way * far) > own + rise * far + 1e-6) return 0;
	const s = slope(phase);
	return Math.max(0, 1 - s * sun) / Math.hypot(1, s);
}

/** How much of the sky one sees from there between the ridges, and by what the sand beside throws back. */
export function skyOn(phase: number) {
	const own = height(phase);
	const horizon = (way: number) => {
		let most = 0;
		for (let far = 1 / 48; far < 1; far += 1 / 48)
			most = Math.max(
				most,
				(height(phase + way * far) - own) / (far * rake.apart),
			);
		return 1 / Math.hypot(1, most);
	};
	const open = (horizon(1) + horizon(-1)) / 2;
	return open + (1 - open) * 0.45;
}

/** Keeps the sum of a few waves from swinging past a shadow's edge. */
const calmed = (wave: number) => {
	const x = (Math.PI * wave) / (table.waves + 1);
	return Math.sin(x) / x;
};
/** The mean of `values` over a furrow, and its waves: cosines, then sines. */
function wavesOf(values: readonly number[]) {
	const share = (of: (angle: number) => number) =>
		values.reduce((sum, v, i) => sum + v * of((TURN * i) / values.length), 0) /
		values.length;
	const each = Array.from({ length: table.waves }, (_, k) => k + 1);
	return {
		mean: share(() => 1),
		cosines: each.map((k) => 2 * calmed(k) * share((a) => Math.cos(a * k))),
		sines: each.map((k) => 2 * calmed(k) * share((a) => Math.sin(a * k))),
	};
}

/** The sheets of the table. */
export const SHEETS = 4;
let made: Float32Array | undefined;
/**
 * The table, by how light the sand is besides, as four sheets of four numbers, `suns` across and `looks` down: the mean
 * of the sun and of the sky, and the sky's first wave; the sun's first four cosines, its first four sines, and of both
 * the last two. It is the same for all courts, and worked out once.
 */
export const furrowTable = () => (made ??= workedOut());
function workedOut() {
	const { suns, looks } = table;
	const sheet = suns * looks * 4;
	const data = new Float32Array(sheet * SHEETS);
	// (Sunlight between the places looked at is taken from the nearest.)
	const FINER = 480;
	const lit = Array.from({ length: suns }, (_, i) => {
		const sun = sunAt((i + 0.5) / suns);
		return Array.from(
			{ length: FINER },
			(_, k) => sunOn(k / FINER, sun) * paleOn(k / FINER),
		);
	});
	const skies = Array.from(
		{ length: FINER },
		(_, k) => skyOn(k / FINER) * paleOn(k / FINER),
	);
	for (let j = 0; j < looks; j++) {
		const look = lookAt((j + 0.5) / looks);
		const seen = Array.from({ length: PLACES }, (_, k) => {
			const phase = seenAt(k / PLACES, look);
			return Math.round((phase - Math.floor(phase)) * FINER) % FINER;
		});
		const sky = wavesOf(seen.map((k) => skies[k]!));
		for (let i = 0; i < suns; i++) {
			const sun = wavesOf(seen.map((k) => lit[i]![k]!));
			const at = (j * suns + i) * 4;
			data.set([sun.mean, sky.mean, sky.cosines[0]!, sky.sines[0]!], at);
			data.set(sun.cosines.slice(0, 4), sheet + at);
			data.set(sun.sines.slice(0, 4), sheet * 2 + at);
			data.set(
				[...sun.cosines.slice(4), ...sun.sines.slice(4)],
				sheet * 3 + at,
			);
		}
	}
	return data;
}
