/** The page on which stations are tried out by hand; `window.stationBench` is what pictures are taken with. */
import { Spherical, Vector3, WebGLRenderer } from "three";
import { eras, lands, planned, station } from "../../src/algorithms/station";
import type { WordedValues } from "../../src/algorithms/values";
import { type Hour, type Time, type Weather, weathers } from "../../src/play";
import type { Seen, StageDrawn } from "../../src/player/drawn";
import { createStation } from "../../src/stages/station";
import {
	STATION,
	stations,
	stationStages,
	type StationStage,
} from "../../src/stages/station/plan";
import {
	calledIn,
	nameOf,
	times as timeNames,
	weathers as weatherNames,
} from "../play/japanese";
import { choices, fieldOf } from "../trying/fields";

type Given = Readonly<Record<string, number | string>>;
type Place = StationStage | typeof STATION;
const element = (id: string) => document.getElementById(id)!;
const canvas = document.createElement("canvas");
element("picture").prepend(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: true });
let stage: StageDrawn | undefined;
let [wide, high, fine] = [960, 540, 1];
const bench = {
	size(w: number, h: number, f = 1) {
		[wide, high, fine] = [w, h, f];
		stage?.resize(w, h, f);
	},
	async open(name: Place, values: Given = {}, hours: readonly Hour[] = []) {
		// (The one before goes once this one is there: what the graphics card has made for it does for both.)
		const next = createStation(name)(renderer, { seed: 7, values, name });
		next.resize(wide, high, fine);
		await next.prepare(undefined, hours);
		stage?.dispose();
		stage = next;
	},
	draw(seen: Seen, hour: Hour, second = 1.2) {
		stage!.draw(seen, second, hour);
	},
	picture(seen: Seen, hour: Hour, second?: number) {
		bench.draw(seen, hour, second);
		return canvas.toDataURL("image/png");
	},
};
declare global {
	interface Window {
		stationBench?: typeof bench;
	}
}
window.stationBench = bench;

const called = calledIn("station-platform");
/** Where the station by itself is looked at from. */
const views: Record<string, Seen> = {
	ホーム: { eye: [-9.5, 2.35, 9.5], to: [2.5, 2.75, -3.2], fov: 40 },
	線路の上: { eye: [-16, 3.4, 2.6], to: [12, 2.2, -1.5], fov: 44 },
	通りの側: { eye: [-34, 7, -34], to: [-12, 2.5, -8], fov: 44 },
	空から: { eye: [-46, 34, 44], to: [0, 0, -6], fov: 40 },
};
let place: Place = STATION;
let kind: `${(typeof lands)[number]} ${(typeof eras)[number]}` = "japan now";
let asked: Record<string, number | string> = {};
let [time, weather]: [Time, Weather] = ["day", "clear"];
let seen: Seen = views.ホーム!;
/** What the kind is, and what one has asked for besides. */
const valuesNow = (): Given => {
	const [land, built] = kind.split(" ") as [string, string];
	return { land, built, seen: built, ...asked };
};
const planOf = (values: Given) =>
	place === STATION ? undefined : stations[place].as!(values);

let waiting: ReturnType<typeof setTimeout> | undefined;
/** One is made after the other: what is asked for meanwhile is made once the one before is there. */
let making = Promise.resolve();
let latest = 0;
function make(wait = 350) {
	const [own, of, values] = [++latest, place, valuesNow()];
	const { beyond: _, ...alone } = values;
	const plan = planOf(values);
	element("code").textContent = JSON.stringify(
		{
			stages: {
				"my-station": {
					name: "名前",
					like: of === STATION ? "station-platform" : of,
					values,
				},
			},
		},
		null,
		2,
	);
	const { told } = planned(of === STATION ? alone : {}, 7);
	const other = plan
		? Object.entries(plan.instead ?? {})
		: told.flatMap(
				({ what, there }): [string, number | string | undefined][] =>
					what in alone ? [[what, there]] : [],
			);
	element("told").textContent = other.length
		? `頼みどおりでは収まらないので、変えて作りました：${other
				.map(
					([value, it]) =>
						`${called.valueOf(value)}${it === undefined ? "" : ` → ${typeof it === "number" ? it : called.wordOf(value, it)}`}`,
				)
				.join("、")}`
		: "";
	clearTimeout(waiting);
	waiting = setTimeout(() => {
		making = making.then(async () => {
			if (own !== latest) return;
			element("making").hidden = false;
			await bench.open(of, values, [{ time, weather }]);
			element("making").hidden = true;
		});
	}, wait);
}

