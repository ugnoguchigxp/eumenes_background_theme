/** The page on which a person is put together by hand. creator.ts makes one file of it. */
import * as THREE from "three";
import { type Asked, type Person, settled, short } from "./asked";
import { crowd } from "./crowd";
import { readModel } from "./model";
import { panels } from "./page-panels";
import { another, type Part, parts, reset, thrown } from "./page-parts";
import { thumbs } from "./page-thumbs";
import { by, el, icon, widgets } from "./page-ui";
import { type Aim, scene, type View } from "./scene";
import { understood } from "./understood";

const packedModel = by<HTMLScriptElement>("model").textContent!.trim();
const bytes = (base64: string) =>
	Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const zipped = bytes(packedModel);
const whole = new Response(
	new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip")),
);
const model = readModel(new Uint8Array(await whole.arrayBuffer()));

const canvas = by<HTMLCanvasElement>("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const stage = scene(renderer, model);
const little = thumbs(model);
const any = () => Math.floor(Math.random() * 1e6);

let person: Person;
/** As they were when they came: what "before" shows. */
let before: Person;
let part: Part = parts[0]!;
const held = new Set<string>();

// Where it is looked at from: `goal` is where the camera is on its way to.
/** What is looked at stands clear of the buttons above and below it. */
const room: Record<View, number> = {
	body: 1.14,
	upper: 1.14,
	lower: 1.14,
	feet: 1.1,
	bust: 1.1,
	hair: 1.2,
	face: 1.2,
	eyes: 1.4,
	mouth: 1.4,
};
let view: View = "body";
const eye: Required<Aim> = {
	at: new THREE.Vector3(0, 0.955, 0),
	size: 2.16,
	angle: 0.1,
	tilt: 0,
};
const goal = { angle: 0.1, tilt: 0, zoom: 1 };
let motion = "";
let turning = false;
let last = 0;
let second = 0;
let due = 0;
const draw = () => {
	due ||= requestAnimationFrame(frame);
};
const frame = (time: number) => {
	due = 0;
	const passed = Math.min(0.1, (time - last) / 1000);
	last = time;
	if (motion) stage.motions()[motion]!((second += passed));
	if (turning) {
		goal.angle += passed * 0.6;
		eye.angle += passed * 0.6;
	}
	const { at, size: own } = stage.spot(view);
	const size = own * room[view];
	const much = 1 - Math.exp(-passed * 11);
	const far =
		eye.at.distanceTo(at) +
		Math.abs(eye.size - size * goal.zoom) +
		Math.abs(eye.angle - goal.angle) +
		Math.abs(eye.tilt - goal.tilt);
	eye.at.lerp(at, much);
	eye.size += (size * goal.zoom - eye.size) * much;
	eye.angle += (goal.angle - eye.angle) * much;
	eye.tilt += (goal.tilt - eye.tilt) * much;
	const { width, height } = canvas;
	renderer.render(stage.all, stage.aim(eye, width / height, height));
	if (motion || turning || far > 0.0005) draw();
};
const size = () => {
	const { clientWidth, clientHeight } = canvas;
	renderer.setPixelRatio(Math.min(2, devicePixelRatio));
	renderer.setSize(clientWidth, clientHeight, false);
	draw();
};
const look = (to: View, angle = 0.1) => {
	view = to;
	// The nearest way round.
	const full = 2 * Math.PI;
	goal.angle = angle + full * Math.round((eye.angle - angle) / full);
	goal.tilt = 0;
	goal.zoom = 1;
	draw();
};

const said = by<HTMLElement>("said");
let shown: Person | undefined;
let waiting = 0;
const show = (who = person) => {
	shown = who;
	waiting ||= requestAnimationFrame(() => {
		waiting = 0;
		const made = stage.show(shown!, !!motion);
		said.textContent = `身長 ${(made.height * 100).toFixed(0)} cm・${shown!.age}歳`;
		draw();
	});
};

const past: string[] = [];
let place = -1;
const kept = () => {
	const text = JSON.stringify(short(person));
	if (text === past[place]) return;
	past.length = place + 1;
	past.push(text);
	if (past.length > 200) past.shift();
	place = past.length - 1;
	marks();
	address(text);
};
const address = (text: string) => {
	try {
		history.replaceState(null, "", `#${encodeURIComponent(text)}`);
	} catch {
		// Some browsers do not let a local file say where it is.
	}
};
const step = (by_: number) => {
	const to = past[place + by_];
	if (!to) return;
	place += by_;
	person = settled(understood(JSON.parse(to)));
	refreshed();
	marks();
	address(to);
};
const marks = () => {
	by<HTMLButtonElement>("undo").disabled = place <= 0;
	by<HTMLButtonElement>("redo").disabled = place >= past.length - 1;
};
const refreshed = () => {
	ui.all();
	little.stale();
	by<HTMLInputElement>("seed").value = String(person.seed);
	show();
};
const take = (to: Person, anew = true) => {
	person = to;
	if (anew) before = structuredClone(to);
	refreshed();
	kept();
};

const ui = widgets({
	picture: little.add,
	changed(done) {
		show();
		little.stale();
		by<HTMLInputElement>("seed").value = String(person.seed);
		if (done) kept();
	},
});

const read = (text: string): Asked | undefined => {
	try {
		return understood(JSON.parse(text));
	} catch {
		return undefined;
	}
};
const addressed = () => {
	try {
		return read(decodeURIComponent(location.hash.slice(1)));
	} catch {
		return undefined;
	}
};
person = settled({ seed: 12, ...addressed() });
before = structuredClone(person);

const open = (to: Part) => {
	part = to;
	for (const { name } of parts) {
		by(`panel-${name}`).toggleAttribute("hidden", name !== to.name);
		by(`tab-${name}`).setAttribute("aria-selected", String(name === to.name));
	}
	by("panels").scrollTop = 0;
	if (!by<HTMLInputElement>("still").checked) look(to.view, to.angle);
};
const inside = panels({
	ui,
	now: () => person,
	put: (to) => {
		person = to;
		before = structuredClone(to);
	},
});
for (const it of parts) {
	const tab = el(
		"button",
		{ type: "button", id: `tab-${it.name}` },
		icon(it.name),
		el("span", { textContent: it.label }),
	);
	tab.setAttribute("role", "tab");
	tab.addEventListener("click", () => {
		open(it);
	});
	by("tabs").append(tab);
	const button = (label: string, does: () => void) => {
		const one = el("button", { type: "button", textContent: label });
		one.addEventListener("click", does);
		return one;
	};
	const hold = el("button", { type: "button", className: "hold" });
	const mark = () => {
		const on = held.has(it.name);
		hold.replaceChildren(icon(on ? "held" : "free"), on ? "固定中" : "固定");
		hold.setAttribute("aria-pressed", String(on));
		tab.classList.toggle("held", on);
	};
	hold.title = "「別の人にする」で、ここだけ変えない";
	hold.addEventListener("click", () => {
		if (!held.delete(it.name)) held.add(it.name);
		mark();
	});
	mark();
	const panel = el(
		"section",
		{ id: `panel-${it.name}`, hidden: true },
		el(
			"header",
			{},
			el("h2", { textContent: it.label }),
			button("引き直す", () => {
				take(thrown(it, person, any()), false);
			}),
			button("元に戻す", () => {
				take(reset(it, person), false);
			}),
			hold,
		),
		...inside[it.name]!,
	);
	panel.setAttribute("role", "tabpanel");
	by("panels").append(panel);
}

const press = (name: string, does: () => void) => {
	by(name).addEventListener("click", does);
};
by("undo").append(icon("undo"));
by("redo").append(icon("redo"));
press("undo", () => {
	step(-1);
});
press("redo", () => {
	step(1);
});
document.addEventListener("keydown", (e) => {
	if (!(e.ctrlKey || e.metaKey) || e.target instanceof HTMLTextAreaElement)
		return;
	const key = e.key.toLowerCase();
	if (key !== "z" && key !== "y") return;
	e.preventDefault();
	step(key === "y" || e.shiftKey ? 1 : -1);
});
press("dice", () => {
	take(another(person, held, any()));
});
by<HTMLInputElement>("seed").addEventListener("change", (e) => {
	const seed = Math.trunc(Number((e.target as HTMLInputElement).value)) || 0;
	take(settled(understood({ seed })));
});

const compare = by<HTMLButtonElement>("before");
const back = (on: boolean) => () => {
	compare.setAttribute("aria-pressed", String(on));
	show(on ? before : person);
};
compare.addEventListener("pointerdown", back(true));
for (const it of ["pointerup", "pointerleave", "pointercancel"])
	compare.addEventListener(it, back(false));

for (const [name, to, angle] of [
	["see-face", "face", 0.3],
	["see-side", "face", 1.5],
	["see-body", "body", 0.3],
	["see-back", "body", Math.PI],
] as const)
	press(name, () => {
		look(to, angle);
	});
const moves = by<HTMLSelectElement>("motion");
moves.addEventListener("change", () => {
	motion = moves.value;
	// Who moves is seen whole.
	if (motion && !by<HTMLInputElement>("still").checked) look("body");
	second = 0;
	show();
});
by<HTMLInputElement>("turning").addEventListener("change", (e) => {
	turning = (e.target as HTMLInputElement).checked;
	draw();
});

const fingers = new Map<number, [number, number]>();
canvas.addEventListener("pointerdown", (e) => {
	canvas.setPointerCapture(e.pointerId);
	fingers.set(e.pointerId, [e.clientX, e.clientY]);
});
canvas.addEventListener("pointermove", (e) => {
	const was = fingers.get(e.pointerId);
	if (!was) return;
	const to: [number, number] = [e.clientX, e.clientY];
	const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
	if (other) {
		const far = ([x, y]: [number, number]) =>
			Math.max(20, Math.hypot(x - other[0], y - other[1]));
		zoom(far(was) / far(to));
	} else {
		goal.angle -= (to[0] - was[0]) * 0.009;
		goal.tilt = Math.min(
			1.2,
			Math.max(-0.5, goal.tilt + (to[1] - was[1]) * 0.006),
		);
	}
	fingers.set(e.pointerId, to);
	draw();
});
for (const it of ["pointerup", "pointercancel"] as const)
	canvas.addEventListener(it, (e) => {
		fingers.delete(e.pointerId);
	});
const zoom = (by_: number) => {
	goal.zoom = Math.min(3, Math.max(0.25, goal.zoom * by_));
	draw();
};
canvas.addEventListener(
	"wheel",
	(e) => {
		e.preventDefault();
		zoom(Math.exp(e.deltaY * 0.0012));
	},
	{ passive: false },
);

// Twelve in a row, to choose one of.
const row = by<HTMLDialogElement>("row");
const twelve = Array.from({ length: 12 }, () => {
	const picture = el("canvas", { width: 300, height: 600 });
	const button = el("button", { type: "button" }, picture);
	by("twelve").append(button);
	return { picture, button, who: person };
});
for (const one of twelve) {
	little.add(one.picture, { person: () => one.who, view: "body", angle: 0.2 });
	one.button.addEventListener("click", () => {
		row.close();
		take(structuredClone(one.who));
	});
}
const lineUp = () => {
	for (const [i, asked] of crowd(any(), 12).entries()) {
		twelve[i]!.who = settled(asked);
		twelve[i]!.picture.classList.remove("drawn");
	}
	little.stale();
};
press("line-up", () => {
	lineUp();
	row.showModal();
});
press("again", lineUp);

const save = (blob: Blob, name: string) => {
	const link = el("a", {
		href: URL.createObjectURL(blob),
		download: `person-${person.seed}.${name}`,
	});
	link.click();
	setTimeout(() => {
		URL.revokeObjectURL(link.href);
	}, 10_000);
};
press("png", () => {
	renderer.setPixelRatio(1);
	const wide = eye.size > 1.5 ? 0.5 : 1;
	renderer.setSize(2048 * wide, 2048, false);
	renderer.render(stage.all, stage.aim(eye, wide, 2048));
	// Not `toBlob`: it waits for idle moments, for seconds while little pictures are being drawn.
	const [, coded] = canvas.toDataURL("image/png").split(",");
	save(new Blob([bytes(coded!)], { type: "image/png" }), "png");
	size();
});
press("glb", async () => {
	const button = by<HTMLButtonElement>("glb");
	button.disabled = true;
	try {
		save(new Blob([await stage.file()], { type: "model/gltf-binary" }), "glb");
	} finally {
		button.disabled = false;
		show();
	}
});
const numbers = by<HTMLDialogElement>("numbers");
press("json", () => {
	by<HTMLTextAreaElement>("text").value = JSON.stringify(
		short(person),
		null,
		"\t",
	);
	by("wrong").textContent = "";
	numbers.showModal();
});
press("save-json", () => {
	save(
		new Blob([by<HTMLTextAreaElement>("text").value], {
			type: "application/json",
		}),
		"json",
	);
});
press("use", () => {
	const it = read(by<HTMLTextAreaElement>("text").value);
	by("wrong").textContent = it
		? ""
		: "読めない数値です。{ から } までを全部貼ってください。";
	if (!it) return;
	take(settled(it));
	numbers.close();
});
for (const it of document.querySelectorAll<HTMLButtonElement>("[data-close]"))
	it.addEventListener("click", () => {
		it.closest("dialog")!.close();
	});

new ResizeObserver(size).observe(canvas);
take(person);
size();
open(part);
document.body.classList.add("ready");
