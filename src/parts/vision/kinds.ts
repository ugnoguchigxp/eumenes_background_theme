import { elements, type Element } from "../elements/kinds";

/**
 * How a picture is drawn: as it is, or all of it anew as a cel of an animated film, in ink on a printed
 * page, as a projection of light, as lines, as falling code, in the dots of an old game, in cubes, as
 * iron gone to rust, as polished metal, or as if all of it were of one element (../elements/kinds.ts).
 */
export const visions = [
	"none",
	"anime",
	"manga",
	"hologram",
	"wireframe",
	"code",
	"pixel",
	"voxel",
	"rust",
	"metal",
	"flame",
	"water",
	"earth",
	"wind",
	"thunder",
	"dark",
	"light",
] as const;
export type Vision = (typeof visions)[number];

/** Those of which something leaves what is there, and is carried on from picture to picture (./fire.ts). */
export const isBurning = (vision: Vision): vision is Element =>
	(elements as readonly Vision[]).includes(vision);

/** What a theme's last pass is told from outside: the layer writes it, the pass reads it each frame. */
export type Look = { vision: Vision };
