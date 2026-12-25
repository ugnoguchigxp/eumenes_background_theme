/**
 * What the survey of France (IGN) says of the Mount, as fetched: each file once, into verification-reports/mont/sources
 * (not kept by git). Licence Ouverte 2.0: it may be used and passed on, if its source is named.
 */
import { existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";

export const sources = join(
	import.meta.dir,
	"../../verification-reports/mont/sources",
);
const service = "https://data.geopf.fr";
/** Heights as they were measured from the air (LiDAR HD): of what stands there, or of the ground under it. */
const heights = (
	of: "MNS" | "MNT",
	west: number,
	south: number,
	metres: number,
	cells: number,
) =>
	`${service}/wms-r/wms?${new URLSearchParams({
		SERVICE: "WMS",
		VERSION: "1.3.0",
		REQUEST: "GetMap",
		LAYERS: `IGNF_LIDAR-HD_${of}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93`,
		STYLES: "",
		CRS: "EPSG:2154",
		BBOX: [west, south, west + metres, south + metres].join(),
		WIDTH: `${cells}`,
		HEIGHT: `${cells}`,
		FORMAT: "image/x-bil;bits=32",
	})}`;
/** What of the map (BD TOPO) lies on the island and by the bridge. */
const mapped = (what: string, [south, west, north, east]: number[]) => {
	const corners = [
		[south, west],
		[south, east],
		[north, east],
		[north, west],
		[south, west],
	];
	const area = corners.map((c) => c.join(" ")).join();
	return `${service}/wfs/ows?${new URLSearchParams({
		SERVICE: "WFS",
		VERSION: "2.0.0",
		REQUEST: "GetFeature",
		TYPENAMES: `BDTOPO_V3:${what}`,
		CQL_FILTER: `INTERSECTS(geometrie,POLYGON((${area})))`,
		OUTPUTFORMAT: "application/json",
		COUNT: "500",
	})}`;
};
const island = [48.634, -1.5145, 48.638, -1.507];
const wider = [48.6315, -1.5165, 48.639, -1.506];
/** Under the name each is kept by. ./frame.py says how the heights lie. */
const files = {
	"surface.bil": heights("MNS", 367500, 6846500, 600, 1200),
	"ground.bil": heights("MNT", 367500, 6846500, 600, 1200),
	"bridge.bil": heights("MNS", 367700, 6846200, 300, 600),
	"bay.bil": heights("MNT", 366300, 6845300, 3000, 1000),
	"houses.json": mapped("batiment", island),
	"lines.json": mapped("construction_lineaire", wider),
	"roads.json": mapped("troncon_de_route", wider),
};

/** Fetches what is not there yet, one after the other: the service closes on one who asks for much at once. */
export async function fetchSources() {
	mkdirSync(sources, { recursive: true });
	for (const [name, url] of Object.entries(files)) {
		const path = join(sources, name);
		if (existsSync(path)) continue;
		const answer = await fetch(url);
		if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
		// (Under another name until it is whole.)
		await Bun.write(`${path}.part`, await answer.arrayBuffer());
		renameSync(`${path}.part`, path);
	}
}
