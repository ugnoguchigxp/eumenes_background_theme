/** A view all round a place. Only positions, sizes and kinds, in metres from the middle of the place. */
import { randomOf } from "./random";
import { type Asked, type Values, understood } from "./values";

export const outsideValues = {
	outside: {
		means:
			"The view through all the windows. Plain keeps the original view. Yard is a lawn with a fence, garden has clipped trees, a path and stone lanterns.",
		of: [
			"plain",
			"mountains",
			"space",
			"city",
			"houses",
			"towers",
			"shops",
			"forest",
			"pond",
			"sea",
			"yard",
			"garden",
		],
		usual: "plain",
	},
	farView: {
		means: "What lies beyond the view on earth. Auto goes with the view.",
		of: ["auto", "sky", "mountains", "forest", "city"],
		usual: "auto",
	},
	season: {
		means:
			"Season outside. Auto is spring except in snow, when it is winter. Space has no seasons or weather.",
		of: ["auto", "spring", "summer", "autumn", "winter"],
		usual: "auto",
	},
	outsideTurn: {
		means: "Turn the view to the right, in degrees.",
		least: -180,
		most: 180,
		usual: 0,
	},
	outsideHeight: {
		means: "Metres higher than usual to look from, as from an upper floor.",
		least: 0,
		most: 60,
		usual: 0,
	},
	outsideSeed: {
		means: "Another arrangement of just the view.",
		least: 0,
		most: 9999,
		whole: true,
		usual: 1,
	},
} as const satisfies Values;

export type Outside = Asked<typeof outsideValues>;

/** Keep the room values intact (even mistakes, for the room to point out). */
export function apartFromRoom<T>(asked: Readonly<Record<string, T>>) {
	const room: Record<string, T> = {};
	const outside: Record<string, T> = {};
	for (const [key, value] of Object.entries(asked))
		(Object.hasOwn(outsideValues, key) ? outside : room)[key] = value;
	return { room, outside };
}

const defaults = understood(outsideValues, {});
/** Nothing to draw in addition to the old sky when all choices are left alone. */
export function chosenOutside(asked: Readonly<Record<string, unknown>>) {
	const got = understood(outsideValues, asked);
	return (Object.keys(got) as (keyof Outside)[]).some(
		(key) => got[key] !== defaults[key],
	)
		? got
		: undefined;
}

type Kind =
	| "tree"
	| "pine"
	| "shrub"
	| "bed"
	| "fence"
	| "lantern"
	| "stone"
	| "house"
	| "shop"
	| "block"
	| "tower"
	| "bank";
export type Site = {
	kind: Kind;
	x: number;
	z: number;
	/** Radians round +y, the front faces the viewer. */
	yaw: number;
	wide: number;
	high: number;
	deep: number;
	seed: number;
};
const beyond: Partial<Record<Outside["outside"], Outside["farView"]>> = {
	houses: "forest",
	shops: "city",
	city: "city",
	towers: "city",
	forest: "forest",
	pond: "mountains",
	yard: "forest",
	garden: "mountains",
	plain: "forest",
};

/** Extra width and depth allowed for eaves, ledges and shop steps. */
const overhang: Partial<Record<Kind, readonly [number, number]>> = {
	house: [1.05, 1.56],
	shop: [0.3, 4.4],
	tower: [0.45, 0.25],
	block: [0.22, 0.22],
};

