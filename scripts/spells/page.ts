/** The page on which spells are tried out by hand; `window.bench` is what pictures and tests are taken with. */
import { type SpellName, spellNames } from "../../src/spells/plans";
import { spells, spellWords } from "../play/spells";
import { type BenchHour, createBench } from "./bench";

const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;
const canvas = document.createElement("canvas");
element("picture").append(canvas);
const bench = createBench(canvas);
declare global {
	interface Window {
		bench?: ReturnType<typeof createBench>;
	}
}
window.bench = bench;

let name: SpellName = "fire";
let values: Record<string, number | string> = {};
let hour: BenchHour = "night";
let held = false;
let goes = true;
let second = 0;
let ends = 1;
const [slider, told, play] = [
	element<HTMLInputElement>("second"),
	element<HTMLOutputElement>("told"),
	element<HTMLButtonElement>("play"),
];

function cast() {
	bench.at(hour);
	({ ends } = bench.cast({ name, values, held }));
	slider.max = String(ends);
	const asked = Object.entries(values)
		.map(([value, one]) => `, ${value}: ${JSON.stringify(one)}`)
		.join("");
	element("code").textContent = [
		`import { ${name} } from`,
		`  "@eumenes/backdrops/spells/${name}";`,
		"",
		`const own = ${name}({`,
		`  from: [0, 1.2, 0]${held ? "" : ", to: [3, 1.1, 0]"}${asked}`,
		"});",
		"scene.add(own.object);",
		"// 描くたびに。始まりからの秒",
		"own.set(second);",
		"if (second > own.ends) own.dispose();",
	].join("\n");
	element("script").textContent = `${JSON.stringify(
		{
			do: "cast",
			who: "aki",
			how: name,
			...(!held && { on: "ken" }),
			...(Object.keys(values).length && { values }),
		},
		null,
		1,
	)}`;
}
function choose(one: SpellName) {
	name = one;
	values = {};
	second = 0;
	for (const button of element("names").children)
		button.setAttribute(
			"aria-pressed",
			String((button as HTMLElement).dataset.name === name),
		);
	element("values").replaceChildren(
		...Object.entries(spells[name].make.values).map(([value, own]) => {
			const [label, called, shown] = [
				document.createElement("label"),
				document.createElement("span"),
				document.createElement("output"),
			];
			called.textContent = spellWords[value]!;
			label.title = own.means;
			const field = document.createElement("of" in own ? "select" : "input");
			if ("of" in own)
				field.append(
					...own.of.map((word) => new Option(spellWords[word], word)),
				);
			else {
				Object.assign(field, { type: "range", step: "0.05" });
				Object.assign(field, { min: own.least, max: own.most });
				shown.textContent = own.usual.toFixed(2);
			}
			field.value = String(own.usual);
			field.addEventListener("input", () => {
				values[value] = "of" in own ? field.value : Number(field.value);
				if (!("of" in own)) shown.textContent = Number(field.value).toFixed(2);
				cast();
			});
			label.append(called, field, shown);
			return label;
		}),
	);
	cast();
}
element("names").append(
	...spellNames.map((one) => {
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.name = one;
		button.textContent = spells[one].label;
		button.title = spells[one].make.means;
		button.addEventListener("click", () => {
			choose(one);
			goOn(true);
		});
		return button;
	}),
);
function goOn(on: boolean) {
	goes = on;
	play.textContent = on ? "とめる" : "再生";
}
play.addEventListener("click", () => goOn(!goes));
slider.addEventListener("input", () => {
	goOn(false);
	second = Number(slider.value);
});
element("hour").addEventListener("click", ({ currentTarget }) => {
	hour = hour === "night" ? "day" : "night";
	const button = currentTarget as HTMLElement;
	button.setAttribute("aria-pressed", String(hour === "night"));
	button.textContent = hour === "night" ? "夜" : "昼";
	cast();
});
element("held").addEventListener("click", ({ currentTarget }) => {
	held = !held;
	(currentTarget as HTMLElement).setAttribute("aria-pressed", String(held));
	cast();
});
const fit = () =>
	bench.size(
		canvas.clientWidth,
		(canvas.clientWidth * 9) / 16,
		Math.min(2, devicePixelRatio),
	);
new ResizeObserver(fit).observe(element("picture"));

/** Whoever takes pictures of it draws each of them alone. */
const byHand = new URLSearchParams(location.search).has("still");
let before = performance.now();
function frame(now: number) {
	// (A moment's rest after each, before it is cast again.)
	if (goes)
		second = (second + Math.min(0.1, (now - before) / 1000)) % (ends + 0.5);
	before = now;
	slider.value = String(second);
	told.textContent = `${second.toFixed(1)} 秒`;
	bench.draw(second);
	requestAnimationFrame(frame);
}
choose("fire");
if (!byHand) requestAnimationFrame(frame);
