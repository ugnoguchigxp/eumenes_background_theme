/** Rows, pictures to choose from, and colours: what the page's panels are made of. */
import type { Dial, Range } from "./dials";
import type { Thumb } from "./page-thumbs";

export const el = <K extends keyof HTMLElementTagNameMap>(
	tag: K,
	of: Partial<HTMLElementTagNameMap[K]> = {},
	...inside: (Node | string)[]
): HTMLElementTagNameMap[K] => {
	const it = document.createElement(tag);
	Object.assign(it, of);
	it.append(...inside);
	return it;
};
export const by = <T extends Element>(name: string) =>
	document.querySelector<T>(`#${name}`)!;

/** Drawn by hand: one weight of line, 24 by 24. */
const drawings: Record<string, string> = {
	whole:
		"M12 3.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.5 20.5c.4-4.4 3-6.6 7.5-6.6s7.1 2.2 7.5 6.6",
	contour:
		"M6 8.5c0 7 2.4 12 6 12s6-5 6-12M6 8.5C6 5 8.4 3.5 12 3.5s6 1.500 6 5M6 11c-1.500-.6-2.200.6-1.800 2 .3 1.200 1.100 1.800 2.200 1.700M18 11c1.500-.6 2.200.6 1.800 2-.3 1.200-1.100 1.800-2.200 1.700",
	eyes: "M2.500 12.500c2.500-4 5.700-6 9.500-6s7 2 9.500 6c-2.500 3.400-5.700 5-9.500 5s-7-1.600-9.500-5M12 8.700a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 0 0 0-7.200",
	mouth:
		"M12.500 3.500c-.2 3-2.700 5.200-2.700 6.800 0 1.200 1.200 1.700 2.700 1.700M4.500 17c2.400-1.700 4.400-2.300 5.800-2.300.8 0 1.200.4 1.700.4s.9-.4 1.700-.4c1.400 0 3.400.6 5.800 2.300-2.200 2.300-4.700 3.500-7.500 3.500S6.700 19.300 4.500 17M4.500 17c5 .7 10 .7 15 0",
	brows:
		"M3 8.500c2-2.300 4.200-2.700 7-1.500M21 8.500c-2-2.300-4.200-2.700-7-1.500M12 14.500c-2-1.500-4-1-5 .5-.8 1.200-2 1.700-3.500 1.500 1.700 2.200 6.500 2.300 8.500-.3 2 2.600 6.800 2.500 8.500.3-1.500.2-2.700-.3-3.500-1.500-1-1.500-3-2-5-.5",
	hair: "M5 20.500c-1.500-5-1.500-9 .5-12.500C7 5 9.500 3.500 12.500 3.500c5 0 7.500 4 7.500 9 0 3-.4 5.700-1.500 8M8 20.500c-.7-3.500-.7-6.500.3-9.500 3.700-.2 6-1.500 7.200-4 .3 2.500 1 4 2 5",
	body: "M12 2.500a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600M7 9.500h10M8.500 9.500l.7 6L8 21.500M15.500 9.500l-.7 6 1.200 6M7 9.500 5.500 15M17 9.500l1.500 5.500M12 15.500v2",
	wear: "M8.500 3.500 3.500 6.500l1.800 4.300 2.200-.8v10.500h9V10l2.200.8 1.800-4.300-5-3c-.6 1.600-1.800 2.400-3.500 2.400S9.100 5.100 8.500 3.500",
	mood: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17M8.800 9.500v1.200M15.200 9.500v1.200M8 14.200c2.300 2.600 5.700 2.600 8 0",
	undo: "M8.500 5 4 9.500 8.500 14M4.500 9.500H15a5 5 0 0 1 0 10h-4",
	redo: "M15.500 5 20 9.500 15.500 14M19.500 9.500H9a5 5 0 0 0 0 10h4",
	held: "M6.500 11h11v9h-11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
	free: "M6.500 11h11v9h-11zM8.500 11V7.500a3.500 3.500 0 0 1 6.800-1.200",
};
const NS = "http://www.w3.org/2000/svg";
export const icon = (name: string) => {
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("aria-hidden", "true");
	const path = document.createElementNS(NS, "path");
	path.setAttribute("d", drawings[name]!);
	svg.append(path);
	return svg;
};