/** The room stands within clear metres. Each row has a fixed number of plots, joined across the last to the first. */
export function planOutside(
	{
		outside,
		outsideTurn,
		outsideHeight,
		farView,
		clear,
	}: Outside & { clear: number },
	seed: number,
) {
	const turn = (-outsideTurn * Math.PI) / 180;
	const far =
		outside === "space"
			? "sky"
			: farView === "auto"
				? (beyond[outside] ?? "sky")
				: farView;
	const level =
		outsideHeight +
		(outside === "towers"
			? 35
			: outside === "city"
				? 13
				: outside === "houses"
					? 4.5
					: outside === "mountains"
						? 1.7
						: 0);
	const sites: Site[] = [];
	const near = Math.max(8, clear + 3);
	function row(
		kind: Kind,
		radius: number,
		count: number,
		width: number,
		height: number,
		depth: number,
		vary: number,
		offset = 0,
	) {
		const random = randomOf(seed, radius * 100, count, offset * 100);
		const step = (2 * Math.PI) / count;
		for (let i = 0; i < count; i++) {
			const centre = (i + offset) * step;
			const angle = centre + (random() - 0.5) * vary * 0.64 * step;
			const distance = radius + (random() - 0.5) * depth * vary;
			// Houses on a street share a bearing. Vary the blocks, keeping a lane open in front.
			const yaw =
				angle +
				(kind === "house"
					? Math.sin(angle * 3) * 0.14 + 0.29
					: kind === "tower" || kind === "block"
						? 0.4 + 0.22 * Math.sin(angle * 6)
						: 0);
			const changed = (n: number) => n * (1 + (2 * random() - 1) * vary);
			const wide = changed(width);
			const high = changed(height);
			const deep = changed(depth);
			const extra = overhang[kind];
			// Project each building onto the normal to each side of its plot. Even on a bend,
			// the eaves of one house and the next must remain on their own sides.
			let scale = 1;
			if (extra) {
				for (const edge of [centre - step / 2, centre + step / 2]) {
					const room = 2 * distance * Math.sin(Math.abs(edge - angle));
					const across = Math.abs(Math.cos(yaw - edge));
					const along = Math.abs(Math.sin(yaw - edge));
					scale = Math.min(
						scale,
						(room - extra[0] * across - extra[1] * along) /
							(wide * across + deep * along),
					);
				}
			}
			sites.push({
				kind,
				x: -Math.sin(angle) * distance,
				z: -Math.cos(angle) * distance,
				yaw,
				wide: wide * scale,
				high,
				deep: deep * scale,
				seed: Math.floor(random() * 1e8),
			});
		}
	}
	const grove = (at: number, count: number, tall: number) => {
		row("tree", at, count, tall * 0.66, tall, tall * 0.55, 0.36, 0.43);
		row(
			"pine",
			at + 3,
			Math.ceil(count * 0.54),
			tall * 0.42,
			tall * 1.26,
			tall * 0.42,
			0.3,
			0.24,
		);
	};
	if (far === "forest")
		grove(outside === "city" || outside === "towers" ? 110 : 76, 96, 8);
	if (far === "city") {
		row("tower", 147, 49, 8.5, 26, 7, 0.46, 0.38);
		row("block", 126, 50, 9, 15, 8, 0.31);
	}
	switch (outside) {
		case "mountains":
			row("pine", 64, 166, 3.2, 3.7, 3.2, 0.37);
			row("shrub", 55, 87, 5, 1.8, 4, 0.47);
			break;
		case "towers":
			row("tower", 84, 18, 12, 45, 13, 0.33, 0.19);
			row("tower", 43, 10, 14, 51, 13, 0.25, 0.32);
			break;
		case "city":
			row("block", 78, 26, 10, 18, 9, 0.29, 0.5);
			row("block", 40, 15, 8.2, 11, 7, 0.29, 0.08);
			break;
		case "houses":
			row("house", 45, 27, 6.7, 5.7, 6, 0.15, 0.55);
			row("house", 27, 16, 6.5, 5, 6, 0.14, 0.23);
			row("tree", 35, 19, 4.5, 6.3, 4.5, 0.29, 0.6);
			row("shrub", 20, 35, 3.5, 1.9, 1.4, 0.36);
			row("fence", 19, 36, 3.35, 1.3, 0.2, 0);
			row("tree", 17, 11, 3.3, 4.8, 3, 0.32, 0.35);
			break;
		case "shops":
			row("shop", 26, 21, 5.8, 6.5, 5, 0.064, 0.42);
			row("tree", 17, 8, 2.8, 4.7, 2.7, 0.18, 0.5);
			break;
		case "forest":
			grove(40, 61, 11);
			row("shrub", 28, 51, 5, 3, 4, 0.45);
			grove(22, 32, 8);
			grove(near + 2.6, 12, 6);
			row("shrub", near, 26, 2.3, 1, 1.8, 0.5);
			break;
		case "pond":
			row("bank", 42, 42, 7.8, 0.55, 5, 0.18);
			row("shrub", 43, 77, 4.7, 1.55, 3, 0.45);
			grove(49, 68, 5.7);
			break;
		case "plain":
			row("shrub", 19, 54, 3.3, 1.5, 2.5, 0.32);
			break;
		case "yard":
			row("fence", 18, 36, 3.18, 1.16, 0.12, 0);
			row("tree", 22, 14, 4, 4.3, 4, 0.28, -0.32);
			row("bed", 15, 28, 2.9, 0.48, 1.4, 0.21);
			break;
		case "garden":
			row("shrub", 32, 44, 5.6, 2.3, 3, 0.27, 0.49);
			row("tree", 26, 15, 5, 4.7, 5, 0.22, 0.26);
			row("pine", 21, 7, 4, 4.6, 4, 0.23, 0.4);
			row("shrub", 17, 28, 3.7, 1.1, 2.7, 0.38, 0.5);
			row("stone", near + 1.9, 23, 1.3, 0.64, 1, 0.46, 0.6);
			row("lantern", near + 0.48, 6, 0.8, 1.67, 0.8, 0.04, -0.065);
			break;
	}
	return { sites, turn, level, far, seed, outside };
}
export type OutsidePlan = ReturnType<typeof planOutside>;
