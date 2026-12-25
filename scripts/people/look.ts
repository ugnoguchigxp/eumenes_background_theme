/**
 * Takes pictures of people to judge them by.
 *   bun scripts/people/look.ts [<sheet>]...      no name: every sheet; a wrong name: the names there are
 * They go to verification-reports/people (not kept by git).
 */
import { join } from "node:path";
import { beards, blends, brows, type Feature, kinds } from "./choices";
import type { Asked } from "./asked";
import { crowd } from "./crowd";
import { examples } from "./examples";
import { oldNames } from "./folk";
import { hairKinds, hats } from "./hair";
import { poses } from "./pose";
import type { Sheet } from "./sheet-page";
import { shoes } from "./shoes";
import { footwear } from "./shoes-kinds";
import { openStudio } from "./studio";
import { garments, patterns } from "./wear-kinds";

const own = {
	contour: "own",
	eyes: "own",
	nose: "own",
	mouth: "own",
	ears: "own",
};
/** Somebody middling in plain clothes: what differs between two of them is what the sheet is of. */
const plain: Asked = {
	seed: 4,
	age: 28,
	blend: "latin",
	variety: 0.35,
	looks: 0.6,
	kinds: own,
	body: {},
	mood: { smile: 0.5 },
	pose: "plain",
	hair: { kind: "short", hat: "none", bald: "none", grey: 0, long: 0, full: 0 },
	wear: {
		top: "tee",
		over: "none",
		bottom: "straight",
		shoes: "sneakers",
		topColour: "#ece9e1",
		bottomColour: "#4b5058",
		overColour: "#6f7251",
		pattern: "plain",
		overPattern: "plain",
		bottomPattern: "plain",
		glasses: "none",
		earrings: "none",
		watch: "none",
		necklace: "none",
		belt: "none",
		tights: "none",
		fit: 0,
	},
	look: {
		skin: 0.3,
		hair: "darkBrown",
		iris: "brown",
		brow: "natural",
		beard: "none",
		tattoo: "none",
		freckles: 0,
	},
};
const face = { turns: [18], view: "face", width: 300, height: 340 } as const;
const body = { turns: [0], view: "body", width: 256, height: 512 } as const;
/** The same person, but for one thing at a time; women's and men's things on whom they are usual for. */
const wearing = (list: { name: string }[], of: (name: string) => Asked) =>
	list.map(({ name }, i): Asked => {
		const more = of(name);
		const bare: Asked = {
			...plain,
			sex: i % 2 ? 0.8 : -0.8,
			seed: 4 + (i % 2),
		};
		return {
			...bare,
			...more,
			hair: { ...plain.hair, kind: i % 2 ? "short" : "bob", ...more.hair },
			wear: { ...plain.wear, ...more.wear },
			look: { ...plain.look, ...more.look },
		};
	});
