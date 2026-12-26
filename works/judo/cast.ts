/** Who throws, in white, and who is thrown, in blue. */
import type { Asked } from "../../scripts/people/asked";

const gi = {
	over: "none",
	top: "judoJacket",
	bottom: "easyTrousers",
	shoes: "none",
	pattern: "plain",
	bottomPattern: "plain",
	trimColour: "#2b2a2c",
	glasses: "none",
	earrings: "none",
	necklace: "none",
	watch: "none",
	belt: "none",
	slung: "none",
} as const;

export const thrower: Asked = {
	seed: 105,
	sex: 0.8,
	age: 27,
	pose: "plain",
	blend: "eastAsian",
	looks: 0.9,
	body: { height: 0.3, shoulderWidth: 1, weight: 0.1, muscle: 1.4 },
	hair: { kind: "short", hat: "none", bald: "none", grey: 0 },
	wear: { ...gi, topColour: "#dedbd0", bottomColour: "#dedbd0" },
	look: { hair: "black", iris: "darkBrown", beard: "none", tattoo: "none" },
};
export const thrown: Asked = {
	seed: 77,
	sex: 0.9,
	age: 33,
	pose: "plain",
	blend: "northEuropean",
	looks: 0.6,
	body: { height: 0.6, shoulderWidth: 1.1, weight: 0.2, muscle: 1.3 },
	hair: { kind: "buzz", hat: "none", bald: "none", grey: 0 },
	wear: { ...gi, topColour: "#4a5f84", bottomColour: "#4a5f84" },
	look: { hair: "brown", iris: "brown", beard: "stubble", tattoo: "none" },
};
