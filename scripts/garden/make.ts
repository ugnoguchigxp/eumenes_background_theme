/**
 * The Japanese garden's things: builds them in Blender (./build.py), packs them and checks the files (../props.ts).
 *   bun scripts/garden/make.ts [name...] [--work <directory>]
 * ./look.ts takes their pictures.
 */
import { makeProps } from "../props";
import { MOST, specs } from "./specs";

await makeProps("garden", specs, MOST);
