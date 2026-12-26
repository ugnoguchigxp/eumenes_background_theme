/** A street of shops in an old town of stone that runs on steam, straight on between its houses. */
import { longWay } from "../long-way";

export const steamStreet = longWay({
	version: 1,
	means:
		"A street of shops in an old town that runs on steam and clockwork: slabs of stone, shop windows, gas lamps, brass tubes, and bridges and domes at its ends; twenty-four metres to walk",
	called: "shops",
	way: "the street of shops",
	side: 1,
	row: 1.3,
	lane: 0.4,
	out: 2.6,
	over: 8,
});
