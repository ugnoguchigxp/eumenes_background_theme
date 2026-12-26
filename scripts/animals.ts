/**
 * Single CLI entry for parametric quadrupeds (matches knip.json `scripts/*.ts` entry rule).
 *
 * Subcommands:
 *   bun scripts/animals.ts make --species shiba --seed 12 --out verification-reports/animals/shiba.glb [--plain]
 *   bun scripts/animals.ts look [lineup-16 scale-compare patterns gaits crowd-36]
 *   bun scripts/animals.ts creator
 *   bun scripts/animals.ts reduce [rawDir] [outPath]
 *   bun scripts/animals.ts check-many [count]
 *   bun scripts/animals.ts verify-glb
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { validateBytes } from "gltf-validator";
import { inspectGeometry, makeAnimal } from "./animals/animal";
import { settled } from "./animals/asked";
import { runCreator } from "./animals/creator";
import { runLook } from "./animals/look";
import { runMake } from "./animals/make";
import { readAnimalBank } from "./animals/model";
import { ALL_SPECIES_NAMES, another } from "./animals/species";
import { DEFAULT_ANIMALS_BIN, openAnimalStudio } from "./animals/studio";

const cmd = process.argv[2];
const rest = process.argv.slice(3);

if (cmd === "make") {
	const { values } = parseArgs({
		args: rest,
		options: {
			species: { type: "string" },
			seed: { type: "string" },
			json: { type: "string" },
			out: { type: "string" },
			plain: { type: "boolean" },
			bin: { type: "string" },
		},
	});
	await runMake({
		species: values.species,
		seed: values.seed ? Number(values.seed) : undefined,
		json: values.json,
		out: values.out,
		plain: values.plain,
		bin: values.bin,
	});
} else if (cmd === "look") {
	await runLook(rest);
} else if (cmd === "creator") {
	await runCreator(rest[0] ?? DEFAULT_ANIMALS_BIN, rest[1]);
} else if (cmd === "reduce") {
	const proc = Bun.spawnSync(["bun", "scripts/animals/reduce.ts", ...rest], {
		stdout: "inherit",
		stderr: "inherit",
	});
	process.exit(proc.exitCode);
} else if (cmd === "check-many") {
	const count = Number(rest[0] ?? 1000);
	const bank = readAnimalBank(
		new Uint8Array(await Bun.file(DEFAULT_ANIMALS_BIN).arrayBuffer()),
	);
	let nans = 0;
	let degens = 0;
	let viols = 0;
	let totalMs = 0;
	let lrFail = 0;
	for (let i = 0; i < count; i++) {
		const sp = ALL_SPECIES_NAMES[i % ALL_SPECIES_NAMES.length]!;
		const v = another(sp, i * 31 + 1);
		const s = settled({
			species: v.species,
			seed: v.seed,
			shoulderHeight: v.shoulderHeight,
			dials: v.dials,
			coat: { baseColour: v.baseColour, subColour: v.subColour },
		});
		const a = makeAnimal(bank, s, { applyPose: false, includePieces: false });
		const info = inspectGeometry(a);
		nans += info.nanCount;
		degens += info.degenerateTris;
		viols += a.violations.length;
		if (!(info.leftEarMeanX > 0 && info.rightEarMeanX < 0)) lrFail++;
		totalMs += a.ms;
	}
	console.log(
		`check-many (${count}): avgCore=${(totalMs / count).toFixed(2)}ms, ` +
			`nan=${nans}, degen=${degens}, headViolations=${viols}, lrFail=${lrFail}`,
	);
	if (nans || degens || viols || lrFail) process.exit(1);
} else if (cmd === "verify-glb") {
	const outDir = "verification-reports/animals/glb";
	mkdirSync(outDir, { recursive: true });
	const testSpecies = [
		"chihuahua",
		"dachshund",
		"shiba",
		"wolf",
		"cat",
		"lion",
		"deer",
		"sheep",
	];
	const studio = await openAnimalStudio(DEFAULT_ANIMALS_BIN);
	try {
		let shibaB64 = "";
		for (const sp of testSpecies) {
			const s = settled({ species: sp, seed: 5, sex: 0.85 });
			const t0 = performance.now();
			const bytes = await studio.exportGlb(s, false);
			const exportMs = performance.now() - t0;
			const outFile = join(outDir, `${sp}.glb`);
			await Bun.write(outFile, bytes);

			const report = await validateBytes(bytes);
			const errors = report.issues.messages.filter(
				(m) => m.severity === 0,
			).length;
			const warns = report.issues.messages.filter(
				(m) => m.severity === 1,
			).length;
			const b64 = Buffer.from(bytes).toString("base64");
			if (sp === "shiba") shibaB64 = b64;
			const rt = await studio.page.evaluate(
				([data, h]) =>
					(
						window as unknown as {
							verifyGlbRuntime: (
								d: string,
								sh: number,
							) => Promise<{
								clips: Array<{ name: string; duration: number; speed: number }>;
								walkSlipPct: number;
								walkMinToeY: number;
							}>;
						}
					).verifyGlbRuntime(data, h),
				[b64, s.shoulderHeight] as const,
			);
			const walkSpeed = rt.clips.find((c) => c.name === "walk")?.speed ?? 0;
			console.log(
				`[GLB] ${sp.padEnd(10)} ${(bytes.length / 1024).toFixed(0).padStart(4)}KB ` +
					`export=${exportMs.toFixed(0)}ms errors=${errors} warns=${warns} ` +
					`clips=${rt.clips.length} walkSpeed=${walkSpeed.toFixed(2)}m/s ` +
					`slip=${rt.walkSlipPct.toFixed(2)}% minToeY=${rt.walkMinToeY.toFixed(4)}m`,
			);
		}
		if (shibaB64) {
			const fps = await studio.page.evaluate(
				(d) =>
					(
						window as unknown as { bench30Fps: (x: string) => Promise<number> }
					).bench30Fps(d),
				shibaB64,
			);
			console.log(
				`[BENCH] 30x shiba walking @ 1920x1080: ${fps.toFixed(1)} fps`,
			);
		}
	} finally {
		await studio.close();
	}
} else {
	console.error(
		"Usage: bun scripts/animals.ts <make|look|creator|reduce|check-many|verify-glb> [...args]",
	);
	process.exit(1);
}
