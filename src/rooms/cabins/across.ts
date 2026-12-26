/** How seats go side by side in a vehicle: blocks of them, the first and the last at a wall, with aisles between. */

export type Block = { many: number; at: number; wide: number };
export type Across = {
	blocks: Block[];
	/** How wide a seat has come to be. */
	each: number;
	aisles: { at: number; wide: number }[];
	/** What had no room, in words: so many seats, or such wide ones. */
	fewer?: string;
	slimmer?: string;
};

/**
 * `free`: metres from wall to wall. `wideOf`: how wide a block of so many is, with seats so wide. Where there is no room
 * the seats become narrower, down to `least`, and then fewer: always out of the largest block, and at last there is one
 * aisle less.
 */
export function across(
	layout: string,
	free: number,
	[wanted, least]: readonly [each: number, least: number],
	aisle: number,
	wideOf: (many: number, each: number) => number,
): Across {
	const many = layout.split("-").map(Number);
	/** What is left beside the aisles. */
	const room = () => free - (many.length - 1) * aisle;
	const taken = (each: number) =>
		many.reduce((sum, own) => sum + (own ? wideOf(own, each) : 0), 0);
	const asked = many.join("-");
	while (taken(least) > room() && (many.length > 2 || Math.max(...many) > 1)) {
		const most = Math.max(...many);
		// (Of single ones those in the middle go, and with them an aisle.)
		if (most === 1) {
			many.splice(1, 1);
			continue;
		}
		// (Of two that are as large the one in the middle keeps its seats.)
		const at =
			many.indexOf(most) === 0 ? many.lastIndexOf(most) : many.indexOf(most);
		many[at] = most - 1;
	}
	const fewer =
		many.join("-") !== asked &&
		`${asked} seats have no room side by side: there are ${many.join("-")}`;
	let each = wanted;
	if (taken(wanted) > room()) {
		let [low, high] = [least, wanted];
		for (let i = 0; i < 24; i++) {
			const half = (low + high) / 2;
			if (taken(half) > room()) high = half;
			else low = half;
		}
		each = low;
	}
	const slimmer =
		wanted - each > 0.005 &&
		`the seats are ${each.toFixed(2)} wide, not ${wanted.toFixed(2)}`;
	const blocks = many.map((own): Block => ({
		many: own,
		wide: wideOf(own, each),
		at: 0,
	}));
	/** All aisles are as wide, whatever is beside them. */
	const between = (free - taken(each)) / (blocks.length - 1);
	let from = -free / 2;
	for (const block of blocks) {
		block.at = from + block.wide / 2;
		from += block.wide + between;
	}
	const aisles = blocks.slice(1).map((next, i) => {
		const before = blocks[i]!;
		const [from, to] = [before.at + before.wide / 2, next.at - next.wide / 2];
		return { at: (from + to) / 2, wide: to - from };
	});
	return {
		blocks,
		each,
		aisles,
		...(fewer && { fewer }),
		...(slimmer && { slimmer }),
	};
}

/** Metres from the middle of a seat in a row: to the front of its arms, to the back of it upright and how much further that is let down; and to the edge of its table. */
const REACH = { arms: 0.17, back: 0.37, leans: 0.28, table: 0.63 } as const;
/**
 * How far seats in rows that are so far apart can be let down, and whether their tables can be out: nothing gets into the
 * arms of the row behind. `pairs`: they face each other by twos, and lean against those behind them.
 */
export function behind(
	pitch: number,
	{ recline, table }: { recline: number; table: "none" | "shut" | "open" },
	told: string[],
	pairs = false,
) {
	const { arms, back, leans, table: edge } = REACH;
	const out = table === "open" && !pairs && pitch >= arms + edge;
	if (table === "open" && !out)
		told.push("there is no room behind the seats for tables that are out");
	const shut = pairs
		? (pitch / 2 - back - 0.01) / leans
		: (pitch - arms - back - 0.02) / leans;
	// (With its table out one leans further only where that clears the knees behind.)
	const most =
		out && pitch < 0.95
			? Math.min(0.5, (pitch - arms - edge) / 0.12)
			: Math.min(1, shut);
	const far = Math.min(recline, Math.max(0, most));
	if (recline - far > 0.01)
		told.push(
			`the backs are let down by ${far.toFixed(2)}, not ${recline.toFixed(2)}: the next row is behind them`,
		);
	return { recline: far, table: table === "open" && !out ? "shut" : table };
}
