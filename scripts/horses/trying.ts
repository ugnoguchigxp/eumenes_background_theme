/** The page on which horses are tried out by hand (./trying.html): built, coated and set going by what is chosen there. */
import {
	createHorse,
	type Horse,
	type HorseAsked,
	horseValues,
	motion,
} from "../../src/algorithms/horse";
import { randomOf } from "../../src/algorithms/random";
import { drawHorse, type HorseDrawn } from "../../src/props/horse/drawn";
import { creatureActs } from "../play/japanese";
import { choices, fieldOf } from "../trying/fields";
import { stand } from "./stand";
import { horseWordOf, horseWords } from "./words";

type Given = Record<string, number | string>;
const element = (id: string) => document.getElementById(id)!;
const canvas = element("canvas") as HTMLCanvasElement;
const { renderer, scene, camera } = stand({ canvas });

const shown = {
	hans: ["ハンス", { breed: "trotter", coat: "black", tack: "halter" }],
	riding: ["乗用馬", { tack: "saddle" }],
	racing: [
		"競走馬",
		{ breed: "thoroughbred", coat: "chestnut", star: "stripe" },
	],
	arab: ["アラブ", { breed: "arab", coat: "dapple" }],
	heavy: [
		"荷を引く馬",
		{
			breed: "draft",
			coat: "roan",
			star: "blaze",
			socks: 0.7,
			tack: "blinders",
		},
	],
	kiso: ["木曽馬", { breed: "kiso", coat: "dun" }],
	pony: ["ポニー", { breed: "shetland", coat: "pinto" }],
	foal: ["子馬", { age: 0.3, coat: "chestnut", star: "star" }],
	old: ["老いた馬", { age: 27, coat: "dark-bay", fat: -0.6 }],
} as const satisfies Record<string, readonly [string, Partial<HorseAsked>]>;
type Name = keyof typeof shown;
const names = Object.keys(shown) as Name[];

const STAND = "stand";
type Deed = typeof STAND | motion.GaitName | motion.HorseHow;
const deeds: readonly (readonly [Deed, string])[] = [
	[STAND, "立っている"],
	...(
		[...Object.keys(motion.gaits), ...Object.keys(motion.horseActs)] as Exclude<
			Deed,
			typeof STAND
		>[]
	).map((it) => [it, creatureActs[it]] as const),
];
const isGait = (deed: Deed): deed is motion.GaitName =>
	Object.hasOwn(motion.gaits, deed);

let name: Name = "hans";
let asked: Given = {};
let deed: Deed = STAND;
let since = performance.now();
let now: { horse: Horse; drawn: HorseDrawn } | undefined;
const seen = { turn: 0.95, up: 0.1, far: 4.4 };
const seedOf = () =>
	Math.max(
		0,
		Math.round(Number((element("seed") as HTMLInputElement).value) || 0),
	);

function make() {
	const seed = seedOf();
	const horse = createHorse(asked as Partial<HorseAsked>, seed);
	if (now) {
		scene.remove(now.drawn.object);
		now.drawn.dispose();
	}
	now = { horse, drawn: drawHorse(horse) };
	scene.add(now.drawn.object);
	const corners = [
		horse.skin,
		horse.ears,
		horse.eyes,
		horse.lids,
		...horse.hair,
		horse.leather,
		horse.metal,
		horse.cloth,
	].reduce((many, mesh) => many + (mesh ? mesh.index.length / 3 : 0), 0);
	element("told").textContent =
		`肩までの高さ ${horse.measures.high.toFixed(2)} m。三角形 ${corners.toLocaleString("ja")}枚。`;
	element("code").textContent = JSON.stringify(
		{ props: [{ id: "horse", name: "馬", prop: "horse", values: asked }] },
		null,
		2,
	);
}
const redone = () => {
	cancelAnimationFrame(waits);
	waits = requestAnimationFrame(make);
};
let waits = 0;

function fields() {
	element("values").replaceChildren(
		...Object.entries(horseValues).map(([value, own]) =>
			fieldOf(
				value,
				own,
				{
					valueOf: (it) => horseWords[it as keyof typeof horseWords],
					wordOf: horseWordOf,
				},
				asked,
				redone,
			),
		),
	);
}
function choose(one: Name) {
	name = one;
	asked = { ...shown[one][1] };
	fields();
	make();
}

