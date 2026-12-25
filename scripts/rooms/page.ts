/** The page on which rooms are tried out by hand; `window.roomBench` is what pictures and tests are taken with. */
import type { Choice, Range } from "../../src/algorithms/values";
import type { Hour, Time, Weather } from "../../src/play";
import {
	planRoom,
	type RoomValues,
	type StyleName,
	styleNames,
	valuesIn,
} from "../../src/rooms";
import { type Asked, createBench, FRONT, type Look } from "./bench";
import { roomWords, wordFor } from "./words";

const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;
const canvas = document.createElement("canvas");
element("picture").append(canvas);
const bench = createBench(canvas);
declare global {
	interface Window {
		roomBench?: ReturnType<typeof createBench>;
	}
}
window.roomBench = bench;

let style: StyleName = "western";
let asked: Record<string, number | string> = {};
let seed = 1;
let hour: Hour = { time: "day", weather: "clear" };
let look: Look = FRONT;

let wanted = 0;
/** Draws again with the next picture: as often as something moves, and no oftener. */
function show() {
	cancelAnimationFrame(wanted);
	wanted = requestAnimationFrame(() => bench.draw(hour, look));
}
let waiting: ReturnType<typeof setTimeout> | undefined;
function make(wait = 120) {
	const all: Asked = { style, ...asked };
	element("code").textContent =
		`planRoom(${JSON.stringify(all, null, 1)}, ${seed})`;
	clearTimeout(waiting);
	waiting = setTimeout(async () => {
		const plan = planRoom(all, seed);
		if (!(await bench.open(plan, seed))) return;
		const openings = plan.walls.flatMap((wall) => wall.openings);
		const windows = openings.filter(({ is }) => is === "window").length;
		element("told").textContent = [
			`窓 ${windows}、扉 ${openings.length - windows}、柱 ${plan.pillars.length}、灯り ${plan.lamps.length}`,
			...(plan.told.length ? ["場所が足りず、頼んだ数より少ない物がある"] : []),
		].join("。");
		show();
	}, wait);
}

function fields() {
	element("values").replaceChildren(
		...Object.entries(valuesIn(style)).flatMap(([name, own]) =>
			name === "style" ? [] : [fieldOf(name as keyof RoomValues, own)],
		),
	);
}
function fieldOf(name: keyof RoomValues, own: Range | Choice) {
	const [label, called, shown] = [
		document.createElement("label"),
		document.createElement("span"),
		document.createElement("output"),
	];
	called.textContent = roomWords[name];
	label.title = own.means;
	const field = document.createElement("of" in own ? "select" : "input");
	const whole =
		"least" in own && ["windows", "doors", "pillars", "lamps"].includes(name);
	if ("of" in own)
		field.append(
			...own.of.map((word) => new Option(wordFor(name, word), word)),
		);
	else
		Object.assign(field, {
			type: "range",
			min: own.least,
			max: own.most,
			step: whole ? 1 : 0.01,
		});
	const now = asked[name] ?? own.usual;
	field.value = String(now);
	const tell = () => {
		label.classList.toggle("own", name in asked);
		if (!("of" in own))
			shown.textContent = Number(field.value).toFixed(whole ? 0 : 2);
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

/** A row of buttons of which one is chosen. */
function choices<T extends string>(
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
choices<StyleName>(
	"styles",
	Object.fromEntries(
		styleNames.map((one) => [one, wordFor("style", one)]),
	) as Record<StyleName, string>,
	style,
	(one) => {
		style = one;
		asked = {};
		fields();
		make(0);
	},
);
choices<Time>(
	"hours",
	{ morning: "朝", day: "昼", evening: "夕方", night: "夜" },
	"day",
	(time) => {
		hour = { ...hour, time };
		show();
	},
);
choices<Weather>(
	"weathers",
	{ clear: "晴れ", cloudy: "曇り", rain: "雨", snow: "雪", fog: "霧" },
	"clear",
	(weather) => {
		hour = { ...hour, weather };
		show();
	},
);
element("front").addEventListener("click", () => {
	look = FRONT;
	show();
});
element("other").addEventListener("click", () => {
	seed++;
	make(0);
});
element("plan").addEventListener("click", () => {
	const link = document.createElement("a");
	link.href = URL.createObjectURL(
		new Blob([JSON.stringify(bench.plan(), null, "\t")], {
			type: "application/json",
		}),
	);
	link.download = "room.json";
	link.click();
	URL.revokeObjectURL(link.href);
});

canvas.addEventListener("pointerdown", (down) => {
	canvas.setPointerCapture(down.pointerId);
	const first = look;
	const move = (now: PointerEvent) => {
		look = {
			...first,
			round: first.round - (now.clientX - down.clientX) * 0.25,
			up: Math.min(
				85,
				Math.max(-3, first.up + (now.clientY - down.clientY) * 0.25),
			),
		};
		show();
	};
	canvas.addEventListener("pointermove", move);
	const over = () => canvas.removeEventListener("pointermove", move);
	canvas.addEventListener("pointerup", over, { once: true });
	canvas.addEventListener("pointercancel", over, { once: true });
});
canvas.addEventListener(
	"wheel",
	(event) => {
		event.preventDefault();
		look = {
			...look,
			far: Math.min(
				2.5,
				Math.max(0.35, look.far * Math.exp(event.deltaY * 0.001)),
			),
		};
		show();
	},
	{ passive: false },
);
new ResizeObserver(() => {
	bench.size(
		canvas.clientWidth,
		(canvas.clientWidth * 9) / 16,
		Math.min(2, devicePixelRatio),
	);
	show();
}).observe(element("picture"));

/** Whoever takes pictures of it says what is to be drawn. */
if (!new URLSearchParams(location.search).has("still")) {
	fields();
	make(0);
}
