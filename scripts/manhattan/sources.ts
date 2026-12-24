/** What the city of New York and the census have measured, as fetched: each file once, into verification-reports/manhattan/sources (not kept by git). */
import { existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";

const folder = join(
	import.meta.dir,
	"../../verification-reports/manhattan/sources",
);
const open = "https://data.cityofnewyork.us/resource";
/** Every building of 2014, with its roofs: 3-D Building Model, published 2016-04-18. */
const models = "https://maps.nyc.gov/download/3dmodel/DA_WISE_GML.zip";
/** The delivery areas that Manhattan lies in. */
export const areas = [12, 13, 19] as const;

/** Round the island and what lies in its rivers. */
const around =
	"intersects(the_geom,'POLYGON((-74.05 40.68,-74.012 40.68,-73.965 40.70,-73.96 40.745,-73.92 40.78,-73.915 40.80,-73.90 40.87,-73.905 40.885,-73.94 40.885,-74.03 40.75,-74.05 40.70,-74.05 40.68))')";
const outline = "simplify_preserve_topology(the_geom,0.000004) as g";
/** Tables of NYC Open Data, by the name each is kept under. */
const tables = {
	// Building Footprints.
	facts: [
		"5zhs-2jue",
		"bin,construction_year as y,mappluto_bbl as bbl",
		"base_bbl like '1%'",
	],
	recent: [
		"5zhs-2jue",
		"bin,construction_year as y,height_roof as h,ground_elevation as e,the_geom as g",
		"base_bbl like '1%' and construction_year between 2010 and 2016",
	],
	// PLUTO.
	lots: ["64uk-42ks", "bbl,bldgclass,numfloors,yearbuilt", "borough='MN'"],
	// NYC Planimetric Database: hydrography, open space, roadbed, bridges, elevation points.
	waters: ["pjs3-c3z5", outline, around],
	parks: ["y6ja-fw4f", `${outline},feat_code`, around],
	roads: ["i36f-5ih7", outline, around],
	decks: ["r9cu-9r7b", outline, `feat_code='2300' and ${around}`],
	spots: [
		"9uxf-ng6q",
		"the_geom as g,elevation as e",
		`feat_code='3000' and ${around}`,
	],
	boroughs: ["gthc-hcne", "borocode,the_geom as g", "true"],
} as const;
export type Table = keyof typeof tables;

async function fetched(url: string, headers: Record<string, string> = {}) {
	const answer = await fetch(url, { headers });
	if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
	if (headers.range && answer.status !== 206)
		throw new Error(`${url} gives no parts of itself`);
	return Buffer.from(await answer.arrayBuffer());
}
/** The file of that name, made by `make` if it is not there yet. */
async function kept(name: string, make: () => Promise<Uint8Array>) {
	const path = join(folder, name);
	if (!existsSync(path)) {
		mkdirSync(folder, { recursive: true });
		// (Under another name until it is whole.)
		await Bun.write(`${path}.part`, await make());
		renameSync(`${path}.part`, path);
	}
	return Bun.file(path);
}

export async function rowsOf<Row>(name: Table): Promise<Row[]> {
	const [table, select, where] = tables[name];
	const query = new URLSearchParams({
		$select: select,
		$where: where,
		$limit: "200000",
	});
	const file = await kept(`${name}.json`, () =>
		fetched(`${open}/${table}.json?${query}`),
	);
	return file.json();
}

/** One file out of a packed one far away, of which only that part is fetched. */
async function unpackedFrom(url: string, ending: string) {
	const tail = await fetched(url, { range: "bytes=-65536" });
	for (let i = 0; (i = tail.indexOf("PK\x01\x02", i, "latin1")) >= 0; i += 46) {
		const long = tail.readUInt16LE(i + 28);
		if (!tail.toString("latin1", i + 46, i + 46 + long).endsWith(ending))
			continue;
		const at = tail.readUInt32LE(i + 42);
		const size = tail.readUInt32LE(i + 20);
		const head = await fetched(url, { range: `bytes=${at}-${at + 29}` });
		const from = at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
		const packed = await fetched(url, {
			range: `bytes=${from}-${from + size - 1}`,
		});
		return inflateRawSync(packed, { maxOutputLength: 2 ** 31 });
	}
	throw new Error(`no ${ending} in ${url}`);
}
/** The models of one delivery area, as CityGML. */
export async function modelsOf(area: (typeof areas)[number]) {
	const file = await kept(`models-${area}.gml`, () =>
		unpackedFrom(models, `/DA${area}_3D_Buildings_Merged.gml`),
	);
	return Buffer.from(await file.arrayBuffer());
}
const census = "https://www2.census.gov/geo/tiger";
/** The counties' outlines of 2016, from the census: the numbers of a shapefile, and its table. */
export async function counties() {
	const url = `${census}/GENZ2016/shp/cb_2016_us_county_500k.zip`;
	const [shapes, table] = await Promise.all(
		(["shp", "dbf"] as const).map(async (type) => {
			const file = await kept(`counties.${type}`, () =>
				unpackedFrom(url, `_500k.${type}`),
			);
			return Buffer.from(await file.arrayBuffer());
		}),
	);
	return { shapes: shapes!, table: table! };
}
/** The waters of the two counties across the Hudson, as shapefiles: the counties' own outlines are too rough for its shore. */
export const farWaters = () =>
	Promise.all(
		["34017", "34003"].map(async (county) => {
			const url = `${census}/TIGER2016/AREAWATER/tl_2016_${county}_areawater.zip`;
			const file = await kept(`water-${county}.shp`, () =>
				unpackedFrom(url, "_areawater.shp"),
			);
			return Buffer.from(await file.arrayBuffer());
		}),
	);
