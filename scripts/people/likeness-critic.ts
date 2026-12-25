/**
 * Multimodal critics for likeness tuning.
 * - `llm` (default): invokes `claude` CLI in an isolated temp dir with JSON schema output.
 * - `larm` (optional): calls LARM OpenAI-compatible chat completions endpoint using env vars only.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type CriticKind = "llm" | "larm" | "both" | "two-stage";

export interface GeometryObservation {
	eyeAspect: string;
	browGap: string;
	noseProfile: string;
	jawAndCheeks: string;
	hairlineAndVolume: string;
	midShotReadability: string;
	topDiffs: string[];
}

export interface FeatureCard {
	id: string;
	name: string;
	age: number;
	era?: string;
	summary: string;
	faceShape: string;
	eyesAndBrows: string;
	noseAndMouth: string;
	hairAndHairline: string;
	beardAndGlasses: string;
	buildAndStyle: string;
	topMarkers: [string, string, string];
}

export interface Critique {
	gaps: string[];
	patch: Record<string, unknown>;
	notes: string;
}

export interface BlindGuess {
	bestId: string;
	freeGuess: string;
	confidence: number;
	reasons: string[];
}

const DEFAULT_MODEL = "claude-fable-5-2";
const TIMEOUT_MS = 240_000;

interface ClaudeResult<T> {
	type: string;
	is_error?: boolean;
	result?: string;
	structured_output?: T;
}

async function askClaude<T>(
	system: string,
	content: unknown[],
	schema: object,
	model = DEFAULT_MODEL,
): Promise<T> {
	const empty = mkdtempSync(join(tmpdir(), "likeness-"));
	try {
		const run = Bun.spawn(
			[
				"claude",
				"--print",
				"--model",
				model,
				"--effort",
				"low",
				"--system-prompt",
				system,
				"--tools",
				"",
				"--setting-sources",
				"",
				"--strict-mcp-config",
				"--no-session-persistence",
				"--input-format",
				"stream-json",
				"--output-format",
				"stream-json",
				"--verbose",
				"--json-schema",
				JSON.stringify(schema),
			],
			{
				cwd: empty,
				stdin: new Blob([
					`${JSON.stringify({ type: "user", message: { role: "user", content } })}\n`,
				]),
				stdout: "pipe",
				stderr: "pipe",
				timeout: TIMEOUT_MS,
				killSignal: "SIGKILL",
			},
		);
		const [out, wrong, code] = await Promise.all([
			new Response(run.stdout).text(),
			new Response(run.stderr).text(),
			run.exited,
		]);
		const said = out
			.split("\n")
			.filter(Boolean)
			.map((line) => JSON.parse(line) as ClaudeResult<T>)
			.find(({ type }) => type === "result");
		if (!said || said.is_error || !said.structured_output)
			throw new Error(
				`claude ended with ${run.signalCode ?? code}: ${said?.result ?? wrong}`,
			);
		return said.structured_output;
	} finally {
		rmSync(empty, { recursive: true });
	}
}

export function hasLarm(): boolean {
	return !!(process.env.LARM_BASE_URL && process.env.LARM_API_TOKEN);
}

async function askLarm<T>(
	system: string,
	parts: Array<
		| { type: "text"; text: string }
		| { type: "image_url"; image_url: { url: string } }
	>,
): Promise<T> {
	const base = process.env.LARM_BASE_URL;
	const token = process.env.LARM_API_TOKEN;
	if (!base || !token)
		throw new Error(
			"LARM_BASE_URL and LARM_API_TOKEN must be set to use --critic=larm",
		);
	const model = process.env.LARM_VLM_MODEL;
	const home = new URL(base);
	let chosen = model;
	if (!chosen) {
		const res = await fetch(new URL("/v1/models", home), {
			headers: { Authorization: `Bearer ${token}` },
		});
		if (!res.ok) throw new Error(`LARM /v1/models failed: ${res.status}`);
		const json = (await res.json()) as { data?: { id?: string }[] };
		chosen = json.data?.[0]?.id;
		if (!chosen)
			throw new Error("LARM_VLM_MODEL is not set and /v1/models is empty");
	}
	const answer = await fetch(new URL("/v1/chat/completions", home), {
		method: "POST",
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: chosen,
			messages: [
				{ role: "system", content: system },
				{ role: "user", content: parts },
			],
			response_format: { type: "json_object" },
			temperature: 0.2,
		}),
	});
	if (!answer.ok) {
		const text = await answer.text();
		throw new Error(
			`LARM VLM failed (${answer.status}): ${text.slice(0, 300)}`,
		);
	}
	const data = (await answer.json()) as {
		choices?: { message?: { content?: string } }[];
	};
	const raw = data.choices?.[0]?.message?.content;
	if (!raw) throw new Error("LARM VLM returned empty content");
	return JSON.parse(raw) as T;
}

const imageBlock = (bytes: Uint8Array, mediaType = "image/webp") => ({
	type: "image" as const,
	source: {
		type: "base64" as const,
		media_type: mediaType,
		data: Buffer.from(bytes).toString("base64"),
	},
});

const larmImage = (bytes: Uint8Array, mediaType = "image/webp") => ({
	type: "image_url" as const,
	image_url: {
		url: `data:${mediaType};base64,${Buffer.from(bytes).toString("base64")}`,
	},
});

const cardSchema = {
	type: "object",
	additionalProperties: false,
	required: [
		"id",
		"name",
		"age",
		"summary",
		"faceShape",
		"eyesAndBrows",
		"noseAndMouth",
		"hairAndHairline",
		"beardAndGlasses",
		"buildAndStyle",
		"topMarkers",
	],
	properties: {
		id: { type: "string" },
		name: { type: "string" },
		age: { type: "number" },
		era: { type: "string" },
		summary: { type: "string" },
		faceShape: { type: "string" },
		eyesAndBrows: { type: "string" },
		noseAndMouth: { type: "string" },
		hairAndHairline: { type: "string" },
		beardAndGlasses: { type: "string" },
		buildAndStyle: { type: "string" },
		topMarkers: {
			type: "array",
			items: { type: "string" },
			minItems: 3,
			maxItems: 3,
		},
	},
};

export async function makeFeatureCard(
	input: { id: string; name: string; age: number; era?: string },
	refImage?: { bytes: Uint8Array; mediaType: string },
): Promise<FeatureCard> {
	const system = `あなたはセル調の似顔絵キャラクター設計者です。指定された実在人物（年代）の特徴を、3Dキャラクリエイトの数値と記号パーツへ落とすための「特徴カード」に簡潔に日本語でまとめてください。topMarkers には一目で本人と分かる上位3つの記号を挙げてください。`;
	const content: unknown[] = [
		...(refImage ? [imageBlock(refImage.bytes, refImage.mediaType)] : []),
		{
			type: "text",
			text: `id: ${input.id}\n人物名: ${input.name}\n年齢: ${input.age}\n年代・補足: ${input.era ?? "なし"}`,
		},
	];
	return askClaude<FeatureCard>(system, content, cardSchema);
}

const critiqueSchema = {
	type: "object",
	additionalProperties: false,
	required: ["gaps", "patch", "notes"],
	properties: {
		gaps: { type: "array", items: { type: "string" } },
		patch: { type: "object" },
		notes: { type: "string" },
	},
};

const observationSchema = {
	type: "object",
	additionalProperties: false,
	required: [
		"eyeAspect",
		"browGap",
		"noseProfile",
		"jawAndCheeks",
		"hairlineAndVolume",
		"midShotReadability",
		"topDiffs",
	],
	properties: {
		eyeAspect: { type: "string" },
		browGap: { type: "string" },
		noseProfile: { type: "string" },
		jawAndCheeks: { type: "string" },
		hairlineAndVolume: { type: "string" },
		midShotReadability: { type: "string" },
		topDiffs: { type: "array", items: { type: "string" } },
	},
};

/**
 * Pure geometric & silhouette observation (avoids personal-identity refusal policies).
 * Ideal for LARM local VLM comparing a rendered 5-view sheet against a reference photo.
 */
