/** The goat that draws the wagon: of the same body as the sheep (../../animals), with a good deal of one in it, for its breast and its coat. */
import type { AskedAnimal } from "../../animals/asked";

export const asked: AskedAnimal = {
	species: "goat",
	mixWith: "sheep",
	mixAmount: 0.35,
	seed: 4,
	sex: 1,
	shoulderHeight: 0.95,
	dials: {
		chest_deep: 0.6,
		neck_thick: 0.2,
		muscle: 0.6,
		stop_angle: -0.8,
		muzzle_len: 0.1,
		muzzle_wide: 1.2,
		jaw_wide: 1,
		skull_wide: 0.5,
		eye_size: 0.9,
		ear_len: 0.5,
	},
	ears: { kind: "pointed", droop: 0.55, tilt: 1 },
	// (Its horns and its beard are its own: ./horns.ts.)
	horns: { kind: "none" },
	coat: {
		kind: "long",
		pattern: "urajiro",
		beard: 0,
		wool: 0.3,
		ruff: 0.7,
		baseColour: "#b5aa98",
		subColour: "#d8cfbf",
		accentColour: "#7d7164",
	},
	look: { eyeColour: "#c2a45c", noseColour: "#8a7a70", pupil: "horizontal" },
};
