/** The page on which the insides of vehicles are tried out by hand; `window.cabinBench` is what pictures and tests are taken with. */
import type { Choice, Range } from "../../src/algorithms/values";
import {
	chosenOutside,
	type Outside,
	outsideValues,
} from "../../src/algorithms/outside";
import type { Hour, Time, Weather } from "../../src/play";
import {
	cabinAsked,
	cabinStyles,
	cabinValuesIn,
	planCabin,
	type Vehicle,
	viewNames,
} from "../../src/rooms/cabins";
import type { Asked } from "../rooms/bench";
import { choices, element, field, turned } from "../rooms/controls";
import { roomWords, wordFor as roomWordFor } from "../rooms/words";
import { AISLE, type CabinLook, createCabinBench } from "./bench";
import type { CabinPreview } from "./build";
import { valueWords, vehicleWords, viewWords, wordFor } from "./words";

const canvas = document.createElement("canvas");
element("picture").append(canvas);
const bench = createCabinBench(canvas);
declare global {
	interface Window {
		cabinBench?: ReturnType<typeof createCabinBench>;
	}
}
window.cabinBench = bench;

/** The same starting view as a still requested on the command line. */
declare const CABIN_PREVIEW: CabinPreview;
const first = CABIN_PREVIEW;
let vehicle: Vehicle = first.vehicle ?? "plane";
let { style = Object.keys(cabinStyles[vehicle])[0]!, ...asked } =
	first.values ?? {};
const outside: Record<string, string | number> = { ...first.outside };
let seed = first.seed ?? 1;
let hour: Hour = first.hour ?? { time: "day", weather: "clear" };
let look: CabinLook = AISLE;

let wanted = 0;
/** Draws again with the next picture, and no oftener. */
function show() {
	cancelAnimationFrame(wanted);
	wanted = requestAnimationFrame(() => bench.draw(hour, look));
}
let waiting: ReturnType<typeof setTimeout> | undefined;
function make(wait = 120) {
	const all: Asked = { style, ...asked };
	element("code").textContent =
		`planCabin(${JSON.stringify(vehicle)}, ${JSON.stringify(all, null, 1)}, ${seed})`;
	clearTimeout(waiting);
	waiting = setTimeout(async () => {
		const plan = planCabin(vehicle, all, seed);
		if (!(await bench.open(plan, seed, chosenOutside(outside)))) return;
		const { windows, doors } = plan.shell;
		element("told").textContent = [
			`席 ${bench.seats()}、片側の窓 ${windows.at.length}、ドア ${new Set(doors.map(({ at }) => at)).size}`,
			...(plan.told.length
				? ["場所が足りず、頼んだとおりにできなかった物がある"]
				: []),
		].join("。");
		show();
	}, wait);
}
const step = (own: Range | Choice, or: number) =>
	"whole" in own && own.whole ? 1 : or;
function fields() {
	element("values").replaceChildren(
		...Object.entries(cabinValuesIn(vehicle, String(style))).flatMap(
			([name, own]) =>
				name === "style"
					? []
					: [
							field(own, {
								name,
								called: valueWords[name as keyof typeof valueWords],
								wordFor: (word) => wordFor(name, word),
								step: step(own, 0.01),
								now: asked[name],
								chosen(next) {
									asked = { ...asked, [name]: next };
									make();
									return true;
								},
							}),
						],
		),
	);
}
function styles() {
	element("styles").replaceChildren();
	const names = Object.keys(cabinStyles[vehicle]);
	choices(
		"styles",
		Object.fromEntries(names.map((one) => [one, wordFor("style", one)])),
		String(style),
		(one) => {
			style = one;
			asked = {};
			fields();
			make(0);
		},
	);
}
choices("vehicles", vehicleWords, vehicle, (one) => {
	vehicle = one;
	style = Object.keys(cabinStyles[one])[0]!;
	asked = {};
	look = { ...AISLE, view: look.view };
	styles();
	fields();
	make(0);
});
choices(
	"views",
	Object.fromEntries(viewNames.map((one) => [one, viewWords[one]])) as Record<
		(typeof viewNames)[number],
		string
	>,
	look.view,
	(view) => {
		look = { ...AISLE, view };
		show();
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
	link.download = `${vehicle}.json`;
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
	// (Whoever is in it looks up to the ceiling; from outside one does not get under the floor.)
	() => (look.view === "whole" || look.view === "above" ? -3 : -85),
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
	cabinAsked(vehicle, { style, ...asked });
	element("outside").replaceChildren(
		...Object.entries(outsideValues).map(([name, own]) =>
			field(own, {
				name,
				called: roomWords[name as keyof Outside],
				wordFor: (word) => roomWordFor(name as keyof Outside, word),
				step: name === "outsideTurn" ? 1 : step(own, 0.1),
				now: outside[name],
				chosen(next) {
					if (next === own.usual) delete outside[name];
					else outside[name] = next;
					make();
					return name in outside;
				},
			}),
		),
	);
	styles();
	fields();
	make(0);
}
