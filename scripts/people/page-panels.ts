/** What each of the page's nine panels holds. */
import { type Asked, type Person, settled, shared } from "./asked";
import {
	frames,
	metals,
	beards,
	blends,
	brows,
	type Feature,
	hairs,
	irises,
	kinds,
	type Origin,
	origins,
	skins,
	tattoos,
} from "./choices";
import {
	bodyDials,
	faceDials,
	hairDials,
	lookDials,
	moodDials,
	type Range,
	jewelDials,
	patternDials,
	wearDials,
} from "./dials";
import { worlds } from "./costumes";
import { examples } from "./examples";
import { hairKinds, hats } from "./hair";
import { baldness } from "./hairline";
import type { Outfit } from "./outfit";
import { group, heading, type widgets } from "./page-ui";
import { skinOf } from "./paint";
import { poses } from "./pose";
import type { View } from "./scene";
import { closet } from "./understood";
import { cloths } from "./wear-kind";
import { garments } from "./wear-kinds";

type Named = readonly { name: string; label: string }[];
export interface Desk {
	ui: ReturnType<typeof widgets>;
	/** The person who is here now: panels change them in place. */
	now: () => Person;
	/** Somebody else is put in their stead. */
	put: (person: Person) => void;
}

const colourNames: Record<string, string> = {
	topColour: "上",
	overColour: "羽織り",
	bottomColour: "下",
	shoeColour: "靴",
	trimColour: "飾り",
	patternColour: "柄",
	blocksColour: "切り替え",
	overBlocksColour: "切り替え",
	shouldersColour: "肩の布",
	waistColour: "腰の布",
	slungColour: "かばんと帯",
	glovesColour: "手袋",
	frameColour: "縁",
	jewelColour: "金具",
};
const bald: Record<(typeof baldness)[number], string> = {
	none: "なし",
	receding: "生え際から",
	crown: "頭頂部",
	horseshoe: "左右だけ残る",
};
const moods: { label: string; mood: Person["mood"] }[] = [
	{ label: "ふつう", mood: {} },
	{ label: "ほほえむ", mood: { smile: 0.75 } },
	{ label: "笑う", mood: { laugh: 0.9, squint: 0.3 } },
	{ label: "にやり", mood: { smile: 0.6, squint: 0.7, browsDown: 0.3 } },
	{ label: "驚く", mood: { browsUp: 1, pout: 0.3 } },
	{ label: "怒る", mood: { browsDown: 1, squint: 0.4 } },
	{ label: "困る", mood: { browsUp: 0.5, pout: 0.5, squint: 0.3 } },
	{ label: "むくれる", mood: { pout: 0.9, browsDown: 0.4 } },
	{ label: "目を閉じる", mood: { blinkLeft: 1, blinkRight: 1, smile: 0.4 } },
	{ label: "片目を閉じる", mood: { blinkLeft: 1, smile: 0.8 } },
];
const builds: { label: string; body: Person["body"] }[] = [
	{ label: "ふつう", body: {} },
	{ label: "細い", body: { weight: -1.8, muscle: -0.2 } },
	{ label: "ふくよか", body: { weight: 1.4 } },
	{ label: "大柄", body: { weight: 2.6, height: 0.6 } },
	{ label: "引きしまる", body: { weight: -0.3, muscle: 0.9 } },
	{
		label: "がっしり",
		body: { weight: 0.8, muscle: 1.7, shoulderWidth: 0.8, height: 0.5 },
	},
	{ label: "背が高い", body: { height: 1.8, weight: -0.4 } },
	{ label: "小柄", body: { height: -1.8 } },
];

