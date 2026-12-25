/** What the walker (./walker.ts) has to know of the road gone along; `s` is metres along it. */
export type Way = {
	/** Has the road laid as far as `s`. */
	extend(s: number): void;
	/** Its middle there: which way it heads (from +x towards +z), how it turns to a metre (right positive) and rises. */
	at(s: number): {
		x: number;
		y: number;
		z: number;
		heading: number;
		curve: number;
		grade: number;
	};
	/** Metres right of the road's middle that one keeps to. */
	keepAt(s: number): number;
	/** How far ahead the eyes rest, who would look `usual` metres on, and how far right of the middle. */
	aheadAt(s: number, usual: number): number;
	aimAt(s: number): number;
	/** How fast one goes there, of one's usual pace: slower on stairs. As usual, if left out. */
	slowAt?(s: number): number;
	/** Radians that the eyes are lifted there above what they rest on. */
	liftAt(s: number): number;
	/** Radians that one turns at most to look at a view. */
	turn: number;
	/** 0 to 1: how open the view is from `eye` towards `angle` (from +x towards +z). */
	opennessAt(
		s: number,
		eye: readonly [number, number, number],
		angle: number,
	): number;
	/** 0 to 1: how much one likes to look round there. */
	moodAt(s: number): number;
	/** What draws the eyes there, if there is something: a place in the world. */
	sightAt?(s: number): readonly [number, number, number] | undefined;
};
