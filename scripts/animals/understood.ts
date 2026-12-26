/**
 * Sanitizes external JSON into a safe `AskedAnimal`, rejecting unknown keys,
 * clamping numeric dials to safe bounds, and preventing cross-family mixing.
 */
import type { AskedAnimal } from "./asked";
import {
	ALL_DIAL_BOUNDS,
	clamp,
	COAT_KINDS,
	COAT_PATTERNS,
	EAR_KINDS,
	HORN_KINDS,
	POSE_KINDS,
	PUPIL_SHAPES,
	TAIL_KINDS,
} from "./dials";
import { ALL_SPECIES_NAMES, SPECIES_PRESETS } from "./species";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isHex(v: unknown): v is string {
	return typeof v === "string" && HEX_RE.test(v);
}

function asNum(v: unknown, min: number, max: number): number | undefined {
	if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
	return clamp(v, min, max);
}

function asEnum<T extends string>(
	v: unknown,
	list: readonly T[],
): T | undefined {
	return typeof v === "string" && (list as readonly string[]).includes(v)
		? (v as T)
		: undefined;
}

export function understood(raw: unknown): AskedAnimal {
	if (!raw || typeof raw !== "object") return {};
	const o = raw as Record<string, unknown>;
	const out: AskedAnimal = {};

	if (typeof o.seed === "number" && Number.isFinite(o.seed)) {
		out.seed = Math.max(0, Math.floor(o.seed));
	}
	const sp = asEnum(o.species, ALL_SPECIES_NAMES);
	if (sp) out.species = sp;
	const mw = asEnum(o.mixWith, ALL_SPECIES_NAMES);
	if (mw) {
		const famA = SPECIES_PRESETS[out.species ?? "shiba"]!.family;
		const famB = SPECIES_PRESETS[mw]!.family;
		if (famA === famB) {
			out.mixWith = mw;
			const ma = asNum(o.mixAmount, 0, 1);
			if (ma !== undefined) out.mixAmount = ma;
		}
		// Cross-family mix silently dropped (or rejected cleanly by settled() if passed directly)
	}

	const sex = asNum(o.sex, -1, 1);
	if (sex !== undefined) out.sex = sex;
	const age = asNum(o.age, 0, 2);
	if (age !== undefined) out.age = age;
	const sh = asNum(o.shoulderHeight, 0.12, 1.6);
	if (sh !== undefined) out.shoulderHeight = sh;

	if (o.dials && typeof o.dials === "object") {
		const dials: Record<string, number> = {};
		for (const [k, v] of Object.entries(o.dials as Record<string, unknown>)) {
			const b = ALL_DIAL_BOUNDS[k];
			if (!b) continue;
			const n = asNum(v, b.min, b.max);
			if (n !== undefined) dials[k] = n;
		}
		out.dials = dials;
	}

	if (o.ears && typeof o.ears === "object") {
		const e = o.ears as Record<string, unknown>;
		out.ears = {
			kind: asEnum(e.kind, EAR_KINDS),
			droop: asNum(e.droop, 0, 1),
			tilt: asNum(e.tilt, -0.3, 1),
		};
	}
	if (o.tail && typeof o.tail === "object") {
		const t = o.tail as Record<string, unknown>;
		out.tail = {
			kind: asEnum(t.kind, TAIL_KINDS),
			curl: asNum(t.curl, 0, 1),
			bushiness: asNum(t.bushiness, 0, 1),
		};
	}
	if (o.horns && typeof o.horns === "object") {
		const h = o.horns as Record<string, unknown>;
		out.horns = {
			kind: asEnum(h.kind, HORN_KINDS),
			amount: asNum(h.amount, 0, 1),
			tines: asNum(h.tines, 0, 6),
		};
	}
	if (o.coat && typeof o.coat === "object") {
		const c = o.coat as Record<string, unknown>;
		out.coat = {
			kind: asEnum(c.kind, COAT_KINDS),
			pattern: asEnum(c.pattern, COAT_PATTERNS),
			baseColour: isHex(c.baseColour) ? c.baseColour : undefined,
			subColour: isHex(c.subColour) ? c.subColour : undefined,
			accentColour: isHex(c.accentColour) ? c.accentColour : undefined,
			mane: asNum(c.mane, 0, 1),
			ruff: asNum(c.ruff, 0, 1),
			wool: asNum(c.wool, 0, 1),
			beard: asNum(c.beard, 0, 1),
			whiskers: asNum(c.whiskers, 0, 1),
		};
	}
	if (o.look && typeof o.look === "object") {
		const l = o.look as Record<string, unknown>;
		out.look = {
			eyeColour: isHex(l.eyeColour) ? l.eyeColour : undefined,
			noseColour: isHex(l.noseColour) ? l.noseColour : undefined,
			pupil: asEnum(l.pupil, PUPIL_SHAPES),
		};
	}
	const pose = asEnum(o.pose, POSE_KINDS);
	if (pose) out.pose = pose;

	return out;
}
