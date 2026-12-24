/**
 * New York as it stood in 2016, of what was built from 1974 on. `building(lot, seed)` says what may stand on a piece
 * of ground under the city's law, and `block(values, seed)` cuts a block of the grid into lots and builds on each; both
 * give numbers, which `meshOf` makes a shape of. It reads nothing but the algorithms' own files, and needs no page
 * and no three.js.
 */
export type { Mesh } from "../mesh";
export { block, type Block, type Blocked, type Placed } from "./block";
export {
	building,
	highOf,
	levelOf,
	ratioOf,
	type Building,
	type Crown,
	type Lot,
	type Tier,
} from "./building";
export {
	forms,
	skinNames,
	stuffs,
	uses,
	type Form,
	type SkinName,
	type Stuff,
	type Use,
} from "./kinds";
export { FOOT, type Plate, type Side, type Streets } from "./law";
export { details, type Detail } from "./front";
export { meshOf } from "./shape";
export {
	districts,
	type District,
	type Floors,
	type Place,
	type Spread,
} from "./tables";
