/** Makes a person of what is asked for. Needs no screen. */
import { lidder, tucker } from "./eye-drawn";
import { Vector3 } from "three";
import type { Person } from "./asked";
import { byHand, contourer, drawnBy, placed } from "./contour";
import { figure } from "./figure";
import { facing, type Figure } from "./piece";
import type { Model } from "./model";
import { jointsOf, rigOf } from "./rig";
import type { Drawing } from "./face-lines";
import { bodyOf, faceOf } from "./numbers";
import { profileGuard } from "./profile-guard";
import { sculptor, type ShapingName } from "./sculpt";
import { padded } from "./wear-overs";

/** A person's own shape, with the arms held out as the model holds them; ./pose.ts lets them down. */
export interface Made extends Figure {
	/** The face's own measures, in spreads from the middling person. */
	face: Record<string, number>;
	/** Where on the face its lines are drawn. */
	drawing: Drawing;
	/** Between the eyes, and which way the left and the right one look. */
	eyes: [number, number, number];
	sight: [Vector3, Vector3];
	height: number;
}

export function maker(model: Model) {
	const n = model.corners;
	const count = model.bones.names.length;
	const { sculpt, eyeAt } = sculptor(model);
	const contoured = contourer(model);
	const eyes = ([1, -1] as const).map((g) => ({
		g,
		bone: model.bones.names.indexOf(g > 0 ? "left_eye" : "right_eye") * 3,
		rest: eyeAt(model.at, g),
	}));
	const outside = [...model.parts.skin, ...model.parts.eye];
	const rig = rigOf(model);
	const pupils = ([1, -1] as const).map((g) =>
		Array.from({ length: model.head }, (_, v) => v).filter(
			(v) =>
				model.gaze[v * 3 + 2] &&
				model.at[v * 3]! * g > 0 &&
				Math.hypot(model.gaze[v * 3]!, model.gaze[v * 3 + 1]!) < 0.6,
		),
	);
	const lidded = lidder(model);
	const tucked = tucker(model);
	const shape = figure(model, facing(model.at, outside, model.same));

	return (p: Person): Made => {
		const face = faceOf(model, p);
		// Drawn arms are somewhat long: the hands reach down along the thighs.
		const armLength = (p.body.armLength ?? 0) + 0.8 * p.drawn;
		const body = bodyOf(model, { ...p, body: { ...p.body, armLength } });
		const joints = model.bones.at.slice();
		for (let w = 0; w < model.body.count; w++)
			for (let j = 0; j < count * 3; j++)
				joints[j]! += body[w]! * model.bones.by[w * count * 3 + j]!;
		const at = model.at.slice();
		for (let v = 0; v < n; v++)
			for (let k = 0; k < 4; k++) {
				const w = model.bones.hold[v * 4 + k]! / 255;
				if (!w) continue;
				const j = model.bones.of[v * 4 + k]! * 3;
				for (let a = 0; a < 3; a++)
					at[v * 3 + a]! += w * (joints[j + a]! - model.bones.at[j + a]!);
			}
		const differ = (ways: Model["face"], now: Float32Array) => {
			const size = ways.corners * 3;
			for (let w = 0; w < ways.count; w++) {
				const much = now[w]! * ways.step[w]!;
				if (!much) continue;
				const from = w * size;
				for (let i = 0; i < size; i++) at[i]! += much * ways.by[from + i]!;
			}
		};
		differ(model.body, body);
		differ(model.face, face.now);
		differ(
			model.moods,
			Float32Array.from(
				model.moods.names,
				// What is drawn small has to move further to be seen; lids only have to shut.
				(name) =>
					(p.mood[name] ?? 0) *
					(name.startsWith("blink") ? 1 : 1 + 0.9 * p.drawn),
			),
		);
		// Lids that are shut do not stand open as well.
		const open = 1 - Math.min(p.mood.blinkLeft ?? 0, p.mood.blinkRight ?? 0);
		const { steps } = face;
		for (const lid of ["eyeUpper", "eyeLower"])
			steps[lid] = (steps[lid] ?? 0) * open;
		// What is set by hand of the outline goes on top of the drawn one.
		const late: Partial<Record<ShapingName, number>> = {};
		for (const name of byHand) {
			const own = p.face[name];
			if (!own) continue;
			late[name] = own;
			steps[name] = (steps[name] ?? 0) - own;
		}
		for (const name of placed)
			steps[name] = (steps[name] ?? 0) - (p.face[name] ?? 0) * drawnBy(p);
		sculpt(at, steps as Partial<Record<ShapingName, number>>);
		// A drawn head is narrower than a scanned one, but for that of the round.
		const slim =
			(0.085 -
				0.03 *
					Math.max(0, -p.sex) *
					Math.min(1, Math.max(0, (p.age - 50) / 15))) *
			p.drawn *
			(1 - 0.6 * Math.min(1, Math.max(0, (p.body.weight ?? 0) / 2.4)));
		const drawing = contoured(at, p, slim);
		const apart = () =>
			at[model.marks.iris_l! * 3]! - at[model.marks.iris_r! * 3]!;
		const pupilsApart = apart() * (1 - slim);
		sculpt(at, late);
		const guard = profileGuard(model, at, p);
		if (Object.keys(guard).length) sculpt(at, guard);
		const under = at[model.marks.chin! * 3 + 1]! - 0.055;
		for (let v = 0; v < model.head; v++) {
			const t = Math.min(1, Math.max(0, (at[v * 3 + 1]! - under) / 0.05));
			at[v * 3]! *= 1 - slim * t;
		}

		lidded(at, p, drawing);
		// An eye's bone stays in the middle of its ball, wherever the face takes it.
		const middles = eyes.map(({ g }) => eyeAt(at, g));
		for (const [i, { bone, rest }] of eyes.entries()) {
			const now = middles[i]!;
			for (let k = 0; k < 3; k++)
				joints[bone + k] = model.bones.at[bone + k]! + now[k]! - rest[k]!;
		}
		tucked(at, middles);
		const { weight = 0, muscle = 0 } = p.body;
		const { height = 0 } = p.body;
		const part = (x: number) => Math.min(1, Math.max(0, x));
		// The strong look it by their smaller heads, the tall and slim as well. Of the small it is a large
		// part of their height already.
		const large =
			3.1 -
			0.6 * Math.max(0, p.sex) -
			0.75 * 2 * part(muscle / 2) -
			0.9 * part(height / 1.4) * part(0.6 - weight) -
			0.9 * part(-height / 1.6);
		// The neck is a slender column under the jaw, a man's as well.
		{
			const less =
				p.drawn * (0.08 + 0.17 * Math.max(0, p.sex)) * part(1.25 - weight / 3);
			for (let v = 0; v < n; v++) {
				const [x, y, z] = [0, 1, 2].map((k) => model.at[v * 3 + k]!) as [
					number,
					number,
					number,
				];
				if (y < 1.4 || y > 1.56 || Math.abs(x) > 0.075) continue;
				const ease = (t: number) => part(t) ** 2 * (3 - 2 * part(t));
				// Under the jaw it ends sooner than at the nape.
				const roof = 1.545 - 0.075 * ease((z + 0.01) / 0.07);
				const much = less * ease((y - 1.405) / 0.045) * ease((roof - y) / 0.03);
				at[v * 3]! *= 1 - much;
			}
		}
		// The line from the neck to the shoulder starts high, as on who is drawn at ease.
		{
			const lift =
				p.drawn *
				(0.006 + 0.01 * Math.max(0, p.sex) + 0.004 * part(muscle / 1.5));
			const ease = (t: number) => part(t) ** 2 * (3 - 2 * part(t));
			for (let v = 0; v < n; v++) {
				const x = Math.abs(model.at[v * 3]!);
				const y = model.at[v * 3 + 1]!;
				if (y < 1.36 || y > 1.56 || x > 0.17) continue;
				at[v * 3 + 1]! +=
					lift *
					ease((x - 0.03) / 0.035) *
					ease((0.17 - x) / 0.085) *
					ease((y - 1.36) / 0.06) *
					ease((1.56 - y) / 0.06);
			}
		}
		// A drawn head is somewhat large, on a longer neck; the hands are small.
		shape(at, joints, {
			...p.body,
			headSize: (p.body.headSize ?? 0) + large * p.drawn,
			neckLong:
				(p.body.neckLong ?? 0) +
				// The thin have a long one anyway.
				(1.45 -
					0.5 * part(muscle / 1.5) -
					0.8 * part(-weight / 3) -
					1.1 * part(weight / 2)) *
					p.drawn,
			shoulderDrop:
				(p.body.shoulderDrop ?? 0) +
				(0.9 -
					0.3 * Math.min(2, Math.max(0, muscle)) -
					0.1 * part(-(p.body.weight ?? 0) / 2.4) +
					0.4 * part((p.age - 62) / 15)) *
					p.drawn *
					// A tailored jacket holds the shoulders up.
					(padded(p)
						? 0.85 - 0.25 * p.sex + 0.6 * part((p.age - 58) / 15)
						: 1.75 - 0.1 * p.sex),
			handSize: (p.body.handSize ?? 0) - 1.3 * p.drawn,
			footSize:
				(p.body.footSize ?? 0) + (p.sex < 0 ? 2 : 0.5) * p.sex * p.drawn,
		});
		// The soles, their right one and their left one: nobody's legs are of just one length.
		const soles = [9, 9];
		let top = -9;
		for (let v = 0; v < n; v++) {
			const y = at[v * 3 + 1]!;
			const side = +(at[v * 3]! > 0);
			soles[side] = Math.min(soles[side]!, y);
			top = Math.max(top, y);
		}
		const floor = Math.min(...soles);
		/** Both stand on the floor: a shorter leg is drawn out, evenly from the fork down. */
		const set = (list: Float32Array, many: number) => {
			for (let i = 0; i < many * 3; i += 3) {
				const y = list[i + 1]! - floor;
				const short = soles[+(list[i]! > 0)]! - floor;
				list[i + 1] = y - short * Math.min(1, Math.max(0, (0.8 - y) / 0.7));
			}
		};
		set(at, n);
		set(joints, count);
		const normal = facing(at, outside, model.same);

		const rows: Record<string, number> = {};
		for (const { name, by } of model.measures.face)
			rows[name] = by.reduce((s, b, i) => s + b * face.now[i]!, 0);
		const between = [0, 1, 2].map(
			(k) =>
				(at[model.marks.iris_l! * 3 + k]! + at[model.marks.iris_r! * 3 + k]!) /
				2,
		) as Made["eyes"];
		return {
			at,
			normal,
			// The head has grown since, and stands higher.
			drawing: {
				...drawing,
				half: (drawing.half * apart()) / pupilsApart,
				middle: [between[0], between[1]],
			},
			joints: jointsOf(rig, joints),
			of: rig.of,
			hold: rig.hold,
			sight: pupils.map((own, side) => {
				const to = new Vector3();
				for (const v of own) to.add(new Vector3().fromArray(at, v * 3));
				const from = new Vector3().fromArray(joints, eyes[side]!.bone);
				return to.divideScalar(own.length).sub(from).normalize();
			}) as Made["sight"],
			face: rows,
			eyes: between,
			height: top - floor,
		};
	};
}
