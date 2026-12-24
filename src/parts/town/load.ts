import { fetchProps } from "../models/read";
import type { PropName } from "./kinds";

const files: Record<PropName, URL> = {
	cooler: new URL("./assets/cooler.glb?no-inline", import.meta.url),
	pod: new URL("./assets/pod.glb?no-inline", import.meta.url),
	lamp: new URL("./assets/lamp.glb?no-inline", import.meta.url),
	vending: new URL("./assets/vending.glb?no-inline", import.meta.url),
	stall: new URL("./assets/stall.glb?no-inline", import.meta.url),
	bin: new URL("./assets/bin.glb?no-inline", import.meta.url),
	pipes: new URL("./assets/pipes.glb?no-inline", import.meta.url),
	cables: new URL("./assets/cables.glb?no-inline", import.meta.url),
	stool: new URL("./assets/stool.glb?no-inline", import.meta.url),
	table: new URL("./assets/table.glb?no-inline", import.meta.url),
	crate: new URL("./assets/crate.glb?no-inline", import.meta.url),
	produce: new URL("./assets/produce.glb?no-inline", import.meta.url),
	bollard: new URL("./assets/bollard.glb?no-inline", import.meta.url),
	cabinet: new URL("./assets/cabinet.glb?no-inline", import.meta.url),
	rail: new URL("./assets/rail.glb?no-inline", import.meta.url),
	planter: new URL("./assets/planter.glb?no-inline", import.meta.url),
	potted: new URL("./assets/potted.glb?no-inline", import.meta.url),
	cargo: new URL("./assets/cargo.glb?no-inline", import.meta.url),
	door: new URL("./assets/door.glb?no-inline", import.meta.url),
	sconce: new URL("./assets/sconce.glb?no-inline", import.meta.url),
	meter: new URL("./assets/meter.glb?no-inline", import.meta.url),
};

/** The city's. */
export const loadProps = () => fetchProps(files);
