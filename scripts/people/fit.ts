/**
 * Inverse face fitting from landmark coordinates or relative ratio z-scores into GNM origin weights + face dials,
 * with caricature amplification for cel-shaded likenesses.
 *
 * Library exports: measureFace, zScoresFromLandmarks, fitFace.
 * CLI usage:
 *   bun scripts/people/fit.ts --input=<landmarks-or-ratios.json> [--sex=1] [--caricature=1.3] [--out=<person.json>] [--preview=<webp>]
 *   bun scripts/people/fit.ts --photo=<front.webp> [--profile=<side.webp>] [--sex=1] [--caricature=1.3] [--out=<person.json>] [--preview=<webp>]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Asked } from "./asked";
import type { Origin } from "./choices";
import { faceDials } from "./dials";
import { type Model, readModel } from "./model";
import { understood } from "./understood";

export interface Point3D {
	x: number;
	y: number;
	z: number;
}

export interface FitOptions {
	/** Woman -1 to man 1. */
	sex?: number;
	/** Amplification factor on the residual above the fitted origin mean (1.0 = neutral, 1.3 = subtle caricature). */
	caricature?: number;
	/** L2 ridge penalty for the 29×100 dual least-squares solve. */
	ridge?: number;
	/** Optional seed to attach to the returned Asked object. */
	seed?: number;
	/** Output likeness axis value (0 to 1). */
	likeness?: number;
}

export interface FitResult {
	asked: Asked;
	origin: Partial<Record<Origin, number>>;
	residualZ: Record<string, number>;
	explainedError: number;
}

const FACE_KEYS = [
	"faceLength",
	"foreheadHeight",
	"cheekboneWidth",
	"jawWidth",
	"jawHeight",
	"templeWidth",
	"cheekFullness",
	"chinLength",
	"chinForward",
	"browRidge",
	"eyeOpening",
	"eyeWidth",
	"eyeSpacing",
	"eyeHeight",
	"eyeSlant",
	"eyeDepth",
	"browHeight",
	"noseLength",
	"noseWidth",
	"noseBridge",
	"noseForward",
	"noseUpturn",
	"mouthWidth",
	"mouthHeight",
	"upperLip",
	"lowerLip",
	"lipForward",
	"earLength",
	"earSpread",
] as const;

/** Mirror of ./measures.ts faceSizes using `model.marks` and a flat Float32Array vertex buffer. */
export function measureFace(
	model: Model,
	at: Float32Array,
): Record<string, number> {
	const m = (name: string) => {
		const v = model.marks[name];
		if (v === undefined) throw new Error(`no mark ${name}`);
		return v;
	};
	const gap = (plus: string[], minus: string[], axis: 0 | 1 | 2) => {
		const p = plus.map(m);
		const q = minus.map(m);
		return (
			p.reduce((a, v) => a + at[v * 3 + axis]!, 0) / p.length -
			q.reduce((a, v) => a + at[v * 3 + axis]!, 0) / q.length
		);
	};
	const pair = (name: string) => [`${name}_l`, `${name}_r`];
	const wide = (name: string) => gap([`${name}_l`], [`${name}_r`], 0);
	const eyeWide = (wide("eyeout") - wide("eyein")) / 2;
	return {
		faceLength: gap(["glabella"], ["chin"], 1),
		foreheadHeight: gap(["hairline"], ["glabella"], 1),
		cheekboneWidth: wide("zyg"),
		jawWidth: wide("gon"),
		jawHeight: gap(pair("gon"), ["chin"], 1),
		templeWidth: wide("temple"),
		cheekFullness: wide("cheek"),
		chinLength: gap(["lip4"], ["chin"], 1),
		chinForward: gap(["pogonion"], ["subnasale"], 2),
		browRidge: gap(["glabella"], ["forehead"], 2),
		eyeOpening: gap(pair("lidup"), pair("liddn"), 1),
		eyeWidth: eyeWide,
		eyeSpacing: (wide("eyeout") + wide("eyein")) / 2,
		eyeHeight: gap([...pair("eyein"), ...pair("eyeout")], ["nasion"], 1),
		eyeSlant: gap(pair("eyeout"), pair("eyein"), 1),
		eyeDepth: gap(pair("browmid"), pair("lidup"), 2),
		browHeight: gap(pair("browmid"), pair("lidup"), 1),
		noseLength: gap(["nasion"], ["subnasale"], 1),
		noseWidth: wide("ala"),
		noseBridge: gap(["bridge"], pair("eyein"), 2),
		noseForward: gap(["nosetip"], ["subnasale"], 2),
		noseUpturn: gap(["nosetip"], ["subnasale"], 1),
		mouthWidth: wide("mouth"),
		mouthHeight: gap(["subnasale"], ["lip2"], 1),
		upperLip: gap(["lip1"], ["lip2"], 1),
		lowerLip: gap(["lip3"], ["lip4"], 1),
		lipForward: gap(["lip2", "lip3"], ["subnasale"], 2),
		earLength: gap(pair("eartop"), pair("earbot"), 1),
		earSpread: wide("ear") - wide("zyg"),
	};
}

