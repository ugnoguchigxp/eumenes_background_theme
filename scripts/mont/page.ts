/** The page that shows the island: runs in the browser (./make.ts builds it into one file). */
import { createMont, type Mont, type MontChoice } from "../../src/themes/mont";

const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;

// A page opened from a disk may fetch nothing and start no worker by its address: both are in it.
const held = (name: string) =>
	Uint8Array.from(atob(element(name).textContent.trim()), (c) =>
		c.charCodeAt(0),
	);
const worker = URL.createObjectURL(
	new Blob([element("worker").textContent], { type: "text/javascript" }),
);
Object.assign(window, {
	fetch: async (address: URL) =>
		new Response(held(/island|street|rooms/.exec(String(address))![0])),
	Worker: class extends Worker {
		constructor() {
			super(worker);
		}
	},
});

const choices: Record<string, [value: string, label: string][]> = {
	time: [
		["auto", "今"],
		["dawn", "明け方"],
		["morning", "朝"],
		["day", "昼"],
		["evening", "夕方"],
		["sunset", "日の入り"],
		["night", "夜"],
	],
	season: [
		["auto", "今"],
		["spring", "春"],
		["summer", "夏"],
		["autumn", "秋"],
		["winter", "冬"],
	],
	weather: [
		["fine", "晴れ"],
		["clear", "快晴"],
		["cloudy", "曇り"],
		["rain", "雨"],
		["fog", "霧"],
		["snow", "雪"],
	],
	pace: [
		["walk", "歩く"],
		["jog", "走る"],
	],
	place: [
		["bridge", "橋"],
		["village", "村"],
		["church", "教会と回廊"],
		["below", "中と下の階"],
		["ramparts", "城壁"],
	],
};
const form = document.querySelector("form")!;
const chosen = (name: string) =>
	form.elements.namedItem(name) as HTMLSelectElement;
for (const [name, list] of Object.entries(choices))
	chosen(name).append(
		...list.map(([value, label]) => new Option(label, value)),
	);

const host = element("host");
function told() {
	layer.environment(
		Object.fromEntries(
			["time", "season", "weather", "pace", "place"].map((name) => [
				name,
				chosen(name).value,
			]),
		) as MontChoice,
	);
}
const layer: Mont = createMont(host, undefined, { seed: 3 });
told();
form.addEventListener("change", told);
let still = false;
const button = form.querySelector("button")!;
button.addEventListener("click", () => {
	still = !still;
	button.textContent = still ? "歩く" : "歩みを止める";
});
addEventListener("resize", () => layer.resize());

const PACE = 1000 / 24;
let last = 0;
requestAnimationFrame(function frame(now) {
	requestAnimationFrame(frame);
	if (now - last < PACE - 2) return;
	last = now;
	layer.render(now / 1000, still);
});
