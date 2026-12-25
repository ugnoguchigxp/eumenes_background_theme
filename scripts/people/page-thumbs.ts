/** Little pictures of people, drawn one by one while nothing else is to be done. */
import * as THREE from "three";
import type { Person } from "./asked";
import type { Model } from "./model";
import { scene, type View } from "./scene";

export interface Thumb {
	person: () => Person;
	view: View;
	angle?: number;
}
export function thumbs(model: Model) {
	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		preserveDrawingBuffer: true,
	});
	const stage = scene(renderer, model, 0.5);
	const all = new Map<HTMLCanvasElement, Thumb & { drawn: string }>();
	const seen = new Set<HTMLCanvasElement>();
	const watch = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries)
			seen[isIntersecting ? "add" : "delete"](target as HTMLCanvasElement);
		wake();
	});
	let due = 0;
	/** Pictures wait until the person has been left alone for a moment. */
	let quiet = 0;
	const wake = () => {
		// A breath between two, so that the page answers meanwhile.
		due ||= window.setTimeout(one, 4);
	};
	const one = () => {
		due = 0;
		const wait = quiet - performance.now();
		if (wait > 0) {
			due = window.setTimeout(one, wait);
			return;
		}
		for (const canvas of seen) {
			const it = all.get(canvas);
			if (!it) continue;
			const person = it.person();
			const now = JSON.stringify(person);
			if (now === it.drawn) continue;
			it.drawn = now;
			draw(canvas, person, it.view, it.angle ?? 0.3);
			wake();
			return;
		}
	};
	const draw = (
		canvas: HTMLCanvasElement,
		person: Person,
		view: View,
		angle: number,
	) => {
		const { width, height } = canvas;
		const { domElement } = renderer;
		// To set the size anew throws the picture's memory away, even when it stays the same.
		if (domElement.width !== width * 2 || domElement.height !== height * 2)
			renderer.setSize(width * 2, height * 2, false);
		stage.show(person);
		renderer.render(
			stage.all,
			stage.look(view, angle, width / height, height * 2),
		);
		const on = canvas.getContext("2d")!;
		on.imageSmoothingQuality = "high";
		on.drawImage(domElement, 0, 0, width, height);
		canvas.classList.add("drawn");
	};
	return {
		add(canvas: HTMLCanvasElement, it: Thumb) {
			all.set(canvas, { ...it, drawn: "" });
			watch.observe(canvas);
		},
		/** The person has changed. */
		stale() {
			quiet = performance.now() + 350;
			wake();
		},
	};
}
