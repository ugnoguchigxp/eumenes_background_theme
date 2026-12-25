/** The page on which squares are tried out by hand; `window.groundBench` is what pictures are taken with. */
import { WebGLRenderer } from "three";
import type { Choice, Range, Values } from "../../src/algorithms/values";
import { planned } from "../../src/algorithms/grounds";
import { check, type Time, type Weather, weathers } from "../../src/play";
import { createShow, type Show } from "../../src/player";
import {
	type PresetName,
	presets,
	sceneryOf,
} from "../../src/stages/grounds/presets";
import { readModel } from "../play/acting/people";
import {
	nameOf,
	times as timeNames,
	valueOf,
	weathers as weatherNames,
	wordOf,
} from "../play/japanese";
import { createMakers } from "../play/makers";
import { registered } from "../play/registered";

type Given = Readonly<Record<string, number | string>>;
const element = (id: string) => document.getElementById(id)!;
const canvas = document.createElement("canvas");
element("picture").prepend(canvas);
const names = Object.keys(presets) as PresetName[];
const times = Object.keys(timeNames) as Time[];
/** Who stands at the marks, the first of them at the first. */
const people = [
	{ seed: 5, sex: 1, age: 46 },
	{ seed: 3, sex: -1, age: 28 },
	{ seed: 21, sex: 1, age: 38 },
	{ seed: 8, sex: -1, age: 34 },
	{ seed: 41, sex: 1, age: 25 },
	{ seed: 12, sex: -1, age: 62 },
	{ seed: 17, sex: 1, age: 22 },
	{ seed: 30, sex: -1, age: 19 },
];

/** A work on a stage of its own that is like `like`: a scene for each weather and each time of day. */
function workOn(like: PresetName, values: Given) {
	const marks = Object.keys(registered.stages[like]!.marks).slice(
		0,
		people.length,
	);
	const at = Object.fromEntries(marks.map((mark, i) => [`p${i}`, mark]));
	return {
		format: 2,
		title: like,
		seed: 7,
		stages: { own: { name: nameOf(like), like, values } },
		cast: marks.map((_, i) => ({
			id: `p${i}`,
			name: `p${i}`,
			person: people[i],
		})),
		props: [],
		scenes: weathers.flatMap((weather) =>
			times.map((time) => ({
				id: `${weather}-${time}`,
				title: time,
				stage: "own",
				time,
				weather,
				begins: { at },
				beats: [
					{
						id: `${weather}-${time}-rest`,
						events: [
							{ id: `${weather}-${time}-wait`, do: "wait", long: "long" },
						],
					},
				],
			})),
		),
	};
}

const show = (async (): Promise<Show> => {
	const zipped = Uint8Array.from(
		atob(element("model").textContent.trim()),
		(c) => c.charCodeAt(0),
	);
	const whole = new Response(
		new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip")),
	);
	const model = readModel(new Uint8Array(await whole.arrayBuffer()));
	return createShow({
		renderer: new WebGLRenderer({ canvas, antialias: true }),
		registered,
		makers: createMakers(model),
	});
})();

const bench = {
	names,
	async size(wide: number, high: number, fine = 1) {
		(await show).resize(wide, high, fine);
	},
	async open(like: PresetName, values: Given = {}) {
		const judged = check(workOn(like, values), registered);
		if (!judged.work || judged.faults.length)
			throw new Error(JSON.stringify(judged.faults));
		await (await show).put(judged, 0);
	},
	async draw(time: Time, weather: Weather, shot: string) {
		const own = await show;
		own.view.choose(shot);
		const scene =
			weathers.indexOf(weather) * times.length + times.indexOf(time);
		own.draw(own.tables()[scene]!.from + 1.2);
	},
	async picture(time: Time, weather: Weather, shot = "wide") {
		await bench.draw(time, weather, shot);
		return canvas.toDataURL("image/png");
	},
};
declare global {
	interface Window {
		groundBench?: typeof bench;
	}
}
window.groundBench = bench;

let like: PresetName = names[0]!;
let asked: Record<string, number | string> = {};
let [time, weather, shot]: [Time, Weather, string] = ["day", "clear", "wide"];