export function panels({ ui, now, put }: Desk): Record<string, Node[]> {
	const { range, ranges, dials, pictures, colours } = ui;
	const changedBy = (change: (one: Person) => void) => () => {
		const one = structuredClone(now());
		change(one);
		return one;
	};
	/** Each of a list as it would be on the person who is here. */
	const each = (
		list: Named,
		view: View,
		angle: number,
		get: (one: Person) => string,
		set: (one: Person, to: string) => void,
		size?: [number, number],
	) =>
		pictures(
			list.map(({ name, label }) => ({
				value: name,
				label,
				it: {
					person: changedBy((one) => {
						set(one, name);
					}),
					view,
					angle,
				},
			})),
			() => get(now()),
			(to) => {
				set(now(), to);
			},
			size,
		);
	const kind = (feature: Feature, view: View, angle: number) =>
		each(
			kinds[feature],
			view,
			angle,
			(one) => one.kinds[feature],
			(one, to) => {
				one.kinds[feature] = to;
			},
		);
	const look = () => now().look;
	const lookRows = (title: string) => ranges(lookDials[title]!, look);
	const only = (title: string, ...names: string[]): Range[] =>
		lookDials[title]!.filter(([name]) => names.includes(name));
	const fine = (...titles: string[]) =>
		titles.map((title) =>
			group(
				`細かく：${title}`,
				false,
				...dials(faceDials[title]!, () => now().face),
			),
		);
	const tones = (
		of: Record<string, readonly [string, string]>,
		name: "hair" | "iris",
	) =>
		colours(
			Object.entries(of).map(([value, [label, colour]]) => ({
				value,
				label,
				colour,
			})),
			() => look()[name],
			(to) => {
				Object.assign(look(), { [name]: to });
			},
		);

	const total = () =>
		Object.values(now().origin).reduce((a, b) => a + (b ?? 0), 0) || 1;
	const blended = (one: Person, blend: string) => {
		const { seed, sex, age } = one;
		const { origin, look } = settled({ seed, sex, age, blend });
		one.origin = origin;
		const { skin, warmth, hair, iris, fold, freckles } = look;
		Object.assign(one.look, { skin, warmth, hair, iris, fold, freckles });
	};
	const ready = examples.map(({ asked }) => settled(asked));
	const whole = [
		heading("人を選ぶ"),
		pictures(
			ready.map((person, i) => ({
				value: String(i),
				label: examples[i]!.label,
				it: { person: () => person, view: "bust" as const, angle: 0.25 },
			})),
			() => undefined,
			(to) => {
				put(structuredClone(ready[Number(to)]!));
			},
		),
		heading("系統"),
		each(
			blends,
			"face",
			0.3,
			({ origin }) =>
				blends.find(({ of }) =>
					(Object.keys(origins) as Origin[]).every(
						(name) => (of[name] ?? 0) === (origin[name] ?? 0),
					),
				)?.name ?? "",
			blended,
		),
		range(
			"性別（女←→男）",
			[-1, 1],
			() => now().sex,
			(to) => {
				now().sex = to;
			},
		),
		range(
			"年齢",
			[18, 85],
			() => now().age,
			(to) => {
				now().age = Math.round(to);
			},
		),
		...(
			[
				["looks", "顔立ちの整い", 1],
				["drawn", "絵らしさ", 1],
				["variety", "個性の強さ", 1.6],
			] as const
		).map(([name, label, high]) =>
			range(
				label,
				[0, high],
				() => now()[name],
				(to) => {
					now()[name] = to;
				},
			),
		),
		heading("肌"),
		colours(
			skins.map((_, i) => {
				const value = i / (skins.length - 1);
				return {
					value: value.toFixed(3),
					label: `肌の色 ${i + 1}`,
					colour: `#${skinOf(value, 0).getHexString()}`,
				};
			}),
			() => look().skin.toFixed(3),
			(to) => {
				look().skin = Number(to);
			},
		),
		...lookRows("肌"),
		group(
			"入れ墨",
			false,
			each(
				tattoos,
				"body",
				0.1,
				(one) => one.look.tattoo,
				(one, to) => {
					one.look.tattoo = to;
				},
				[84, 150],
			),
		),
		group(
			"系統を混ぜる",
			false,
			...(Object.keys(origins) as Origin[]).map((name) =>
				range(
					origins[name].label,
					[0, 1],
					() => (now().origin[name] ?? 0) / total(),
					(to) => {
						now().origin = shared(now().origin, name, to);
					},
				),
			),
		),
	];

	const garment = (
		name: keyof typeof closet,
		angle = 0.3,
		view: View = "body",
	) =>
		each(
			closet[name],
			view,
			angle,
			(one) => one.wear[name],
			(one, to) => {
				one.wear[name] = to;
				if (name !== "top") return;
				// A dress is worn by itself; anything else wants something below.
				if (garments.top.find((it) => it.name === to)?.dress)
					one.wear.bottom = "none";
				else if (one.wear.bottom === "none") one.wear.bottom = "straight";
			},
			view === "body"
				? [84, 150]
				: view === "upper" || view === "lower"
					? [84, 118]
					: undefined,
		);
	const dyes = cloths.map(({ label, colour }) => ({
		value: colour,
		label,
		colour,
	}));
	const shades = (
		name: keyof Outfit & `${string}Colour`,
		list: readonly string[],
	) =>
		coloured(
			name,
			[...new Set(list)].map((colour, i) => ({
				value: colour,
				label: `${colourNames[name]}の色${i + 1}`,
				colour,
			})),
		);
	const cloth = (name: keyof Outfit & `${string}Colour`) =>
		coloured(name, dyes);
	const coloured = (
		name: keyof Outfit & `${string}Colour`,
		list: Parameters<typeof colours>[0],
	) => [
		heading(`${colourNames[name]}の色`),
		colours(
			list,
			() => now().wear[name],
			(to) => {
				now().wear[name] = to;
			},
		),
	];
	const outfits = Array.from({ length: 12 }, (_, i) => 900 + i * 7);
	/** An outfit by what is seen first of it. */
	const named = (wear: Person["wear"]) => {
		const label = (slot: "top" | "over" | "bottom") =>
			garments[slot].find(({ name }) => name === wear[slot])?.label;
		const whole = wear.bottom === "none" ? undefined : label("bottom");
		const upper = wear.over === "none" ? label("top") : label("over");
		return [upper, whole].filter(Boolean).join("＋");
	};
	const others = ({ sex, age, origin }: Person): Asked => ({
		sex,
		age,
		origin,
	});

	/** All of a costume but the wearer: what is on the head goes with the clothes. */
	const costumed = (one: Person, costume: string) => {
		const { wear, hair } = settled({ ...others(one), seed: one.seed, costume });
		Object.assign(one, { costume, wear });
		Object.assign(one.hair, { hat: hair.hat, hatColour: hair.hatColour });
	};

	return {
		whole,
		contour: [
			heading("輪郭"),
			kind("contour", "face", 0.35),
			heading("耳"),
			kind("ears", "face", 0.9),
			...fine("輪郭", "あご", "頭", "耳"),
		],
		eyes: [
			heading("目の形"),
			kind("eyes", "eyes", 0.12),
			heading("目の色"),
			tones(irises, "iris"),
			...ranges(
				only(
					"目元と口元",
					"fold",
					"irisSize",
					"lash",
					"liner",
					"shadow",
					"lowerLid",
					"lidBalance",
				),
				look,
			),
			...fine("目"),
		],
		mouth: [
			heading("鼻の形"),
			kind("nose", "mouth", 0.6),
			heading("口の形"),
			kind("mouth", "mouth", 0.15),
			...ranges(
				only("目元と口元", "lipColour", "smileWidth", "cornerBalance"),
				look,
			),
			...fine("鼻", "口"),
		],
		brows: [
			heading("眉"),
			each(
				brows,
				"eyes",
				0.1,
				({ look }) => look.brow,
				(one, to) => {
					one.look.brow = to;
				},
			),
			...lookRows("眉の調整"),
			heading("ひげ"),
			each(
				beards,
				"face",
				0.3,
				({ look }) => look.beard,
				(one, to) => {
					one.look.beard = to;
				},
			),
			...ranges(only("ひげと頭", "beardDark"), look),
			...fine("眉の骨"),
		],
		hair: [
			heading("髪型"),
			each(
				hairKinds,
				"hair",
				0.45,
				({ hair }) => hair.kind,
				(one, to) => {
					one.hair.kind = to;
				},
			),
			heading("髪とひげの色"),
			tones(hairs, "hair"),
			...ranges(hairDials, () => now().hair),
			heading("薄い所"),
			each(
				baldness.map((name) => ({ name, label: bald[name] })),
				"hair",
				0.45,
				({ hair }) => hair.bald,
				(one, to) => {
					one.hair.bald = to as Person["hair"]["bald"];
				},
			),
			...ranges(only("ひげと頭", "scalp"), look),
			heading("帽子"),
			each(
				hats,
				"hair",
				0.45,
				({ hair }) => hair.hat,
				(one, to) => {
					one.hair.hat = to;
				},
			),
			colours(
				dyes,
				() => now().hair.hatColour,
				(to) => {
					now().hair.hatColour = to;
				},
			),
		],
		body: [
			heading("体つき"),
			pictures(
				builds.map(({ label, body }, i) => ({
					value: String(i),
					label,
					it: {
						person: changedBy((one) => {
							one.body = { ...body };
							// Under a coat all builds look alike.
							one.wear = {
								...one.wear,
								over: "none",
								top: "tank",
								bottom: "sportShorts",
								belt: "none",
							};
						}),
						view: "body" as const,
						angle: 0.3,
					},
				})),
				() =>
					String(
						builds.findIndex(
							({ body }) => JSON.stringify(body) === JSON.stringify(now().body),
						),
					),
				(to) => {
					now().body = { ...builds[Number(to)]!.body };
				},
				[84, 150],
			),
			...Object.entries(bodyDials).map(([title, list], i) =>
				group(title, i === 0, ...dials(list, () => now().body)),
			),
		],
		wear: [
			heading("衣装を選ぶ"),
			...worlds.map(({ name: world, label, roles }) =>
				group(
					label,
					false,
					each(
						roles.map(({ name, label }) => ({
							name: `${world}.${name}`,
							label,
						})),
						"body",
						0.3,
						({ costume }) => costume ?? "",
						costumed,
						[84, 150],
					),
				),
			),
			heading("着こなしを選ぶ"),
			pictures(
				outfits.map((seed) => ({
					value: String(seed),
					label: () => named(settled({ ...others(now()), seed }).wear),
					it: {
						person: changedBy((one) => {
							one.wear = settled({ ...others(one), seed }).wear;
						}),
						view: "body" as const,
						angle: 0.3,
					},
				})),
				() => undefined,
				(to) => {
					now().wear = settled({ ...others(now()), seed: Number(to) }).wear;
				},
				[84, 150],
			),
			...ranges(wearDials, () => now().wear, 0),
			group(
				"上",
				true,
				garment("top", 0.2, "upper"),
				...cloth("topColour"),
				heading("柄"),
				garment("pattern", 0.2, "upper"),
				...cloth("patternColour"),
				...ranges(patternDials, () => now().wear, 0),
				heading("切り替え"),
				garment("blocks", 0.2, "upper"),
				...cloth("blocksColour"),
				heading("胸の印"),
				garment("mark", 0.2, "upper"),
			),
			group(
				"羽織り",
				false,
				garment("over", 0.2, "upper"),
				...cloth("overColour"),
				heading("柄"),
				garment("overPattern", 0.2, "upper"),
				heading("切り替え"),
				garment("overBlocks", 0.2, "upper"),
				...cloth("overBlocksColour"),
			),
			group(
				"肩と腰に着ける物、かばん",
				false,
				heading("肩"),
				garment("shoulders", 0.3),
				...cloth("shouldersColour"),
				heading("腰"),
				garment("waist", 0.3),
				...cloth("waistColour"),
				heading("かばんと帯"),
				garment("slung", 0.3),
				...cloth("slungColour"),
			),
			group(
				"下",
				false,
				garment("bottom", 0.2, "lower"),
				...cloth("bottomColour"),
				heading("柄"),
				garment("bottomPattern", 0.2, "lower"),
				heading("ベルト"),
				garment("belt", 0.2, "upper"),
			),
			group(
				"靴",
				false,
				garment("shoes", 0.6, "feet"),
				...cloth("shoeColour"),
				...cloth("trimColour"),
			),
			group(
				"小物",
				false,
				heading("めがね"),
				garment("glasses", 0.3, "face"),
				...shades("frameColour", frames),
				heading("耳かざり"),
				garment("earrings", 0.6, "face"),
				...shades("jewelColour", metals),
				...ranges(jewelDials, () => now().wear, 0.5),
				heading("首まわり"),
				garment("necklace", 0.2, "bust"),
				heading("手首"),
				garment("watch"),
				heading("手袋"),
				garment("gloves"),
				...cloth("glovesColour"),
				heading("タイツと長い靴下"),
				garment("tights", 0.2, "lower"),
			),
		],
		mood: [
			heading("表情"),
			pictures(
				moods.map(({ label, mood }, i) => ({
					value: String(i),
					label,
					it: {
						person: changedBy((one) => {
							one.mood = { ...mood };
						}),
						view: "face" as const,
						angle: 0.2,
					},
				})),
				() =>
					String(
						moods.findIndex(
							({ mood }) => JSON.stringify(mood) === JSON.stringify(now().mood),
						),
					),
				(to) => {
					now().mood = { ...moods[Number(to)]!.mood };
				},
			),
			group("細かく：表情", false, ...ranges(moodDials, () => now().mood, 0)),
			heading("姿勢"),
			each(
				Object.entries(poses).map(([name, { label }]) => ({ name, label })),
				"body",
				0.3,
				({ pose }) => pose,
				(one, to) => {
					one.pose = to;
				},
				[84, 150],
			),
		],
	};
}