/** Standard MediaPipe Face Landmarker (468-point) indices matching GNM face marks. */
const MEDIAPIPE_MAP: Record<string, number> = {
	hairline: 10,
	forehead: 151,
	glabella: 9,
	nasion: 168,
	bridge: 6,
	nosetip: 4,
	subnasale: 2,
	lip1: 0,
	lip2: 13,
	lip3: 14,
	lip4: 17,
	pogonion: 199,
	chin: 152,
	ala_l: 358,
	ala_r: 129,
	mouth_l: 291,
	mouth_r: 61,
	eyein_l: 362,
	eyein_r: 133,
	eyeout_l: 263,
	eyeout_r: 33,
	lidup_l: 386,
	lidup_r: 159,
	liddn_l: 374,
	liddn_r: 145,
	browmid_l: 282,
	browmid_r: 52,
	zyg_l: 454,
	zyg_r: 234,
	gon_l: 397,
	gon_r: 172,
	temple_l: 389,
	temple_r: 162,
	cheek_l: 425,
	cheek_r: 205,
};

/**
 * Convert MediaPipe 468-point landmarks (image-like coords where x grows left-to-right, y down or up)
 * into z-scores relative to `model.at`, normalized by inter-ocular spacing.
 */
export function zScoresFromLandmarks(
	model: Model,
	landmarks: readonly Point3D[],
): Record<string, number> {
	if (landmarks.length < 460)
		throw new Error(`expected >= 460 landmarks, got ${landmarks.length}`);
	const ref = measureFace(model, model.at);
	// Detect whether y grows downward (image coords) and flip y and z to match model coords (+y up, +z forward).
	const flipY =
		landmarks[MEDIAPIPE_MAP.chin!]!.y > landmarks[MEDIAPIPE_MAP.hairline!]!.y
			? -1
			: 1;
	const pt = (name: string): Point3D => {
		const raw = landmarks[MEDIAPIPE_MAP[name]!]!;
		return { x: raw.x, y: raw.y * flipY, z: -raw.z };
	};
	const gap = (plus: string[], minus: string[], axis: "x" | "y" | "z") =>
		plus.reduce((s, n) => s + pt(n)[axis], 0) / plus.length -
		minus.reduce((s, n) => s + pt(n)[axis], 0) / minus.length;
	const wide = (name: string) =>
		Math.abs(pt(`${name}_l`).x - pt(`${name}_r`).x);
	const rawEyeSpacing = (wide("eyeout") + wide("eyein")) / 2 || 1;
	const scale = ref.eyeSpacing! / rawEyeSpacing;
	const pair = (name: string) => [`${name}_l`, `${name}_r`];
	const observed: Record<string, number> = {
		faceLength: gap(["glabella"], ["chin"], "y") * scale,
		foreheadHeight: gap(["hairline"], ["glabella"], "y") * scale,
		cheekboneWidth: wide("zyg") * scale,
		jawWidth: wide("gon") * scale,
		jawHeight: gap(pair("gon"), ["chin"], "y") * scale,
		templeWidth: wide("temple") * scale,
		cheekFullness: wide("cheek") * scale,
		chinLength: gap(["lip4"], ["chin"], "y") * scale,
		chinForward: gap(["pogonion"], ["subnasale"], "z") * scale,
		browRidge: gap(["glabella"], ["forehead"], "z") * scale,
		eyeOpening: gap(pair("lidup"), pair("liddn"), "y") * scale,
		eyeWidth: ((wide("eyeout") - wide("eyein")) / 2) * scale,
		eyeHeight:
			gap([...pair("eyein"), ...pair("eyeout")], ["nasion"], "y") * scale,
		eyeSlant: gap(pair("eyeout"), pair("eyein"), "y") * scale,
		eyeDepth: gap(pair("browmid"), pair("lidup"), "z") * scale,
		browHeight: gap(pair("browmid"), pair("lidup"), "y") * scale,
		noseLength: gap(["nasion"], ["subnasale"], "y") * scale,
		noseWidth: wide("ala") * scale,
		noseBridge: gap(["bridge"], pair("eyein"), "z") * scale,
		noseForward: gap(["nosetip"], ["subnasale"], "z") * scale,
		noseUpturn: gap(["nosetip"], ["subnasale"], "y") * scale,
		mouthWidth: wide("mouth") * scale,
		mouthHeight: gap(["subnasale"], ["lip2"], "y") * scale,
		upperLip: gap(["lip1"], ["lip2"], "y") * scale,
		lowerLip: gap(["lip3"], ["lip4"], "y") * scale,
		lipForward: gap(["lip2", "lip3"], ["subnasale"], "z") * scale,
	};
	const out: Record<string, number> = {};
	for (const row of model.measures.face) {
		const val = observed[row.name];
		if (val === undefined || !Number.isFinite(val) || row.spread <= 0) continue;
		out[row.name] = (val - ref[row.name]!) / row.spread;
	}
	return out;
}

