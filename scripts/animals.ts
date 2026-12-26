/**
 * Single CLI entry for parametric quadrupeds (matches knip.json `scripts/*.ts` entry rule).
 *
 * Subcommands:
 *   bun scripts/animals.ts make --species shiba --seed 12 --out verification-reports/animals/shiba.glb [--plain]
 *   bun scripts/animals.ts look [lineup-17 golden scale-compare patterns gaits crowd-36]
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
	let parsedSeed: number | undefined;
	if (values.seed !== undefined) {
		const n = Number(values.seed);
		if (!Number.isInteger(n) || n < 0) {
			console.error(
				`Invalid --seed: ${values.seed} (must be non-negative integer)`,
			);
			process.exit(1);
		}
		parsedSeed = n;
	}
	await runMake({
		species: values.species,
		seed: parsedSeed,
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
	if (!Number.isInteger(count) || count <= 0) {
		console.error(`Invalid count: ${rest[0]} (must be positive integer)`);
		process.exit(1);
	}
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
	const testSpecies = ALL_SPECIES_NAMES;
	const studio = await openAnimalStudio(DEFAULT_ANIMALS_BIN);
	let failed = false;
	const sheetEntries: Array<{ label: string; glbBase64: string }> = [];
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
			const warnMsgs = report.issues.messages.filter((m) => m.severity === 1);
			const warns = warnMsgs.length;
			const nonRootWarns = warnMsgs.filter(
				(m) => m.code === "NODE_SKINNED_MESH_NON_ROOT",
			).length;
			const warnCodes = [...new Set(warnMsgs.map((m) => m.code))];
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
								walkHeightPct: number;
								contactCounts: number[];
								walkMinToeY: number;
								verts: number;
								tris: number;
							}>;
						}
					).verifyGlbRuntime(data, h),
				[b64, s.shoulderHeight] as const,
			);
			const walkSpeed = rt.clips.find((c) => c.name === "walk")?.speed ?? 0;
			sheetEntries.push({
				label: `${sp} (${(bytes.length / 1024).toFixed(1)}KB, ${Math.round(rt.tris)}t)`,
				glbBase64: b64,
			});
			console.log(
				`[GLB] ${sp.padEnd(10)} ${(bytes.length / 1024).toFixed(1).padStart(5)}KB ` +
					`v=${rt.verts} t=${Math.round(rt.tris)} ` +
					`export=${exportMs.toFixed(0)}ms errors=${errors} warns=${warns} ` +
					`nonRoot=${nonRootWarns} clips=${rt.clips.length} walkSpeed=${walkSpeed.toFixed(2)}m/s ` +
					`slip=${rt.walkSlipPct.toFixed(2)}% height=${rt.walkHeightPct.toFixed(2)}% count=${rt.contactCounts.join("/")} minToeY=${rt.walkMinToeY.toFixed(4)}m` +
					(warnCodes.length ? ` warnCodes=[${warnCodes.join(",")}]` : ""),
			);
			if (
				errors > 0 ||
				nonRootWarns > 0 ||
				rt.clips.length !== 6 ||
				rt.contactCounts.length !== 4 ||
				!(rt.walkSlipPct < 0.5 && rt.walkHeightPct < 0.5)
			) {
				failed = true;
			}
		}
		if (sheetEntries.length > 0) {
			const dataUrl = await studio.page.evaluate(
				(items) =>
					(
						window as unknown as {
							renderGlbSheet: (
								e: Array<{ label: string; glbBase64: string }>,
							) => Promise<string>;
						}
					).renderGlbSheet(items),
				sheetEntries,
			);
			const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
			await Bun.write(
				"verification-reports/animals/glb-compare.webp",
				Buffer.from(b64, "base64"),
			);
			console.log("Rendered verification-reports/animals/glb-compare.webp");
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
	if (failed) process.exit(1);
} else {
	console.error(
		"Usage: bun scripts/animals.ts <make|look|creator|reduce|check-many|verify-glb> [...args]",
	);
	process.exit(1);
}