const sheets: Record<string, Sheet> = {
	// Three lots of people of whom nothing was asked.
	...Object.fromEntries(
		[2026, 31, 88].map((seed, i) => [
			`lineup-${i + 1}`,
			{ ...body, people: crowd(seed, 24), columns: 8 },
		]),
	),
	crowd: {
		...body,
		people: crowd(7, 100),
		width: 128,
		height: 256,
		columns: 20,
	},
	...Object.fromEntries(
		[0, 1, 2].map((i) => [
			`examples-${i + 1}`,
			{
				...body,
				people: examples.slice(i * 12, i * 12 + 12).map(({ asked }) => asked),
				columns: 6,
			},
		]),
	),
	// Of whom one old garment was asked, and nothing else but who they are.
	folk: {
		...body,
		people: Object.entries(oldNames).flatMap(([slot, names]) =>
			names.flatMap((name, i) =>
				[72, 24].map((age, k) => ({
					seed: 3 + i * 2 + k,
					sex: (i + k) % 2 ? 1 : -1,
					age,
					wear: { [slot]: name },
				})),
			),
		),
		columns: 6,
	},
	faces: {
		...face,
		people: crowd(5, 24).map((one, i) => ({
			...one,
			age: 20 + ((i * 7) % 21),
		})),
		columns: 8,
	},
	hair: {
		...face,
		view: "hair",
		turns: [25, 150],
		people: wearing(
			hairKinds.filter(({ name }) => name !== "buzz"),
			(kind) => ({ hair: { kind } }),
		).map((one, i) => {
			const kind = hairKinds[i + 1]!;
			return { ...one, sex: kind.women > kind.men ? -0.8 : 0.8 };
		}),
		width: 240,
		height: 260,
		columns: 10,
	},
	hats: {
		...face,
		view: "hair",
		people: [
			...wearing(hats, (hat) => ({ hair: { hat, hatColour: "#6d4a50" } })),
			...(["receding", "crown", "horseshoe"] as const).map((bald): Asked => ({
				...plain,
				sex: 0.9,
				age: 55,
				hair: { ...plain.hair, bald },
			})),
		],
		columns: 4,
	},
	tops: {
		...body,
		people: wearing(garments.top.slice(1), (top) => ({
			wear: { top, topColour: "#8a5a50" },
		})),
		columns: 6,
	},
	overs: {
		...body,
		people: wearing(garments.over.slice(1), (over) => ({ wear: { over } })),
		columns: 6,
	},
	bottoms: {
		...body,
		people: wearing(garments.bottom.slice(1), (bottom) => ({
			wear: { bottom },
		})),
		columns: 7,
	},
	patterns: {
		...body,
		view: "bust",
		people: wearing(patterns, (pattern) => ({
			wear: { top: "shirt", pattern, topColour: "#4c658c" },
		})),
		height: 280,
		columns: 5,
	},
	shoes: {
		...face,
		view: "feet",
		turns: [35],
		// Each in its own colours, and nothing hanging over them.
		people: wearing(shoes.slice(1), (shoes) => {
			const { colours, trims } = footwear.find((it) => it.name === shoes)!;
			return {
				wear: {
					shoes,
					bottom: "shorts",
					shoeColour: colours[0],
					trimColour: trims[0],
				},
			};
		}),
		height: 260,
		columns: 5,
	},
	moods: {
		...face,
		people: [
			{},
			{ smile: 0.8 },
			{ laugh: 0.9 },
			{ browsUp: 1 },
			{ browsDown: 1 },
			{ squint: 0.9, smile: 0.5 },
			{ pout: 1 },
			{ blinkLeft: 1, blinkRight: 1 },
		].flatMap((mood) => [
			{ ...plain, sex: -0.9, mood, hair: { ...plain.hair, kind: "bob" } },
			{ ...plain, sex: 0.9, seed: 9, mood },
		]),
		columns: 8,
	},
	poses: {
		...body,
		turns: [0, 70],
		people: Object.keys(poses).map((pose) => ({ ...plain, sex: 0.8, pose })),
		columns: 6,
	},
	walk: {
		...body,
		turns: [90],
		people: [{ ...plain, sex: -0.8 }],
		motion: "walk",
		seconds: Array.from({ length: 8 }, (_, i) => (i * 1.1) / 8),
		columns: 8,
	},
	origins: {
		...face,
		people: ([-1, 1] as const).flatMap((sex) =>
			blends.map(({ name }, i) => ({
				seed: 30 + i,
				sex,
				age: 28,
				blend: name,
				variety: 0.4,
				kinds: own,
				hair: { hat: "none" },
				look: { beard: "none", brow: "natural", freckles: 0 },
			})),
		),
		columns: blends.length,
		width: 220,
		height: 260,
	},
	sexes: {
		...face,
		people: [-1, -0.5, 0, 0.5, 1].flatMap((sex) => [
			{ ...plain, sex, age: 27 },
		]),
		turns: [18, 80],
		columns: 5,
	},
	ages: {
		...face,
		people: [20, 32, 45, 58, 72].flatMap((age) => [
			{ ...plain, sex: 1, age },
			{ ...plain, seed: 9, sex: -1, age },
		]),
		columns: 5,
	},
	brows: {
		...face,
		people: brows.map(({ name }) => ({
			...plain,
			sex: 0.2,
			age: 25,
			look: {
				...plain.look,
				brow: name,
				browUp: 0,
				browThick: 0,
				browTilt: 0,
				browApart: 0,
				browDark: 0.9,
			},
		})),
		columns: 5,
	},
	beards: {
		...face,
		people: beards.map(({ name }) => ({
			...plain,
			sex: 1,
			age: 34,
			look: { ...plain.look, beard: name, beardDark: 0.9 },
		})),
		columns: 8,
	},
	bodies: {
		people: [
			{ sex: -1 },
			{ sex: 1 },
			{
				sex: 1,
				body: {
					height: 1.6,
					muscle: 1.6,
					shoulderWidth: 1.4,
					chestDepth: 1,
					armThickness: 1.6,
				},
			},
			{ sex: -1, body: { height: 1.4, legLength: 1.2, weight: -1 } },
			{ sex: 1, body: { weight: 2.2 } },
			{ sex: -1, body: { weight: 1.8, bust: 1 } },
			{ sex: -1, body: { height: -2, headSize: 1 } },
			{ sex: 1, body: { belly: 2.6, legLength: -1 } },
			{ sex: 1, body: { height: 2.2, weight: -1.6, neckLong: 1 } },
		].map((own) => ({ ...plain, age: 30, variety: 0, ...own })),
		turns: [0, 90],
		view: "body",
		width: 230,
		height: 440,
		columns: 9,
	},
	...Object.fromEntries(
		(Object.keys(kinds) as Feature[]).map((feature) => [
			feature,
			{
				...face,
				turns: feature === "ears" ? [55] : feature === "nose" ? [-32] : [18],
				people: kinds[feature].map(({ name }) => ({
					...plain,
					sex: 0,
					age: 25,
					kinds: { ...plain.kinds, [feature]: name },
				})),
				columns: 7,
			},
		]),
	),
};
const asked = process.argv.slice(2);
const names = asked.length ? asked : Object.keys(sheets);
const studio = await openStudio();
try {
	for (const name of names) {
		const sheet = sheets[name];
		if (!sheet) throw new Error(`no sheet ${name}: ${Object.keys(sheets)}`);
		const to = join(
			import.meta.dir,
			`../../verification-reports/people/${name}.webp`,
		);
		await studio.draw(sheet, to);
		console.log(to);
	}
} finally {
	await studio.close();
}