export async function observeGeometry(
	backend: "llm" | "larm",
	{
		sheet,
		refImage,
		card,
	}: {
		sheet: Uint8Array;
		refImage?: { bytes: Uint8Array; mediaType: string };
		card?: FeatureCard;
	},
): Promise<GeometryObservation> {
	const system = `あなたは3Dキャラクター造形の幾何検査官です。実在人物の個人特定は一切行わず、与えられた5面図（左から正面0°・斜め28°・横顔80°・上半身14°・舞台中景35°）のパーツ比率・横顔シルエット・中景での視認性だけを${refImage ? "参照写真と比較して" : "設計仕様と比較して"}日本語で客観的にJSON出力してください。
確認項目：eyeAspect(目の縦横比・開き・垂れ/つり), browGap(眉と目の距離・太さ), noseProfile(横顔の鼻筋・高さ・長さ・鼻先), jawAndCheeks(輪郭・頬骨・顎先・えらの角), hairlineAndVolume(生え際・M字後退・髪の広がり/馴染み), midShotReadability(一番右の中景コマで眼鏡・髪・ひげ・輪郭の特徴が残るか), topDiffs(直す優先順位が高い幾何差3点)。`;
	const text = card
		? `目標の造形仕様（特徴メモ）:\nfaceShape: ${card.faceShape}\neyesAndBrows: ${card.eyesAndBrows}\nnoseAndMouth: ${card.noseAndMouth}\nhairAndHairline: ${card.hairAndHairline}\nbeardAndGlasses: ${card.beardAndGlasses}\nbuildAndStyle: ${card.buildAndStyle}`
		: "5面図の幾何バランス、横顔シルエット、中景での視認性の改善点を列挙してください。";
	if (backend === "larm") {
		const parts: Array<
			| { type: "text"; text: string }
			| { type: "image_url"; image_url: { url: string } }
		> = [
			larmImage(sheet),
			...(refImage ? [larmImage(refImage.bytes, refImage.mediaType)] : []),
			{ type: "text", text },
		];
		return askLarm<GeometryObservation>(system, parts);
	}
	const content: unknown[] = [
		imageBlock(sheet),
		...(refImage ? [imageBlock(refImage.bytes, refImage.mediaType)] : []),
		{ type: "text", text },
	];
	return askClaude<GeometryObservation>(system, content, observationSchema);
}

