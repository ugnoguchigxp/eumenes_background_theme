/** What one tries values with by hand, on a page (./page.css). */
import type { Choice, Range, Text } from "../../src/algorithms/values";

type Called = {
	valueOf(name: string): string;
	wordOf(value: string, word: string): string;
};
/** A field for a value: what is chosen goes to `asked`, and `changed` is told. */
export function fieldOf(
	name: string,
	own: Range | Choice | Text,
	{ valueOf, wordOf }: Called,
	asked: Record<string, number | string>,
	changed: () => void,
) {
	const [label, called, shown] = [
		document.createElement("label"),
		document.createElement("span"),
		document.createElement("output"),
	];
	called.textContent = valueOf(name);
	label.title = own.means;
	const field = document.createElement("of" in own ? "select" : "input");
	if ("of" in own)
		field.append(...own.of.map((word) => new Option(wordOf(name, word), word)));
	if ("least" in own)
		Object.assign(field, {
			type: "range",
			min: own.least,
			max: own.most,
			step: own.whole ? 1 : 0.02,
		});
	if ("longest" in own)
		Object.assign(field, { type: "text", maxLength: own.longest });
	const isNumber = "least" in own;
	field.value = String(asked[name] ?? own.usual);
	const tell = () => {
		label.classList.toggle("own", name in asked);
		if ("least" in own)
			shown.textContent = Number(field.value).toFixed(own.whole ? 0 : 2);
	};
	field.addEventListener("input", () => {
		asked[name] = isNumber ? Number(field.value) : field.value;
		tell();
		changed();
	});
	tell();
	label.append(called, field, ...(isNumber ? [shown] : []));
	return label;
}
/** A row of buttons, of which one is chosen. */
export function choices<T extends string>(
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
	document.getElementById(id)!.replaceChildren(...buttons);
}
