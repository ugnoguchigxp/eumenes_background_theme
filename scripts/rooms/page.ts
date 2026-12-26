/** The page on which rooms are tried out by hand; `window.roomBench` is what pictures and tests are taken with. */
import type { Choice, Range } from "../../src/algorithms/values";
import {
	apartFromRoom,
	chosenOutside,
	outsideValues,
	type Outside,
} from "../../src/algorithms/outside";
import type { Hour, Time, Weather } from "../../src/play";
import {
	planRoom,
	roomAsked,
	type RoomValues,
	type StyleName,
	styleNames,
	valuesIn,
} from "../../src/rooms";
import { type Asked, createBench, FRONT, type Look } from "./bench";
import type { Preview } from "./build";
import { choices, element, field, turned } from "./controls";
import { roomWords, wordFor } from "./words";

const canvas = document.createElement("canvas");
element("picture").append(canvas);
const bench = createBench(canvas);
declare global {
	interface Window {
		roomBench?: ReturnType<typeof createBench>;
	}
}
window.roomBench = bench;

/** The same starting view as a still requested on the command line. */
declare const ROOM_PREVIEW: Preview;
const first = ROOM_PREVIEW;
const { room, outside } = apartFromRoom(first.values ?? {});
let style = roomAsked(room).style;
let { style: _, ...asked } = room;
let seed = first.seed ?? 1;
let hour: Hour = first.hour ?? { time: "day", weather: "clear" };
let look: Look = first.close ? { ...FRONT, window: true } : FRONT;

let wanted = 0;
let running = false;
let second = 1;
let last = 0;
/** Draws again with the next picture: as often as something moves, and no oftener. */
function show() {
	cancelAnimationFrame(wanted);
	wanted = requestAnimationFrame((now) => {
		if (running) {
			if (last) second += Math.min(0.1, (now - last) / 1000);
			last = now;
			show();
		}
		bench.draw(hour, look, second);
	});
}
let waiting: ReturnType<typeof setTimeout> | undefined;
function make(wait = 120) {
	const all: Asked = { style, ...asked };
	const view = chosenOutside(outside);
	const space = view?.outside === "space";
	for (const field of document.querySelectorAll<
		HTMLButtonElement | HTMLInputElement | HTMLSelectElement
	>(
		'#weathers button, [name="season"], [name="farView"], [name="outsideHeight"]',
	))
		field.disabled = space;
	element("code").textContent = view
		? JSON.stringify({ like: "room", values: { ...all, ...outside } }, null, 1)
		: `planRoom(${JSON.stringify(all, null, 1)}, ${seed})`;
	element("how").textContent = view ? "作品の舞台" : "頼む値";
	clearTimeout(waiting);
	waiting = setTimeout(async () => {
		const plan = planRoom(all, seed);
		if (!(await bench.open(plan, seed, view))) return;
		const openings = plan.walls.flatMap((wall) => wall.openings);
		const [windows, doors, gates] = (["window", "door", "gate"] as const).map(
			(what) => openings.filter(({ is }) => is === what).length,
		);
		element<HTMLButtonElement>("closer").disabled = !windows;
		if (!windows && look.window) look = FRONT;
		element("told").textContent = [
			`窓 ${windows}、扉 ${doors}、シャッター ${gates}、柱 ${plan.pillars.length}、灯り ${plan.lamps.length}`,
			...(plan.told.length
				? ["場所が足りず、頼んだとおりにできなかった物がある"]
				: []),
		].join("。");
		element("note").textContent = [
			...(space ? ["宇宙では地上の天気と季節は使いません。"] : []),
			...(view && !windows ? ["この部屋に窓がありません。"] : []),
			...(view &&
			openings.some(
				(p) =>
					p.is === "window" && (p.kind === "shoji" || p.kind === "lattice"),
			)
				? [
						"障子と中華の格子は光だけを通します。景色を見るには窓の種類を引き違い窓などに替えてください。",
					]
				: []),
		].join("");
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
const counted = [
	"windows",
	"doors",
	"gates",
	"pillars",
	"lamps",
	"outsideTurn",
];
function fieldOf(name: keyof RoomValues | keyof Outside, own: Range | Choice) {
	const exterior = Object.hasOwn(outsideValues, name);
	const values = exterior ? outside : asked;
	return field(own, {
		name,
		called: roomWords[name],
		wordFor: (word) => wordFor(name, word),
		step:
			("whole" in own && own.whole) || counted.includes(name)
				? 1
				: exterior
					? 0.1
					: 0.01,
		now: values[name],
		chosen(next) {
			if (exterior && next === own.usual) delete values[name];
			else values[name] = next;
			make();
			return name in values;
		},
	});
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
	hour.time,
	(time) => {
		hour = { ...hour, time };
		show();
	},
);
choices<Weather>(
	"weathers",
	{ clear: "晴れ", cloudy: "曇り", rain: "雨", snow: "雪", fog: "霧" },
	hour.weather,
	(weather) => {
		hour = { ...hour, weather };
		show();
	},
);
element("front").addEventListener("click", () => {
	look = FRONT;
	show();
});
element("closer").addEventListener("click", () => {
	look = { ...FRONT, window: true };
	show();
});
element("motion").addEventListener("click", () => {
	running = !running;
	last = 0;
	element("motion").textContent = running ? "動きを止める" : "動かす";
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

turned(
	canvas,
	() => look,
	(next) => {
		look = next;
		show();
	},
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
	element("outside").replaceChildren(
		...Object.entries(outsideValues).map(([name, own]) =>
			fieldOf(name as keyof Outside, own),
		),
	);
	fields();
	make(0);
}