export async function critiqueLikeness(
	critic: CriticKind,
	{
		card,
		current,
		catalog,
		sheet,
		refImage,
	}: {
		card: FeatureCard;
		current: Record<string, unknown>;
		catalog: string;
		sheet: Uint8Array;
		refImage?: { bytes: Uint8Array; mediaType: string };
	},
): Promise<Critique> {
	const system = `あなたはセル調似顔絵の造形ディレクターです。
左から「正面0°・斜め28°・横顔80°・上半身14°・舞台中景35°」の5面図を見て、本人らしさのズレ上位3点(gaps)と、現在の Asked JSON に浅くマージする改善差分(patch)を返してください。
約束：
- カタログにある型名・キー名・数値範囲のみを使う。
- セル調のまま幼顔を避けるため likeness は原則 0.8〜1.0、成人男性で不要なら look.blush は 0 にする。
- 破綻する極端値（目が潰れる、顎が折れる等）は避け、1巡ごとに大きく効く2〜6項目へ絞る。
- 横顔の鼻背(noseBridge, noseForward, noseHump)・顎先(chinForward, chinOut)・眉骨(browRidge)と、中景コマの視認性も重視する。
- patch は JSON オブジェクト（例: {"kinds":{"nose":"hooked"},"face":{"eyeSize":-0.5},"hair":{"recess":0.4},"look":{"foreheadLines":0.5}}）。
${catalog}`;
	const userText = `特徴カード:\n${JSON.stringify(card, null, 2)}\n\n現在の JSON:\n${JSON.stringify(current, null, 2)}`;

	if (critic === "two-stage") {
		const backend = hasLarm() ? "larm" : "llm";
		const obs = await observeGeometry(backend, { sheet, refImage, card });
		const stage2Content: unknown[] = [
			imageBlock(sheet),
			{
				type: "text",
				text: `${userText}\n\n[Stage 1 幾何観察 (${backend})]:\n${JSON.stringify(obs, null, 2)}\n\nこの幾何観察の topDiffs を解消するよう patch を生成してください。`,
			},
		];
		const mapped = await askClaude<Critique>(
			system,
			stage2Content,
			critiqueSchema,
		);
		return {
			...mapped,
			gaps: obs.topDiffs.length ? obs.topDiffs : mapped.gaps,
			notes: `[two-stage:${backend}] ${obs.midShotReadability}\n${mapped.notes}`,
		};
	}

	if (critic === "larm") {
		const parts: Array<
			| { type: "text"; text: string }
			| { type: "image_url"; image_url: { url: string } }
		> = [
			larmImage(sheet),
			...(refImage ? [larmImage(refImage.bytes, refImage.mediaType)] : []),
			{ type: "text", text: userText },
		];
		return askLarm<Critique>(system, parts);
	}

	const content: unknown[] = [
		imageBlock(sheet),
		...(refImage ? [imageBlock(refImage.bytes, refImage.mediaType)] : []),
		{ type: "text", text: userText },
	];
	const primary = await askClaude<Critique>(system, content, critiqueSchema);

	if (critic === "both" && hasLarm()) {
		try {
			const second = await askLarm<Critique>(
				"画像と特徴カードを比較し、本人と似ていない視覚的なズレ上位3点を日本語で JSON {gaps: string[], patch: {}, notes: string} で返してください。",
				[
					larmImage(sheet),
					...(refImage ? [larmImage(refImage.bytes, refImage.mediaType)] : []),
					{ type: "text", text: `特徴カード:\n${JSON.stringify(card)}` },
				],
			);
			return {
				...primary,
				notes: `${primary.notes}\n[LARM] ${second.gaps.join(" / ")}`,
			};
		} catch (e) {
			return {
				...primary,
				notes: `${primary.notes}\n[LARM unavailable: ${e instanceof Error ? e.message : String(e)}]`,
			};
		}
	}
	return primary;
}

