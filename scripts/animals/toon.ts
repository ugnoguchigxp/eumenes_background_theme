/**
 * Cel-shading material & size-adaptive outline helpers for quadrupeds.
 * Outline thickness scales with shoulderHeight^0.7 so chihuahua and lion read equally cleanly.
 */
import * as THREE from "three";

export const ANIMAL_OUTLINE_COLOUR = "#3b322c";

export function outlineWidthFor(shoulderHeight: number): number {
	return 0.0045 * Math.pow(Math.max(0.12, shoulderHeight), 0.7);
}

export function createToonGradient(): THREE.DataTexture {
	const data = new Uint8Array([
		142,
		138,
		134,
		255, // shadow step (slightly warm-neutral)
		246,
		244,
		240,
		255, // lit step
	]);
	const tex = new THREE.DataTexture(data, 2, 1);
	tex.minFilter = THREE.NearestFilter;
	tex.magFilter = THREE.NearestFilter;
	tex.needsUpdate = true;
	return tex;
}

/** Builds an extruded inside-out outline shell geometry matching `at` and `normal`. */
export function buildOutlineGeometry(
	at: Float32Array,
	normal: Float32Array,
	index: Uint32Array,
	width: number,
): THREE.BufferGeometry {
	const outAt = new Float32Array(at.length);
	for (let i = 0; i < at.length; i++) {
		outAt[i] = at[i]! + normal[i]! * width;
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.BufferAttribute(outAt, 3));
	geo.setIndex(new THREE.BufferAttribute(index.slice(), 1));
	return geo;
}
