/** What a work may ask of its people: a small part of what the makers of people know, enough to tell a role by. */
import { hairs } from "../people/choices";
import { bodyDials, moodDials } from "../people/dials";
import { oldNames } from "../people/folk";
import { hairKinds, hats } from "../people/hair";
import { closet } from "../people/understood";

type Named = { name: string; label: string };
/** One thing to choose: `way` leads to it in what is asked of a person, and `label` is what people read. */
export type Choice = { way: readonly string[]; label: string } & (
	| { kinds: readonly { value: string | number; label: string }[] }
	| { low: number; high: number; step: number }
);
const kinds = (way: string[], label: string, list: readonly Named[]) => ({
	way,
	label,
	kinds: list.map(({ name, label }) => ({ value: name, label })),
});
const build = Object.values(bodyDials)
	.flat()
	.filter(({ name }) => ["height", "weight", "muscle"].includes(name));

export const choices: readonly Choice[] = [
	{
		way: ["sex"],
		label: "性別",
		kinds: [
			{ value: -1, label: "女性" },
			{ value: 1, label: "男性" },
		],
	},
	{ way: ["age"], label: "年齢", low: 18, high: 85, step: 1 },
	...build.map(({ name, label, low, high }) => ({
		way: ["body", name],
		label,
		low,
		high,
		step: 0.1,
	})),
	kinds(["hair", "kind"], "髪型", hairKinds),
	kinds(["hair", "hat"], "帽子", hats),
	kinds(
		["look", "hair"],
		"髪の色",
		Object.entries(hairs).map(([name, [label]]) => ({ name, label })),
	),
	kinds(["wear", "top"], "上着", closet.top),
	kinds(["wear", "over"], "羽織る物", closet.over),
	kinds(["wear", "bottom"], "下", closet.bottom),
	kinds(["wear", "shoes"], "靴", closet.shoes),
];

const told = (...way: string[]) => {
	const one = choices.find((it) => it.way.join() === way.join())!;
	return "kinds" in one
		? one.kinds.map(({ value }) => value).join(", ")
		: `${one.low} to ${one.high}`;
};
/** The same for a program that writes. */
export const traits = `- seed: a whole number; it settles all that is not asked for, so give each person another
- sex: -1 a woman, 1 a man; age: ${told("age")}, there are no children
- body, 0 as most people are: { ${build.map(({ name }) => `${name}: ${told("body", name)}`).join(", ")} }
- hair: { kind, hat }; kind: ${told("hair", "kind")}; hat: ${told("hair", "hat")}
- look: { hair }, its colour: ${told("look", "hair")}
- wear: { top, over, bottom, shoes }; top: ${told("wear", "top")}; over: ${told("wear", "over")}; bottom: ${told("wear", "bottom")}; shoes: ${told("wear", "shoes")}
- old clothes, of a Japan long gone: top: ${oldNames.top.join(", ")}; over: ${oldNames.over.join(", ")}; bottom: ${oldNames.bottom.join(", ")}; shoes: zori; hat: kerchief, headband. Whoever is given one of them has all else old as well, hair, colours and what is on their feet: do not say it
- mood, each 0 to 1: { ${moodDials.map(([name]) => name).join(", ")} }`;
