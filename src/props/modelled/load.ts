/** Fetches what was modelled in Blender: shapes with the colours on their corners, and pictures. */
import {
	BufferAttribute,
	type BufferGeometry,
	Color,
	type InterleavedBufferAttribute,
	Mesh,
	type MeshStandardMaterial,
	type Texture,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const files = {
	"casket-gold": new URL("./assets/casket-gold.glb?no-inline", import.meta.url),
	"casket-silver": new URL(
		"./assets/casket-silver.glb?no-inline",
		import.meta.url,
	),
	"casket-lead": new URL("./assets/casket-lead.glb?no-inline", import.meta.url),
	skull: new URL("./assets/skull.glb?no-inline", import.meta.url),
	"portrait-lady": new URL(
		"./assets/portrait-lady.glb?no-inline",
		import.meta.url,
	),
	"portrait-fool": new URL(
		"./assets/portrait-fool.glb?no-inline",
		import.meta.url,
	),
	scales: new URL("./assets/scales.glb?no-inline", import.meta.url),
	bicycle: new URL("./assets/bicycle.glb?no-inline", import.meta.url),
	radiator: new URL("./assets/radiator.glb?no-inline", import.meta.url),
	teleprinter: new URL("./assets/teleprinter.glb?no-inline", import.meta.url),
	smartphone: new URL("./assets/smartphone.glb?no-inline", import.meta.url),
	"flip-phone": new URL("./assets/flip-phone.glb?no-inline", import.meta.url),
	"first-iphone": new URL(
		"./assets/first-iphone.glb?no-inline",
		import.meta.url,
	),
	"brick-phone": new URL("./assets/brick-phone.glb?no-inline", import.meta.url),
	"rotary-phone": new URL(
		"./assets/rotary-phone.glb?no-inline",
		import.meta.url,
	),
	"red-payphone": new URL(
		"./assets/red-payphone.glb?no-inline",
		import.meta.url,
	),
	payphone: new URL("./assets/payphone.glb?no-inline", import.meta.url),
	"podium-ring": new URL("./assets/podium-ring.glb?no-inline", import.meta.url),
	"podium-wedge": new URL(
		"./assets/podium-wedge.glb?no-inline",
		import.meta.url,
	),
	"feast-all": new URL("./assets/feast-all.glb?no-inline", import.meta.url),
	"feast-bones": new URL("./assets/feast-bones.glb?no-inline", import.meta.url),
	necklace: new URL("./assets/necklace.glb?no-inline", import.meta.url),
	"serpent-drinks": new URL(
		"./assets/serpent-drinks.glb?no-inline",
		import.meta.url,
	),
	"serpent-sleeps": new URL(
		"./assets/serpent-sleeps.glb?no-inline",
		import.meta.url,
	),
	"serpent-slain": new URL(
		"./assets/serpent-slain.glb?no-inline",
		import.meta.url,
	),
	neck: new URL("./assets/neck.glb?no-inline", import.meta.url),
	tail: new URL("./assets/tail.glb?no-inline", import.meta.url),
	comb: new URL("./assets/comb.glb?no-inline", import.meta.url),
	chopsticks: new URL("./assets/chopsticks.glb?no-inline", import.meta.url),
	"bay-apart": new URL("./assets/bay-apart.glb?no-inline", import.meta.url),
	"bay-meets": new URL("./assets/bay-meets.glb?no-inline", import.meta.url),
	calculator: new URL("./assets/calculator.glb?no-inline", import.meta.url),
	"jetliner-flies": new URL(
		"./assets/jetliner-flies.glb?no-inline",
		import.meta.url,
	),
	"jetliner-lands": new URL(
		"./assets/jetliner-lands.glb?no-inline",
		import.meta.url,
	),
	sheepdog: new URL("./assets/sheepdog.glb?no-inline", import.meta.url),
	"stovecat-leaps": new URL(
		"./assets/stovecat-leaps.glb?no-inline",
		import.meta.url,
	),
	"stovecat-rests": new URL(
		"./assets/stovecat-rests.glb?no-inline",
		import.meta.url,
	),
	"stovecat-shuns": new URL(
		"./assets/stovecat-shuns.glb?no-inline",
		import.meta.url,
	),
	"stovecat-sits": new URL(
		"./assets/stovecat-sits.glb?no-inline",
		import.meta.url,
	),
	goatcart: new URL("./assets/goatcart.glb?no-inline", import.meta.url),
	"launchscreen-stands": new URL(
		"./assets/launchscreen-stands.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-burns": new URL(
		"./assets/launchscreen-burns.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-rolls": new URL(
		"./assets/launchscreen-rolls.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-bumps": new URL(
		"./assets/launchscreen-bumps.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-rises": new URL(
		"./assets/launchscreen-rises.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-coasts": new URL(
		"./assets/launchscreen-coasts.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-parts": new URL(
		"./assets/launchscreen-parts.glb?no-inline",
		import.meta.url,
	),
	"launchscreen-orbits": new URL(
		"./assets/launchscreen-orbits.glb?no-inline",
		import.meta.url,
	),
	"rocketbody-whole": new URL(
		"./assets/rocketbody-whole.glb?no-inline",
		import.meta.url,
	),
	"rocketbody-dented": new URL(
		"./assets/rocketbody-dented.glb?no-inline",
		import.meta.url,
	),
	"rocketbody-entered": new URL(
		"./assets/rocketbody-entered.glb?no-inline",
		import.meta.url,
	),
	dynamo: new URL("./assets/dynamo.glb?no-inline", import.meta.url),
	"fieldmotor-dream": new URL(
		"./assets/fieldmotor-dream.glb?no-inline",
		import.meta.url,
	),
	"fieldmotor-back": new URL(
		"./assets/fieldmotor-back.glb?no-inline",
		import.meta.url,
	),
	"fieldmotor-steel": new URL(
		"./assets/fieldmotor-steel.glb?no-inline",
		import.meta.url,
	),
	"fieldmotor-small": new URL(
		"./assets/fieldmotor-small.glb?no-inline",
		import.meta.url,
	),
	"motorsketch-sand": new URL(
		"./assets/motorsketch-sand.glb?no-inline",
		import.meta.url,
	),
	"motorsketch-sheet": new URL(
		"./assets/motorsketch-sheet.glb?no-inline",
		import.meta.url,
	),
	rocketapart: new URL("./assets/rocketapart.glb?no-inline", import.meta.url),
	fluff: new URL("./assets/fluff.glb?no-inline", import.meta.url),
	"fluffbot-misses": new URL(
		"./assets/fluffbot-misses.glb?no-inline",
		import.meta.url,
	),
	"fluffbot-places": new URL(
		"./assets/fluffbot-places.glb?no-inline",
		import.meta.url,
	),
	"fluffbot-rests": new URL(
		"./assets/fluffbot-rests.glb?no-inline",
		import.meta.url,
	),
	"hand-horn": new URL("./assets/hand-horn.glb?no-inline", import.meta.url),
	"airspeed-set": new URL(
		"./assets/airspeed-set.glb?no-inline",
		import.meta.url,
	),
	"airspeed-away": new URL(
		"./assets/airspeed-away.glb?no-inline",
		import.meta.url,
	),
	"winding-key": new URL("./assets/winding-key.glb?no-inline", import.meta.url),
};
export type FileName = keyof typeof files;
export const fileNames = Object.keys(files) as FileName[];

/** So much of a model as is of one stuff and moves as one. */
export type Piece = {
	geometry: BufferGeometry;
	/** What the stuff is called in the file. */
	stuff: string;
	colour: Color;
	/** How much of a metal it is, 0 to 1. */
	metal: number;
	map?: Texture;
	/** The texture carries printed markings on a solid surface. */
	printed?: boolean;
	/** It gives light by itself: so many times brighter than what light falls on. */
	glows?: number;
	/** It turns with the lid. */
	lid: boolean;
	/** What it is called in the file. */
	part: string;
};

const inFloats = (it: BufferAttribute | InterleavedBufferAttribute) =>
	new BufferAttribute(
		Float32Array.from({ length: it.count * 3 }, (_, i) =>
			it.getComponent(Math.floor(i / 3), i % 3),
		),
		3,
	);

/** The caller disposes of the shapes and the pictures. */
export async function fetched(name: FileName): Promise<Piece[]> {
	const answer = await fetch(files[name]);
	if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
	const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
	const { scene } = await loader.parseAsync(await answer.arrayBuffer(), "");
	scene.updateMatrixWorld(true);
	const pieces: Piece[] = [];
	scene.traverse((it) => {
		if (!(it instanceof Mesh)) return;
		const material = it.material as MeshStandardMaterial;
		const geometry = it.geometry as BufferGeometry;
		// (A file that has been pressed small has whole numbers there: what is larger than 1 would not fit in them.)
		for (const name of ["position", "normal"])
			geometry.setAttribute(name, inFloats(geometry.getAttribute(name)));
		geometry.applyMatrix4(it.matrixWorld);
		pieces.push({
			geometry,
			stuff: material.name,
			colour: new Color().copy(material.color),
			metal: material.metalness,
			...(material.map && {
				map: material.map,
				printed: material.name === "print",
			}),
			...(material.name.startsWith("glow-") && {
				glows: material.name === "glow-lit" ? 4 : 1.3,
			}),
			lid: it.name.startsWith("lid") || it.parent?.name === "lid",
			// (What is of but one stuff is not put together under its name: it has that itself.)
			part: it.parent === scene ? it.name : it.parent?.name || it.name,
		});
		material.dispose();
	});
	return pieces;
}