function fields() {
	const { beyond: _, ...alone } = valuesNow();
	// (What is not asked for goes by the land and the times.)
	const own = planned(alone, 7).asked;
	const all: WordedValues =
		place === STATION ? station : stations[place].values!;
	element("values").replaceChildren(
		...Object.entries(all)
			.filter(([value]) => value !== "land" && value !== "built")
			.map(([value, it]) =>
				fieldOf(
					value,
					{
						...it,
						usual: own[value as keyof typeof own] ?? it.usual,
					} as WordedValues[string],
					called,
					asked,
					() => {
						// (With these go others that are not asked for.)
						if (["seen", "size", "laid"].includes(value)) fields();
						make();
					},
				),
			),
	);
}
function shots() {
	const all: Readonly<Record<string, Seen>> =
		place === STATION
			? views
			: (planOf(valuesNow())!.shots as Readonly<Record<string, Seen>>);
	const names = Object.keys(all);
	seen = all[names[0]!]!;
	choices(
		"shots",
		names.map((it) => [it, nameOf(it)] as const),
		names[0]!,
		(one) => {
			// (Where they are may go by the values.)
			seen =
				(planOf(valuesNow())?.shots as typeof all | undefined)?.[one] ??
				all[one]!;
		},
	);
}
const anew = () => {
	fields();
	shots();
	make(0);
};

/** One looks round what is in the middle of the picture. */
canvas.style.touchAction = "none";
canvas.addEventListener("pointermove", (event) => {
	if (!event.buttons) return;
	const [eye, to] = [new Vector3(...seen.eye), new Vector3(...seen.to)];
	const off = eye.clone().sub(to);
	if (event.shiftKey) {
		const aside = new Vector3(off.z, 0, -off.x).normalize();
		const step = aside
			.multiplyScalar(-event.movementX)
			.add(new Vector3(0, event.movementY, 0))
			.multiplyScalar(off.length() / 900);
		eye.add(step);
		to.add(step);
	} else {
		const way = new Spherical().setFromVector3(off);
		way.theta -= event.movementX / 260;
		way.phi = Math.min(1.75, Math.max(0.15, way.phi - event.movementY / 260));
		eye.copy(to).add(off.setFromSpherical(way));
	}
	seen = { ...seen, eye: eye.toArray(), to: to.toArray() };
});
canvas.addEventListener("pointerdown", ({ pointerId }) =>
	canvas.setPointerCapture(pointerId),
);
canvas.addEventListener(
	"wheel",
	(event) => {
		event.preventDefault();
		const [eye, to] = [new Vector3(...seen.eye), new Vector3(...seen.to)];
		const off = eye.sub(to);
		off.setLength(
			Math.min(160, Math.max(0.8, off.length() * Math.exp(event.deltaY / 700))),
		);
		seen = { ...seen, eye: off.add(to).toArray() };
	},
	{ passive: false },
);

/** Whoever takes pictures of it says what is to be drawn. */
if (!new URLSearchParams(location.search).has("still")) {
	choices(
		"kinds",
		lands.flatMap((land) =>
			eras.map(
				(era) =>
					[
						`${land} ${era}` as typeof kind,
						`${land === "japan" ? "日本" : "西洋"} ${called.wordOf("built", era)}`,
					] as const,
			),
		),
		kind,
		(one) => {
			[kind, asked] = [one, {}];
			anew();
		},
	);
	choices(
		"stages",
		[
			[STATION, "駅の全体"],
			...stationStages.map((it) => [it, `舞台「${nameOf(it)}」`] as const),
		] as const,
		place,
		(one) => {
			place = one;
			anew();
		},
	);
	choices(
		"hours",
		Object.entries(timeNames) as [Time, string][],
		time,
		(one) => {
			time = one;
		},
	);
	choices(
		"weathers",
		weathers.map((it) => [it, weatherNames[it]] as const),
		weather,
		(one) => {
			weather = one;
		},
	);
	element("back").addEventListener("click", () => {
		asked = {};
		anew();
	});
	new ResizeObserver(() =>
		bench.size(
			canvas.clientWidth,
			(canvas.clientWidth * 9) / 16,
			Math.min(2, devicePixelRatio),
		),
	).observe(element("picture"));
	anew();
	requestAnimationFrame(function goes(now) {
		if (stage) bench.draw(seen, { time, weather }, now / 1000);
		requestAnimationFrame(goes);
	});
}