/** Exact Euclidean projection of a vector onto the probability simplex { w >= 0, sum w = 1 }. */
function projectSimplex(v: number[]): number[] {
	const u = [...v].sort((a, b) => b - a);
	let cssv = 0;
	let rho = -1;
	for (let i = 0; i < u.length; i++) {
		cssv += u[i]!;
		if (u[i]! - (cssv - 1) / (i + 1) > 0) rho = i;
	}
	const theta =
		(u.slice(0, rho + 1).reduce((a, b) => a + b, 0) - 1) / (rho + 1);
	return v.map((x) => Math.max(0, x - theta));
}

/** Solve symmetric positive-definite linear system A x = b via Gaussian elimination with partial pivoting. */
export function solveLinear(A: number[][], b: number[]): number[] {
	const n = b.length;
	const M = A.map((row, i) => [...row, b[i]!]);
	for (let i = 0; i < n; i++) {
		let pivot = i;
		for (let r = i + 1; r < n; r++)
			if (Math.abs(M[r]![i]!) > Math.abs(M[pivot]![i]!)) pivot = r;
		if (pivot !== i) [M[i], M[pivot]] = [M[pivot]!, M[i]!];
		const diag = M[i]![i]!;
		if (Math.abs(diag) < 1e-12) continue;
		for (let c = i; c <= n; c++) M[i]![c]! /= diag;
		for (let r = 0; r < n; r++) {
			if (r === i) continue;
			const f = M[r]![i]!;
			for (let c = i; c <= n; c++) M[r]![c]! -= f * M[i]![c]!;
		}
	}
	return M.map((row) => row[n]!);
}

/**
 * Fit origin mixture weights (non-negative simplex) and residual GNM face z-scores with caricature amplification.
 */
