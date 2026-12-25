import type { Edit } from "../../../film/types";

export default {
	fps: 30,
	size: [1920, 1080],
	cuts: [
		{ name: "coffee", file: "../cup/main.ts", offset: 30, frames: 60 },
		{ name: "mechanism", file: "../orrery/main.ts", frames: 180 },
	],
} satisfies Edit;
