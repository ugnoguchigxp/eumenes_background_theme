/** The page on which the paint of an airliner is tried out by hand; `window.liveries` is what pictures are taken with. */
import {
	DirectionalLight,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { drawnModel } from "../../src/props/modelled";
import { livery } from "../../src/props/modelled/livery";
import { valueOf, wordOf } from "../play/japanese";
import { choices, fieldOf } from "../trying/fields";

type Given = Record<string, number | string>;
/** Some to begin with. None is that of an airline. */
const samples: Record<string, Given> = {
	ふつう: {},
	無地: { livery: "unpainted", fin: "unpainted", engines: "unpainted" },
	空色: {
		livery: "upper-half",
		paintline: 0.44,
		hue: 235,
		darkness: 0.46,
		piping: 95,
		fin: "slanted",
	},
	紺の腹: { livery: "lower-half", paintline: 0.3, darkness: 0.84, piping: 25 },
	夕焼け: {
		livery: "tail-end",
		paintline: 0.46,
		hue: 25,
		darkness: 0.56,
		piping: 95,
		fin: "all-over",
	},
	若葉: { livery: "all-over", hue: 150, darkness: 0.4, piping: 95 },
};

const element = (id: string) => document.getElementById(id)!;
const canvas = document.createElement("canvas");
element("picture").append(canvas);
const renderer = new WebGLRenderer({
	canvas,
	antialias: true,
	preserveDrawingBuffer: true,
});
renderer.setClearColor("#a9bccb");
const scene = new Scene();
const lamp = new DirectionalLight("#fff4e2", 3.1);
scene.add(lamp);
const camera = new PerspectiveCamera(20, 16 / 9, 0.05, 80);

let values: Given = {};
let does = "lands";
let turn = -40;
let shown: ReturnType<ReturnType<typeof drawnModel>> | undefined;
let wanted = 0;

function draw() {
	const a = (turn * Math.PI) / 180;
	camera.position.set(Math.sin(a), 0.14, Math.cos(a)).multiplyScalar(13);
	camera.lookAt(0, -0.3, 0);
	lamp.position.set(Math.sin(a - 0.7), 1.1, Math.cos(a - 0.7));
	renderer.render(scene, camera);
}
/** Paints it anew; the one before it stays until that is done. */
async function painted() {
	const own = ++wanted;
	const next = drawnModel("jetliner")({ does, ...values });
	await next.ready;
	if (own !== wanted) return next.dispose();
	shown?.object.removeFromParent();
	shown?.dispose();
	shown = next;
	scene.add(next.object);
	next.object.updateMatrixWorld(true);
	draw();
}
function changed() {
	element("code").textContent = JSON.stringify(
		{ prop: "jetliner", values: { does, ...values } },
		null,
		1,
	);
	element("command").textContent = [
		"bun scripts/stage-props/livery.ts",
		`--does=${does}`,
		...Object.entries(values).map(([name, value]) => `--${name}=${value}`),
	].join(" ");
	return painted();
}
function choose(given: Given) {
	values = { ...given };
	element("values").replaceChildren(
		...Object.entries(livery).map(([name, own]) =>
			fieldOf(
				name,
				own,
				{ valueOf, wordOf: (_, word) => wordOf(word) },
				values,
				() => void changed(),
			),
		),
	);
	return changed();
}
choices(
	"names",
	Object.keys(samples).map((name) => [name, name] as const),
	"ふつう",
	(name) => void choose(samples[name]!),
);
choices(
	"does",
	["lands", "flies"].map((word) => [word, wordOf(word)] as const),
	does,
	(word) => {
		does = word;
		void changed();
	},
);
canvas.addEventListener("pointermove", ({ buttons, movementX }) => {
	if (!buttons) return;
	turn -= movementX * 0.4;
	draw();
});
new ResizeObserver(() => {
	const wide = canvas.clientWidth;
	renderer.setPixelRatio(Math.min(2, devicePixelRatio));
	renderer.setSize(wide, (wide * 9) / 16, false);
	draw();
}).observe(canvas);
declare global {
	interface Window {
		liveries?: { ready: Promise<void> };
	}
}
window.liveries = { ready: choose({}) };