export function fitFace(
	model: Model,
	zScores: Record<string, number>,
	options: FitOptions = {},
): FitResult {
	const sex = Math.max(-1, Math.min(1, options.sex ?? 1));
	const caricature = options.caricature ?? 1.3;
	const ridge = options.ridge ?? 0.35;
	const seed = options.seed ?? 1;
	const likeness = options.likeness ?? 0.9;

	const rows = model.measures.face.filter(
		(row) =>
			zScores[row.name] !== undefined && Number.isFinite(zScores[row.name]),
	);
	const m = rows.length;
	const names = model.origins.names as Origin[];
	const oCount = names.length;
	const target = rows.map((r) => zScores[r.name]!);

	// Step 1: predicted z-score vector for each origin mean at the given sex.
	const originPred: number[][] = names.map((_, o) => {
		const coef = Array.from({ length: 100 }, (_, i) => {
			const f = model.origins.female[o * 100 + i]!;
			const male = model.origins.male[o * 100 + i]!;
			return (f + male) / 2 + (male - f) * 1.05 * sex;
		});
		return rows.map((r) => {
			let sum = 0;
			for (let i = 0; i < r.by.length; i++) sum += r.by[i]! * coef[i]!;
			return sum;
		});
	});

	// Projected gradient descent on simplex to find origin weights minimizing ||P w - target||^2.
	let w = names.map(() => 1 / oCount);
	const step = 0.015;
	for (let iter = 0; iter < 400; iter++) {
		const err = Array.from({ length: m }, (_, i) => {
			let pred = 0;
			for (let o = 0; o < oCount; o++) pred += originPred[o]![i]! * w[o]!;
			return pred - target[i]!;
		});
		const grad = names.map((_, o) => {
			let g = 0;
			for (let i = 0; i < m; i++) g += originPred[o]![i]! * err[i]!;
			return g;
		});
		w = projectSimplex(w.map((val, o) => val - step * grad[o]!));
	}

	const origin: Partial<Record<Origin, number>> = {};
	names.forEach((name, o) => {
		const rounded = Math.round(w[o]! * 1000) / 1000;
		if (rounded > 0) origin[name] = rounded;
	});

	// Step 2: residual above the fitted origin mean, solved via dual ridge regression (B B^T + ridge I) alpha = r.
	const residual = Array.from({ length: m }, (_, i) => {
		let pred = 0;
		for (let o = 0; o < oCount; o++) pred += originPred[o]![i]! * w[o]!;
		return target[i]! - pred;
	});
	const K = Array.from({ length: m }, (_, i) =>
		Array.from({ length: m }, (_, j) => {
			let s = 0;
			const a = rows[i]!.by;
			const b = rows[j]!.by;
			for (let c = 0; c < a.length; c++) s += a[c]! * b[c]!;
			return s + (i === j ? ridge : 0);
		}),
	);
	const alpha = m ? solveLinear(K, residual) : [];
	const pca = new Float64Array(100);
	for (let i = 0; i < m; i++) {
		const by = rows[i]!.by;
		const a = alpha[i]!;
		for (let c = 0; c < by.length; c++) pca[c]! += by[c]! * a;
	}

	// Project regularized PCA coefficients back to the measured dials and amplify by `caricature`.
	const bounds = new Map<string, [number, number]>();
	for (const d of Object.values(faceDials).flat())
		bounds.set(d.name, [d.low, d.high]);

	const face: Record<string, number> = {};
	const residualZ: Record<string, number> = {};
	let sqErr = 0;
	for (let i = 0; i < m; i++) {
		const row = rows[i]!;
		let fitVal = 0;
		for (let c = 0; c < row.by.length; c++) fitVal += row.by[c]! * pca[c]!;
		sqErr += (residual[i]! - fitVal) ** 2;
		residualZ[row.name] = Math.round(fitVal * 1000) / 1000;
		const b = bounds.get(row.name);
		if (!b) continue;
		const amplified = fitVal * caricature;
		if (Math.abs(amplified) < 0.05) continue;
		face[row.name] =
			Math.round(Math.min(b[1], Math.max(b[0], amplified)) * 100) / 100;
	}

	const asked = understood({ seed, sex, likeness, origin, face });
	return {
		asked,
		origin,
		residualZ,
		explainedError: m ? Math.sqrt(sqErr / m) : 0,
	};
}

