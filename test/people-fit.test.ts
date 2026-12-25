import { expect, test } from "bun:test";
import { settled } from "../scripts/people/asked";
import { broken } from "../scripts/people/face-rules";
import {
	fitFace,
	measureFace,
	type Point3D,
	zScoresFromLandmarks,
} from "../scripts/people/fit";
import { make, model } from "./people.fixture";

test("fitFace recovers the dominant origin and key facial ratio signs", () => {
	const target = make(
		settled({
			seed: 42,
			sex: 1,
			drawn: 0,
			likeness: 1,
			variety: 0,
			origin: { asian: 1 },
			body: {},
			kinds: {
				contour: "own",
				eyes: "own",
				nose: "own",
				mouth: "own",
				ears: "own",
			},
			face: {
				faceLength: 2.2,
				jawWidth: 1.8,
				noseLength: 1.4,
			},
		}),
	);
	expect(Object.keys(measureFace(model, target.at))).toHaveLength(29);
	const fitted = fitFace(model, target.face, {
		sex: 1,
		caricature: 1.0,
		seed: 42,
	});
	expect(fitted.origin.asian ?? 0).toBeGreaterThan(0.5);
	expect(fitted.asked.face?.faceLength ?? 0).toBeGreaterThan(0);
	expect(fitted.asked.face?.jawWidth ?? 0).toBeGreaterThan(0);
	expect(fitted.asked.face?.noseLength ?? 0).toBeGreaterThan(0);
	expect(broken(make(settled(fitted.asked)).drawing.sizes)).toEqual([]);
});

test("caricature amplification scales fitted residual dials upward", () => {
	const z = {
		faceLength: 1.4,
		jawWidth: 1.2,
		noseLength: 1.1,
		mouthWidth: -0.9,
	};
	const neutral = fitFace(model, z, { sex: 1, caricature: 1.0 });
	const boosted = fitFace(model, z, { sex: 1, caricature: 1.4 });
	expect(Math.abs(boosted.asked.face?.faceLength ?? 0)).toBeGreaterThanOrEqual(
		Math.abs(neutral.asked.face?.faceLength ?? 0),
	);
	expect(Math.abs(boosted.asked.face?.noseLength ?? 0)).toBeGreaterThanOrEqual(
		Math.abs(neutral.asked.face?.noseLength ?? 0),
	);
});

test("zScoresFromLandmarks accepts a 468-point MediaPipe array and yields a valid Asked", () => {
	const landmarks: Point3D[] = Array.from({ length: 468 }, () => ({
		x: 0.5,
		y: 0.5,
		z: 0,
	}));
	const set = (idx: number, x: number, y: number, z = 0) => {
		landmarks[idx] = { x, y, z };
	};
	// Image coordinates (y grows downward)
	set(10, 0.5, 0.15, -0.02); // hairline
	set(151, 0.5, 0.22, -0.04); // forehead
	set(9, 0.5, 0.3, -0.05); // glabella
	set(168, 0.5, 0.35, -0.05); // nasion
	set(6, 0.5, 0.42, -0.08); // bridge
	set(4, 0.5, 0.5, -0.12); // nosetip
	set(2, 0.5, 0.53, -0.07); // subnasale
	set(0, 0.5, 0.58, -0.08); // lip1
	set(13, 0.5, 0.61, -0.08); // lip2
	set(14, 0.5, 0.62, -0.08); // lip3
	set(17, 0.5, 0.65, -0.08); // lip4
	set(199, 0.5, 0.74, -0.07); // pogonion
	set(152, 0.5, 0.8, -0.04); // chin
	set(358, 0.56, 0.52, -0.06); // ala_l
	set(129, 0.44, 0.52, -0.06); // ala_r
	set(291, 0.59, 0.61, -0.05); // mouth_l
	set(61, 0.41, 0.61, -0.05); // mouth_r
	set(362, 0.56, 0.36, -0.03); // eyein_l
	set(133, 0.44, 0.36, -0.03); // eyein_r
	set(263, 0.66, 0.36, -0.01); // eyeout_l
	set(33, 0.34, 0.36, -0.01); // eyeout_r
	set(386, 0.61, 0.34, -0.04); // lidup_l
	set(159, 0.39, 0.34, -0.04); // lidup_r
	set(374, 0.61, 0.38, -0.04); // liddn_l
	set(145, 0.39, 0.38, -0.04); // liddn_r
	set(282, 0.61, 0.29, -0.05); // browmid_l
	set(52, 0.39, 0.29, -0.05); // browmid_r
	set(454, 0.78, 0.44, 0.05); // zyg_l
	set(234, 0.22, 0.44, 0.05); // zyg_r
	set(397, 0.71, 0.68, 0.04); // gon_l
	set(172, 0.29, 0.68, 0.04); // gon_r
	set(389, 0.77, 0.29, 0.04); // temple_l
	set(162, 0.23, 0.29, 0.04); // temple_r
	set(425, 0.68, 0.54, -0.01); // cheek_l
	set(205, 0.32, 0.54, -0.01); // cheek_r

	const z = zScoresFromLandmarks(model, landmarks);
	expect(Object.keys(z).length).toBeGreaterThan(20);
	const fitted = fitFace(model, z, { sex: 1, caricature: 1.2 });
	expect(broken(make(settled(fitted.asked)).drawing.sizes)).toEqual([]);
});