const blindSchema = {
	type: "object",
	additionalProperties: false,
	required: ["bestId", "freeGuess", "confidence", "reasons"],
	properties: {
		bestId: { type: "string" },
		freeGuess: { type: "string" },
		confidence: { type: "number", minimum: 0, maximum: 1 },
		reasons: { type: "array", items: { type: "string" } },
	},
};

export async function blindIdentify(
	backend: "llm" | "larm",
	sheet: Uint8Array,
	candidates: readonly { id: string; label: string }[],
): Promise<BlindGuess> {
	const system = `あなたはセル調似顔絵の識別者です。名前は伏せてあります。
4面図（正面・斜め・横顔・上半身）だけを見て、まず自由回答で誰の似顔絵に見えるか(freeGuess)を考え、次に候補の中から最も当てはまる bestId と確信度(0〜1)・根拠(reasons)を JSON で返してください。`;
	const text = `候補一覧:\n${candidates.map((c) => `- ${c.id}: ${c.label}`).join("\n")}`;
	if (backend === "larm") {
		return askLarm<BlindGuess>(system, [
			larmImage(sheet),
			{ type: "text", text },
		]);
	}
	return askClaude<BlindGuess>(
		system,
		[imageBlock(sheet), { type: "text", text }],
		blindSchema,
	);
}
