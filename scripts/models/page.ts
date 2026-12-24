/** What ./browser.ts has done in its page. */
import { bake, tile } from "./bake-page";
import { compare } from "./compare-page";
import { look } from "./look-page";

const studio = { bake, tile, compare, look };
export type Api = typeof studio;
Object.assign(window, { studio });
