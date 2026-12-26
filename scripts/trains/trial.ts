/**
 * The trial of ../src/algorithms/train as OBJ files Blender reads, one a kind, with a material a part.
 *   bun scripts/trains/trial.ts
 * What it makes goes to verification-reports/trains (not kept by git). The pictures are made by
 * scripts/blender.ts with render.py beside this, then turned to WebP here.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	train,
	trainKinds,
	trainNames,
	trainParts,
} from "../../src/algorithms/train";

const out = join(import.meta.dir, "../../verification-reports/trains");
mkdirSync(out, { recursive: true });
const tints: Record<string, string> = {
	body: "0.62 0.64 0.63",
	glass: "0.16 0.20 0.22",
	frame: "0.22 0.22 0.23",
	accent: "0.45 0.30 0.28",
	gear: "0.28 0.24 0.22",
};
for (const name of trainNames) {
	const mesh = train(trainKinds[name], 7);
	const lines = [`mtllib ${name}.mtl`, `o ${name}`];
	let part = -1;
	for (let i = 0; i < mesh.position.length; i += 3)
		lines.push(
			`v ${mesh.position[i]!.toFixed(4)} ${mesh.position[i + 1]!.toFixed(4)} ${mesh.position[i + 2]!.toFixed(4)}`,
		);
	for (let t = 0; t < mesh.index.length; t += 3) {
		const own = mesh.extra.part!.data[mesh.index[t]!]!;
		if (own !== part) {
			part = own;
			lines.push(`usemtl ${trainParts[part]}`);
		}
		lines.push(
			`f ${mesh.index[t]! + 1} ${mesh.index[t + 1]! + 1} ${mesh.index[t + 2]! + 1}`,
		);
	}
	writeFileSync(join(out, `${name}.obj`), lines.join("\n"));
	writeFileSync(
		join(out, `${name}.mtl`),
		Object.entries(tints)
			.map(([m, rgb]) => `newmtl ${m}\nKd ${rgb}\nKs 0.2 0.2 0.2\nNs 24`)
			.join("\n\n"),
	);
	console.log(`[trains] ${name}: ${mesh.index.length / 3} triangles`);
}