/** Metres that it goes before it begins anew, seconds that what it does takes, and how long it stands between two of them. */
const [WAY, LONG, RESTS] = [12, 3.6, 1.4] as const;
/** How it is so long after that was chosen: over and over again. */
function at(horse: Horse, second: number): motion.HorseNow {
	const own = { second, seed: seedOf() };
	if (deed === STAND) return { ...own, acts: [] };
	if (isGait(deed)) {
		const { seconds, gone } = motion.paced(deed, WAY, horse.measures.high);
		return {
			...own,
			acts: [],
			going: {
				gait: deed,
				gone: gone(Math.min(seconds, second % (seconds + RESTS))),
				total: WAY,
			},
		};
	}
	const { strikes, lasts: taps } = motion.tapping(6);
	const strike = deed === "tap" || deed === "paw";
	const lasts = strike ? taps : LONG;
	const round = lasts + RESTS;
	const from = Math.floor(second / round) * round + RESTS / 2;
	const { high } = horse.measures;
	return {
		...own,
		acts: [
			{
				how: deed,
				from,
				lasts,
				to: [0.45 * high, 0.75 * high, 1.05 * high],
				...(strike && { strikes: strikes.map((it) => from + it) }),
			},
		],
	};
}

function draw(time: number) {
	requestAnimationFrame(draw);
	if (!now) return;
	const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
	const fine = Math.min(2, devicePixelRatio);
	if (canvas.width !== Math.round(wide * fine)) {
		renderer.setPixelRatio(fine);
		renderer.setSize(wide, high, false);
		camera.aspect = wide / high;
		camera.updateProjectionMatrix();
	}
	const { horse, drawn } = now;
	drawn.pose(motion.horseAt(horse, at(horse, (time - since) / 1000)));
	const by = horse.measures.high;
	const [y, z] = [0.68 * by, 0.12 * by];
	const flat = Math.cos(seen.up) * seen.far * by;
	camera.position.set(
		Math.sin(seen.turn) * flat,
		Math.max(0.08, y + Math.sin(seen.up) * seen.far * by),
		z + Math.cos(seen.turn) * flat,
	);
	camera.lookAt(0, y, z);
	renderer.render(scene, camera);
}

/** Those that hold the picture, and how far two of them are from each other. */
const held = new Map<number, { x: number; y: number }>();
const apart = () => {
	const [a, b] = [...held.values()];
	return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};
const nearer = (by: number) => {
	seen.far = Math.min(7, Math.max(1.4, seen.far * by));
};
canvas.addEventListener("pointerdown", (event) => {
	canvas.setPointerCapture(event.pointerId);
	held.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
canvas.addEventListener("pointermove", (event) => {
	const last = held.get(event.pointerId);
	if (!last) return;
	const before = apart();
	held.set(event.pointerId, { x: event.clientX, y: event.clientY });
	if (held.size > 1) return nearer(before / (apart() || before || 1));
	seen.turn -= (event.clientX - last.x) * 0.008;
	seen.up = Math.min(
		1.4,
		Math.max(-0.12, seen.up + (event.clientY - last.y) * 0.006),
	);
});
for (const over of ["pointerup", "pointercancel"] as const)
	canvas.addEventListener(over, ({ pointerId }) => held.delete(pointerId));
canvas.addEventListener(
	"wheel",
	(event) => {
		event.preventDefault();
		nearer(Math.exp(event.deltaY * 0.001));
	},
	{ passive: false },
);

choices(
	"names",
	names.map((it) => [it, shown[it][0]] as const),
	name,
	choose,
);
choices("deeds", deeds, deed, (one) => {
	deed = one;
	since = performance.now();
});
element("seed").addEventListener("input", redone);
element("back").addEventListener("click", () => choose(name));
element("any").addEventListener("click", () => {
	const seed = Math.floor(Math.random() * 10_000);
	(element("seed") as HTMLInputElement).value = String(seed);
	const random = randomOf(seed, 91);
	// (Most of what there is to choose, chosen by chance; how it is built is left near to its breed.)
	asked = Object.fromEntries(
		Object.entries(horseValues).flatMap(
			([value, own]): [string, number | string][] => {
				if (random() < 0.35) return [];
				if ("of" in own)
					return [[value, own.of[Math.floor(random() * own.of.length)]!]];
				const near = own.least < 0 ? 0.45 : 1;
				const { least, most, usual } = own;
				const any = least + (most - least) * random();
				return [[value, Number((usual + (any - usual) * near).toFixed(2))]];
			},
		),
	);
	fields();
	make();
});
choose(name);
requestAnimationFrame(draw);