export interface Desk {
	/** Something has been changed; `done` when the hand has let go. */
	changed: (done: boolean) => void;
	picture: (canvas: HTMLCanvasElement, it: Thumb) => void;
}
export function widgets({ changed, picture }: Desk) {
	/** What puts every control where the person now is. */
	const settle = new Set<() => void>();
	const all = () => {
		for (const f of settle) f();
	};
	const range = (
		label: string,
		[low, high]: [number, number],
		get: () => number,
		set: (to: number) => void,
		middle?: number,
	) => {
		const input = el("input", {
			type: "range",
			min: String(low),
			max: String(high),
			step: String((high - low) / 200),
		});
		input.setAttribute("aria-label", label);
		const much = el("output");
		const place = () => {
			input.value = String(get());
			much.textContent = get().toFixed(high - low > 20 ? 0 : 2);
			row.classList.toggle(
				"set",
				middle !== undefined && Math.abs(get() - middle) > 1e-6,
			);
		};
		const row = el(
			"label",
			{ className: "dial" },
			el("span", { textContent: label }),
			input,
			much,
		);
		input.addEventListener("input", () => {
			set(Number(input.value));
			all();
			changed(false);
		});
		input.addEventListener("change", () => {
			changed(true);
		});
		if (middle !== undefined) {
			row.title = "ダブルクリックで元に戻す";
			row.addEventListener("dblclick", () => {
				set(middle);
				all();
				changed(true);
			});
		}
		settle.add(place);
		return row;
	};
	/** Things to choose from, each with its picture on the person who is here. */
	const pictures = (
		list: { value: string; label: string | (() => string); it: Thumb }[],
		get: () => string | undefined,
		set: (to: string) => void,
		[width, height] = [96, 96],
	) => {
		const box = el("div", { className: "pictures" });
		box.style.setProperty("--wide", `${width}px`);
		const buttons = list.map(({ value, label, it }) => {
			const canvas = el("canvas", { width: width * 2, height: height * 2 });
			canvas.style.aspectRatio = `${width} / ${height}`;
			picture(canvas, it);
			const text = el("span");
			const button = el("button", { type: "button" }, canvas, text);
			const name = () => {
				const now = typeof label === "string" ? label : label();
				if (text.textContent === now) return;
				text.textContent = now;
				button.title = now;
			};
			name();
			button.addEventListener("click", () => {
				set(value);
				all();
				changed(true);
			});
			box.append(button);
			return { value, button, name };
		});
		settle.add(() => {
			for (const { value, button, name } of buttons) {
				button.setAttribute("aria-pressed", String(value === get()));
				name();
			}
		});
		return box;
	};
	const colours = (
		list: { value: string; label: string; colour: string }[],
		get: () => string,
		set: (to: string) => void,
	) => {
		const box = el("div", { className: "colours" });
		const buttons = list.map(({ value, label, colour }) => {
			const button = el("button", { type: "button", title: label });
			button.setAttribute("aria-label", label);
			button.style.background = colour;
			button.addEventListener("click", () => {
				set(value);
				all();
				changed(true);
			});
			box.append(button);
			return { value, button };
		});
		settle.add(() => {
			for (const { value, button } of buttons)
				button.setAttribute("aria-pressed", String(value === get()));
		});
		return box;
	};
	const ranges = (list: readonly Range[], of: () => object, middle?: number) =>
		list.map(([name, label, low, high]) =>
			range(
				label,
				[low, high],
				() => (of() as Record<string, number>)[name] ?? 0,
				(to) => {
					(of() as Record<string, number>)[name] = to;
				},
				middle,
			),
		);
	/** Dials whose middle changes nothing and is not kept. */
	const dials = (list: Dial[], of: () => object) =>
		list.map(({ name, label, low, high }) =>
			range(
				label,
				[low, high],
				() => (of() as Record<string, number>)[name] ?? 0,
				(to) => {
					const all = of() as Record<string, number>;
					if (Math.abs(to) < 1e-6) delete all[name];
					else all[name] = to;
				},
				0,
			),
		);
	return { settle, all, range, ranges, dials, pictures, colours };
}
export const group = (title: string, open: boolean, ...inside: Node[]) =>
	el("details", { open }, el("summary", { textContent: title }), ...inside);
export const heading = (text: string) => el("h3", { textContent: text });