/** CLI entry point (runs only when executed directly). */
if (import.meta.main) {
	const args = process.argv.slice(2);
	const flags = new Map<string, string>();
	for (const a of args) {
		if (!a.startsWith("--")) continue;
		const [k, v = "true"] = a.slice(2).split("=");
		flags.set(k!, v);
	}
	const inputPath = flags.get("input");
	const photoPath = flags.get("photo");
	if (!inputPath && !photoPath) {
		console.error(
			"Usage: bun scripts/people/fit.ts --input=<landmarks-or-ratios.json> [--sex=1] [--caricature=1.3] [--out=<person.json>] [--preview=<webp>]\n   or: bun scripts/people/fit.ts --photo=<front.webp> [--profile=<side.webp>] [--sex=1] [--caricature=1.3] [--out=<person.json>] [--preview=<webp>]",
		);
		process.exit(1);
	}
	const sex = Number(flags.get("sex") ?? 1);
	const caricature = Number(flags.get("caricature") ?? 1.3);
	const seed = Number(flags.get("seed") ?? 1);
	const model = readModel(
		new Uint8Array(readFileSync(join(import.meta.dir, "people.bin"))),
	);

	let zScores: Record<string, number>;
	if (inputPath) {
		const raw = JSON.parse(readFileSync(inputPath, "utf8")) as unknown;
		if (Array.isArray(raw)) {
			zScores = zScoresFromLandmarks(model, raw as Point3D[]);
		} else if (raw && typeof raw === "object") {
			const obj = raw as Record<string, unknown>;
			zScores = Array.isArray(obj.landmarks)
				? zScoresFromLandmarks(model, obj.landmarks as Point3D[])
				: (obj as Record<string, number>);
		} else {
			throw new Error("Unsupported input JSON format");
		}
	} else {
		const base = process.env.LARM_BASE_URL;
		const token = process.env.LARM_API_TOKEN;
		if (!base || !token)
			throw new Error(
				"LARM_BASE_URL and LARM_API_TOKEN are required for --photo mode",
			);
		const home = new URL(base);
		let chosen = process.env.LARM_VLM_MODEL;
		if (!chosen) {
			const mRes = await fetch(new URL("/v1/models", home), {
				headers: { Authorization: `Bearer ${token}` },
			});
			const mJson = (await mRes.json()) as { data?: { id?: string }[] };
			chosen = mJson.data?.[0]?.id;
		}
		if (!chosen) throw new Error("No LARM VLM model available");
		const imgPart = (p: string) => {
			const bytes = readFileSync(p);
			const ext = p.toLowerCase().endsWith(".png")
				? "image/png"
				: p.toLowerCase().endsWith(".jpg") || p.toLowerCase().endsWith(".jpeg")
					? "image/jpeg"
					: "image/webp";
			return {
				type: "image_url",
				image_url: { url: `data:${ext};base64,${bytes.toString("base64")}` },
			};
		};
		const content: unknown[] = [imgPart(photoPath!)];
		const profilePath = flags.get("profile");
		if (profilePath) content.push(imgPart(profilePath));
		content.push({
			type: "text",
			text: `個人特定は一切せず、画像に写る顔の平均的な成人からの幾何偏差（z-score, -3.0〜+3.0）を次のキーで JSON オブジェクトのみ返してください: ${FACE_KEYS.join(", ")}`,
		});
		const res = await fetch(new URL("/v1/chat/completions", home), {
			method: "POST",
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				model: chosen,
				messages: [{ role: "user", content }],
				response_format: { type: "json_object" },
				temperature: 0.1,
			}),
		});
		if (!res.ok) throw new Error(`LARM VLM failed: ${res.status}`);
		const json = (await res.json()) as {
			choices?: { message?: { content?: string } }[];
		};
		zScores = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as Record<
			string,
			number
		>;
	}

	const result = fitFace(model, zScores, { sex, caricature, seed });
	const outPath = flags.get("out");
	if (outPath) {
		await Bun.write(outPath, `${JSON.stringify(result.asked, null, 2)}\n`);
		console.log(`Saved ${outPath} (rmse=${result.explainedError.toFixed(3)})`);
	} else {
		console.log(JSON.stringify(result, null, 2));
	}
	const previewPath = flags.get("preview");
	if (previewPath) {
		const { openStudio } = await import("./studio");
		const { shootFour } = await import("./likeness-sheet");
		const studio = await openStudio();
		try {
			await shootFour(studio, result.asked, previewPath);
			console.log(`Saved preview ${previewPath}`);
		} finally {
			await studio.close();
		}
	}
}
