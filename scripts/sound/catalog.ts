/**
 * Writes down who can speak in the theatre, as LARM tells it now: ./theater-voices.json, from which ./shelf.ts has them.
 * To be run anew when LARM has other voices.
 *   bun scripts/sound/catalog.ts
 */
import { join } from "node:path";
import { createLarm } from "./larm";
import before from "./theater-voices.json" with { type: "json" };

const { LARM_BASE_URL: base, LARM_API_TOKEN: key } = process.env;
if (!base || !key)
	throw new Error("LARM_BASE_URL and LARM_API_TOKEN have to be set");
const now = await createLarm({ base, key }).catalog(before.model);
await Bun.write(
	join(import.meta.dir, "theater-voices.json"),
	`${JSON.stringify(now, null, "\t")}\n`,
);
type All = readonly { id: string }[];
const [old, own]: [All, All] = [before.voices, now.voices];
const only = (all: All, others: All) =>
	all.filter(({ id }) => !others.some((it) => it.id === id)).map((it) => it.id);
console.log(
	`${own.length} voices; new: ${only(own, old).join(", ") || "none"}; gone: ${only(old, own).join(", ") || "none"}`,
);
