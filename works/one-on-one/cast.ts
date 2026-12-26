/** The two of them. */
import type { Asked } from "../../scripts/people/asked";

const plain = {
	over: "none",
	pattern: "plain",
	bottomPattern: "plain",
	glasses: "none",
	earrings: "none",
	necklace: "none",
	watch: "none",
	belt: "none",
	slung: "none",
} as const;

export const ash: Asked = {
	seed: 105,
	sex: 0.8,
	age: 27,
	pose: "plain",
	blend: "eastAsian",
	looks: 0.9,
	body: { height: 0.9, shoulderWidth: 0.9, weight: -0.6, muscle: 1.2 },
	hair: { kind: "short", hat: "none", bald: "none", grey: 0 },
	wear: {
		...plain,
		top: "longTee",
		topColour: "#3d4a55",
		bottom: "slim",
		bottomColour: "#2f3036",
		shoes: "sneakers",
		shoeColour: "#d9d2c4",
	},
	look: { hair: "black", iris: "darkBrown", beard: "none", tattoo: "none" },
};
export const bo: Asked = {
	seed: 77,
	sex: 0.9,
	age: 36,
	pose: "plain",
	blend: "northEuropean",
	looks: 0.6,
	body: { height: 1, shoulderWidth: 1.4, weight: 0.5, muscle: 1.4 },
	hair: { kind: "buzz", hat: "none", bald: "none", grey: 0 },
	wear: {
		...plain,
		top: "tee",
		topColour: "#6a4642",
		bottom: "cargo",
		bottomColour: "#6d6a55",
		shoes: "workBoots",
		shoeColour: "#4a3527",
	},
	look: { hair: "brown", iris: "brown", beard: "stubble", tattoo: "none" },
};