const redraw = () => bench.draw(time, weather, shot);
let waiting: ReturnType<typeof setTimeout> | undefined;
/** One is made after the other: what is asked for meanwhile is made once the one before is there. */
let making = Promise.resolve();
function make(wait = 350) {
	const values = { ...asked };
	const of = like;
	element("code").textContent = JSON.stringify(
		{ stages: { "my-square": { name: "名前", like: of, values } } },
		null,
		2,
	);
	const { layout, look } = presets[of];
	const { told, houses, trees, lamps } = planned(
		layout,
		sceneryOf(of, values),
		look,
	);
	element("told").textContent = [
		`家 ${houses.length}、木 ${trees.length}、街灯 ${lamps.length}。`,
		...told.map(({ what, asked, there }) =>
			asked === 1 && !there
				? `「${valueOf(what)}」は、ここには置けない。`
				: `「${valueOf(what)}」は、${asked} のうち ${there} だけ置けた。`,
		),
	].join("");
	clearTimeout(waiting);
	waiting = setTimeout(() => {
		making = making.then(async () => {
			if (of !== like || JSON.stringify(values) !== JSON.stringify(asked))
				return;
			element("making").hidden = false;
			await bench.open(of, values);
			await redraw();
			element("making").hidden = true;
		});
	}, wait);
}

function fieldOf(name: string, own: Range | Choice) {
	const [label, called, shown] = [
		document.createElement("label"),
		document.createElement("span"),
		document.createElement("output"),
	];
	called.textContent = valueOf(name);
	label.title = own.means;
	const field = document.createElement("of" in own ? "select" : "input");
	if ("of" in own)
		field.append(...own.of.map((word) => new Option(wordOf(word), word)));
	if ("least" in own)
		Object.assign(field, {
			type: "range",
			min: own.least,
			max: own.most,
			step: own.whole ? 1 : 0.02,
		});
	field.value = String(asked[name] ?? own.usual);
	const tell = () => {
		label.classList.toggle("own", name in asked);
		if (!("of" in own))
			shown.textContent = Number(field.value).toFixed(own.whole ? 0 : 2);
	};
	field.addEventListener("input", () => {
		asked[name] = "of" in own ? field.value : Number(field.value);
		tell();
		make();
	});
	tell();
	label.append(called, field, ...("of" in own ? [] : [shown]));
	return label;
}
/** A row of buttons, of which one is chosen. */
function choices<T extends string>(
	id: string,
	all: readonly (readonly [T, string])[],
	first: T,
	chosen: (one: T) => void,
) {
	const buttons = all.map(([one, words]) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = words;
		button.setAttribute("aria-pressed", String(one === first));
		button.addEventListener("click", () => {
			for (const it of buttons)
				it.setAttribute("aria-pressed", String(it === button));
			chosen(one);
		});
		return button;
	});
	element(id).replaceChildren(...buttons);
}
function choose(name: PresetName) {
	const { values = {}, shots } = registered.stages[name]!;
	[like, asked, shot] = [name, {}, "wide"];
	element("values").replaceChildren(
		...Object.entries(values as Values).map(([value, own]) =>
			fieldOf(value, own),
		),
	);
	choices(
		"shots",
		Object.keys(shots).map((it) => [it, nameOf(it)] as const),
		shot,
		(one) => {
			shot = one;
			void redraw();
		},
	);
	make(0);
}
choices(
	"names",
	names.map((it) => [it, nameOf(it)] as const),
	like,
	choose,
);
choices("hours", Object.entries(timeNames) as [Time, string][], time, (one) => {
	time = one;
	void redraw();
});
choices(
	"weathers",
	Object.entries(weatherNames) as [Weather, string][],
	weather,
	(one) => {
		weather = one;
		void redraw();
	},
);
element("back").addEventListener("click", () => choose(like));

/** Whoever takes pictures of it says what is to be drawn. */
if (!new URLSearchParams(location.search).has("still")) {
	new ResizeObserver(async () => {
		await bench.size(
			canvas.clientWidth,
			(canvas.clientWidth * 9) / 16,
			Math.min(2, devicePixelRatio),
		);
		if ((await show).tables().length) await redraw();
	}).observe(element("picture"));
	choose(like);
}
