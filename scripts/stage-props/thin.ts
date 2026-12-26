/** Takes away corners of a model that nobody misses: how far its skin may move for that is said for each stuff. */
import type { Document } from "@gltf-transform/core";
import { simplifyPrimitive } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";

/** An inch of the airliner (./jumbo.py) as it is on a stage (./jetliner.py). */
const INCH = 4.75 / 2702;
/**
 * By the beginning of a model's name, metres for each stuff of it; what is not here stays as it is. Of the airliner two
 * things lose their shape first: its wheels, among what is `mixed`, have six corners at 4.5 inches, and so have the
 * mouths of its engines, at 4.5 for what is painted and 10 for the metal in them. Its body bears 6.
 */
const spared: Readonly<Record<string, Readonly<Record<string, number>>>> = {
	"jetliner-": {
		"paint-body": 4 * INCH,
		"paint-fin": 5 * INCH,
		"paint-tips": 5 * INCH,
		"paint-engine": 2.5 * INCH,
		mixed: 3.8 * INCH,
		metal: 6 * INCH,
	},
};

/** (After corners that are the same have become one.) */
export async function thinned(name: string, document: Document) {
	const own = Object.entries(spared).find(([it]) => name.startsWith(it))?.[1];
	if (!own) return;
	await MeshoptSimplifier.ready;
	for (const mesh of document.getRoot().listMeshes())
		for (const it of mesh.listPrimitives()) {
			const far = own[it.getMaterial()!.getName()];
			if (!far) continue;
			const places = it.getAttribute("POSITION")!;
			const [low, high] = [places.getMin([]), places.getMax([])];
			const long = Math.max(...high.map((most, i) => most - low[i]!));
			// (Its edges stay: beyond them another stuff begins, and a sheet is nothing but edges.)
			simplifyPrimitive(it, {
				simplifier: MeshoptSimplifier,
				ratio: 0,
				error: far / long,
				lockBorder: true,
			});
		}
}
