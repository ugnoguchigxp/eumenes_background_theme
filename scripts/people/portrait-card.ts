/** Observations for a still portrait. An absent observation has no vote in the search. */
import { z } from "zod";
import { hairs, irises } from "./choices";

const level = z.enum(["veryLow", "low", "normal", "high", "veryHigh"]);
export type Level = z.infer<typeof level>;
export const step = (v: Level = "normal") => level.options.indexOf(v) - 2;
export const strength = (v: Level) => (step(v) + 2) / 4;

// One step in the finished shape. A length is relative to the width of the face,
// a body measurement is a log ratio to the starting body, an angle is a slope.
export const scales = {
	length: 0.054,
	jaw: 0.049,
	cheek: 0.03,
	chinLength: 0.029,
	chinProjection: 0.026,
	forehead: 0.045,
	tilt: 0.075,
	opening: 0.057,
	eyeWidth: 0.022,
	spacing: 0.035,
	depth: 0.019,
	lidPeak: 0.063,
	browGap: 0.019,
	browWeight: 0.0045,
	browSlope: 0.12,
	arch: 0.031,
	noseLength: 0.022,
	noseWidth: 0.021,
	noseBridge: 0.018,
	projection: 0.023,
	noseTip: 0.018,
	noseToMouth: 0.023,
	mouthWidth: 0.052,
	upperLip: 0.009,
	lowerLip: 0.009,
	corners: 0.009,
	earSize: 0.035,
	earSpread: 0.036,
	height: 0.035,
	shoulders: 0.065,
	chest: 0.085,
	waist: 0.086,
	arms: 0.087,
	neck: 0.074,
	hips: 0.06,
	thighs: 0.076,
};
export type Axis = keyof typeof scales;
const axis = z.enum(Object.keys(scales) as Axis[]);
const reading = z.union([
	level,
	z.strictObject({
		level,
		importance: z.enum(["main", "supporting", "uncertain"]).optional(),
	}),
]);
const hair = z
	.strictObject({
		texture: z.enum(["straight", "wavy", "curly", "coiled"]).optional(),
		length: z
			.enum(["bare", "cropped", "short", "ear", "jaw", "shoulder", "long"])
			.optional(),
		flow: z
			.enum(["side", "back", "forward", "center", "tied", "loose"])
			.optional(),
		parting: z.enum(["7:3", "8:2", "9:1", "3:7", "2:8", "1:9"]).optional(),
		frontLift: level.optional(),
		sweep: level.optional(),
		volume: level.optional(),
		sides: level.optional(),
		forehead: level.optional(),
		hairline: z.enum(["full", "temples", "receding"]).optional(),
		grey: level.optional(),
		colour: z.enum(Object.keys(hairs) as (keyof typeof hairs)[]).optional(),
	})
	.refine(
		(h) =>
			!(h.parting || h.frontLift || h.sweep) ||
			((!h.flow || h.flow === "side") &&
				(!h.length || h.length === "short") &&
				(!h.texture || h.texture === "straight") &&
				h.hairline !== "receding"),
		"Parting, front lift and sweep require a short, straight side part with hair at the front.",
	);
const finish = z.strictObject({
	relief: level.optional(),
	smileWidth: level.optional(),
	skin: level.optional(),
	warmth: level.optional(),
	eyeShadow: level.optional(),
	browGrey: level.optional(),
	lowerLid: level.optional(),
	bags: level.optional(),
	smileLines: level.optional(),
	lipTone: level.optional(),
	furrow: level.optional(),
	foreheadLines: level.optional(),
	cheekColour: level.optional(),
	iris: z.enum(Object.keys(irises) as (keyof typeof irises)[]).optional(),
	glasses: z.enum(["none", "square", "round"]).optional(),
	beard: z
		.enum([
			"none",
			"shadow",
			"stubble",
			"moustache",
			"goatee",
			"circle",
			"trimmed",
			"full",
		])
		.optional(),
	expression: z.enum(["rest", "smile", "grin", "stern"]).optional(),
	squint: level.optional(),
	pout: level.optional(),
});
// Directions are as seen in a frontal picture, with the head held level.
const side = z.enum(["left", "slightLeft", "even", "slightRight", "right"]);
export const balanceOf = (v: z.infer<typeof side>) =>
	(side.options.indexOf(v) - 2) / 2;
export const portraitCard = z.strictObject({
	age: z.number().int().min(18).max(85),
	sex: z.enum(["woman", "man", "neutral"]),
	traits: z.partialRecord(axis, reading),
	hair: hair.optional(),
	finish: finish.optional(),
	balance: z
		.strictObject({
			widerEye: side.optional(),
			higherBrow: side.optional(),
			higherCorner: side.optional(),
		})
		.optional(),
});
export type PortraitCard = z.infer<typeof portraitCard>;
