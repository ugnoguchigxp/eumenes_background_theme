/** All the things of a household. */
import { heldFiles } from "./held-files";
import { kitchenFiles } from "./kitchen-files";
import { otherFiles } from "./other-files";
import type { Thing } from "./pile";
import { fetchThings } from "./read";
import { roomFiles } from "./room-files";

const files = { ...roomFiles, ...otherFiles, ...kitchenFiles, ...heldFiles };
export type ThingName = keyof typeof files;

export type Household = Readonly<Record<ThingName, Thing>>;
/** Fetches all the things there are. */
export const loadHousehold = (): Promise<Household> => fetchThings(files);
