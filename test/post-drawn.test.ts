/**
 * The sun's shadow map on a real renderer and the stand-in card: where its casters are drawn, and what
 * a card that cannot hold the map, or a sun straight overhead, does to it.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	BoxGeometry,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import { createSunShadows } from "../src/parts/sun-shadows";
import { walkShadowMap } from "../src/places/nature/shadows";
import { standIn } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

const noon = atmosphere(
	inputsOf(new Date(2026, 6, 14, 12), {
		time: "day",
		season: "summer",
		weather: "clear",
	}),
);

function shadows(prepare?: (renderer: WebGLRenderer) => void) {
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	const card = page.cards.at(-1)!;
	const empty = card.held();
	prepare?.(renderer);
	const shared = {
		uShadowMap: { value: null as unknown },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
	};
	const made = createSunShadows(renderer, shared, walkShadowMap);
	const box = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
	made.casters.add(box);
	const aim = (sun = noon.sun) =>
		made.aim({ ...noon, sun }, new Vector3(3, 0, 4), new Vector3());
	function dispose() {
		made.dispose();
		box.geometry.dispose();
		box.material.dispose();
		renderer.dispose();
		expect(card.held().Framebuffer).toBe(empty.Framebuffer);
		expect(card.held().Buffer).toBeUndefined();
	}
	return { renderer, card, shared, made, aim, dispose };
}

test("the casters are drawn into the sun's map, and the picture drawn into before is put back", () => {
	const { renderer, card, shared, made, aim, dispose } = shadows();
	expect(shared.uShadowMap.value).not.toBeNull();
	const own = new WebGLRenderTarget(8, 8);
	renderer.setRenderTarget(own);
	renderer.autoClear = false;
	expect(aim()).toBe(true);
	expect(shared.uShadowStrength.value).toBeGreaterThan(0.5);
	const from = card.draws.length;
	made.draw();
	expect(card.draws.slice(from)).toHaveLength(1);
	expect(card.draws.at(-1)!.into).not.toBeNull();
	expect(renderer.getRenderTarget()).toBe(own);
	expect(renderer.autoClear).toBe(false);
	own.dispose();
	dispose();
});

test("under a sun straight overhead the map still has a way round", () => {
	const { shared, made, aim, dispose } = shadows();
	expect(aim([0, 1, 0])).toBe(true);
	made.draw();
	const numbers = shared.uShadowMatrix.value.elements;
	expect(numbers.every(Number.isFinite)).toBe(true);
	// Straight down: a step up in the land does not move where it falls on the map.
	const low = new Vector3(5, 0, 7).applyMatrix4(shared.uShadowMatrix.value);
	const high = new Vector3(5, 9, 7).applyMatrix4(shared.uShadowMatrix.value);
	expect(high.x).toBeCloseTo(low.x, 6);
	expect(high.y).toBeCloseTo(low.y, 6);
	expect(high.z).toBeLessThan(low.z);
	dispose();
});

test("a card that cannot hold the map draws no shadows and keeps nothing of it", () => {
	const failing: ((renderer: WebGLRenderer) => void)[] = [
		(renderer) =>
			Object.assign(renderer.getContext(), { checkFramebufferStatus: () => 0 }),
		(renderer) =>
			Object.assign(renderer.getContext(), {
				checkFramebufferStatus: () => {
					throw new Error("lost");
				},
			}),
		(renderer) => Object.assign(renderer.capabilities, { isWebGL2: false }),
	];
	for (const prepare of failing) {
		const { card, shared, made, aim, dispose } = shadows(prepare);
		expect(shared.uShadowMap.value).toBeNull();
		expect(aim()).toBe(false);
		expect(shared.uShadowStrength.value).toBe(0);
		const from = card.draws.length;
		made.draw();
		expect(card.draws).toHaveLength(from);
		dispose();
	}
});
