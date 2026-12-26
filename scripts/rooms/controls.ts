/** What the pages on which rooms and vehicles are tried out by hand have in common: rows of buttons, a field for each value, and a picture that is turned by dragging it. */
import type { Choice, Range } from "../../src/algorithms/values";
import type { Look } from "./bench";

export const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;

/** A row of buttons of which one is chosen. */
export function choices<T extends string>(
	id: string,
	words: Record<T, string>,
	first: T,
	chosen: (one: T) => void,
) {
	const buttons = (Object.keys(words) as T[]).map((one) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = words[one];
		button.setAttribute("aria-pressed", String(one === first));
		button.addEventListener("click", () => {
			for (const it of buttons)
				it.setAttribute("aria-pressed", String(it === button));
			chosen(one);
		});
		return button;
	});
	element(id).append(...buttons);
}
/** A field for a value, with what it is called. `chosen` is told of each change, and says whether it is another than the usual now. */
export function field(
	own: Range | Choice,
	{
		name,
		called,
		wordFor,
		step,
		now,
		chosen,
	}: {
		name: string;
		called: string;
		wordFor: (word: string) => string;
		step: number;
		now: string | number | undefined;
		chosen: (next: string | number) => boolean;
	},
) {
	const [label, title, shown] = [
		document.createElement("label"),
		document.createElement("span"),
		document.createElement("output"),
	];
	title.textContent = called;
	label.title = own.means;
	const input = document.createElement("of" in own ? "select" : "input");
	input.name = name;
	if ("of" in own)
		input.append(...own.of.map((word) => new Option(wordFor(word), word)));
	else
		Object.assign(input, {
			type: "range",
			min: own.least,
			max: own.most,
			step,
		});
	input.value = String(now ?? own.usual);
	const tell = (changed: boolean) => {
		label.classList.toggle("own", changed);
		if (!("of" in own))
			shown.textContent = Number(input.value).toFixed(
				step === 1 ? 0 : step === 0.1 ? 1 : 2,
			);
	};
	input.addEventListener("input", () =>
		tell(chosen("of" in own ? input.value : Number(input.value))),
	);
	tell(now !== undefined);
	label.append(title, input, ...("of" in own ? [] : [shown]));
	return label;
}

/** Dragging turns the picture, down to `least` degrees, and the wheel goes nearer. */
export function turned<L extends Look>(
	canvas: HTMLCanvasElement,
	now: () => L,
	next: (look: L) => void,
	least = () => -3,
) {
	canvas.addEventListener("pointerdown", (down) => {
		canvas.setPointerCapture(down.pointerId);
		const first = now();
		const move = (to: PointerEvent) =>
			next({
				...first,
				round: first.round - (to.clientX - down.clientX) * 0.25,
				up: Math.min(
					85,
					Math.max(least(), first.up + (to.clientY - down.clientY) * 0.25),
				),
			});
		canvas.addEventListener("pointermove", move);
		const over = () => canvas.removeEventListener("pointermove", move);
		canvas.addEventListener("pointerup", over, { once: true });
		canvas.addEventListener("pointercancel", over, { once: true });
	});
	canvas.addEventListener(
		"wheel",
		(event) => {
			event.preventDefault();
			const look = now();
			next({
				...look,
				far: Math.min(
					2.5,
					Math.max(0.35, look.far * Math.exp(event.deltaY * 0.001)),
				),
			});
		},
		{ passive: false },
	);
}
