import { fetchProps, type PropShapes } from "../models/read";
import type { GardenModel } from "./models";

const files: Readonly<Record<GardenModel, URL>> = {
	"stone-tall-a": new URL(
		"./assets/stone-tall-a.glb?no-inline",
		import.meta.url,
	),
	"stone-tall-b": new URL(
		"./assets/stone-tall-b.glb?no-inline",
		import.meta.url,
	),
	"stone-tall-c": new URL(
		"./assets/stone-tall-c.glb?no-inline",
		import.meta.url,
	),
	"stone-low-a": new URL("./assets/stone-low-a.glb?no-inline", import.meta.url),
	"stone-low-b": new URL("./assets/stone-low-b.glb?no-inline", import.meta.url),
	"stone-low-c": new URL("./assets/stone-low-c.glb?no-inline", import.meta.url),
	"stone-flat-a": new URL(
		"./assets/stone-flat-a.glb?no-inline",
		import.meta.url,
	),
	"stone-flat-b": new URL(
		"./assets/stone-flat-b.glb?no-inline",
		import.meta.url,
	),
	"step-stone": new URL("./assets/step-stone.glb?no-inline", import.meta.url),
	sandals: new URL("./assets/sandals.glb?no-inline", import.meta.url),
	"basin-rough": new URL("./assets/basin-rough.glb?no-inline", import.meta.url),
	"basin-round": new URL("./assets/basin-round.glb?no-inline", import.meta.url),
	"water-ladle": new URL("./assets/water-ladle.glb?no-inline", import.meta.url),
	"lantern-snow": new URL(
		"./assets/lantern-snow.glb?no-inline",
		import.meta.url,
	),
	"lantern-tall": new URL(
		"./assets/lantern-tall.glb?no-inline",
		import.meta.url,
	),
	"lantern-planted": new URL(
		"./assets/lantern-planted.glb?no-inline",
		import.meta.url,
	),
	"lantern-hanging": new URL(
		"./assets/lantern-hanging.glb?no-inline",
		import.meta.url,
	),
	"ridge-end": new URL("./assets/ridge-end.glb?no-inline", import.meta.url),
	carp: new URL("./assets/carp.glb?no-inline", import.meta.url),
};
export type GardenShapes = PropShapes<GardenModel>;
/** Fetches what a garden is laid with, for `createSceneGarden` (./three.ts). */
export const loadGarden = (): Promise<GardenShapes> => fetchProps(files);
