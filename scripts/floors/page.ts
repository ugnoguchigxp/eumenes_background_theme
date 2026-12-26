/** The page of floors: by hand, one kind with all its values; or drawn for ../floor.ts, which asks it for pictures. */
import { type WordedValues } from "../../src/algorithms/values";
import { floor } from "../../src/things/floor";
import { createFloorBench, type FloorValues } from "./bench";

const canvas = document.querySelector("canvas")!;
const bench = createFloorBench(canvas);
declare global {
	interface Window {
		floors?: typeof bench;
	}
}
window.floors = bench;

const still = location.search === "?still";
if (!still) {
	const list = document.querySelector("#values")!;
	const said = document.querySelector("#said")!;
	const now: Record<string, number | string> = {};
	let [turn, high, near] = [0.45, 0.6, 1];
	let size: readonly [number, number, number] = [1, 1, 1];
	const draw = () => {
		const far = Math.hypot(size[0], size[2]) * near * 1.1;
		bench.draw({
			eye: [
				Math.sin(turn) * Math.cos(high) * far,
				Math.sin(high) * far + 0.05,
				Math.cos(turn) * Math.cos(high) * far,
			],
			to: [0, size[1] * 0.35, 0],
		});
	};
	const make = () => {
		size = bench.make(now as FloorValues, 1);
		said.textContent = size.map((v) => `${v.toFixed(2)} m`).join(" × ");
		draw();
	};
	const values: WordedValues = floor.values;
	for (const [name, own] of Object.entries(values)) {
		const row = document.createElement("label");
		row.title = own.means;
		row.append(name);
		if ("of" in own) {
			const choice = document.createElement("select");
			for (const one of own.of) choice.append(new Option(one, one));
			choice.value = own.usual;
			choice.onchange = () => {
				now[name] = choice.value;
				make();
			};
			row.append(choice);
		} else if ("least" in own) {
			const slide = document.createElement("input");
			slide.type = "range";
			slide.min = `${own.least}`;
			slide.max = `${own.most}`;
			slide.step = `${(own.most - own.least) / 100}`;
			slide.value = `${own.usual}`;
			slide.oninput = () => {
				now[name] = Number(slide.value);
				make();
			};
			row.append(slide);
		}
		list.append(row);
	}
	const fit = () => {
		const { clientWidth, clientHeight } = canvas;
		bench.size(clientWidth * devicePixelRatio, clientHeight * devicePixelRatio);
		draw();
	};
	canvas.onpointermove = ({ buttons, movementX, movementY }) => {
		if (!buttons) return;
		turn -= movementX * 0.006;
		high = Math.min(1.5, Math.max(0.04, high + movementY * 0.005));
		draw();
	};
	canvas.onwheel = (event) => {
		event.preventDefault();
		near = Math.min(2, Math.max(0.08, near * Math.exp(event.deltaY * 0.001)));
		draw();
	};
	make();
	new ResizeObserver(fit).observe(canvas);
}
