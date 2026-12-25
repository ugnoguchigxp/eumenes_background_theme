/**
 * What whoever watches may have done with a work while it is played, without a word of it being changed: the whole list.
 * Words become an order before they come here, or a program that writes answers with one.
 */
import { z } from "zod";
import { name } from "./script";

export const orderForm = z.discriminatedUnion("do", [
	z.strictObject({ do: z.enum(["stop", "go"]) }),
	/** From the beginning of a scene, a beat or an event; without, of the beat that is being played. */
	z.strictObject({ do: z.literal("again"), of: name.optional() }),
	/** From the beginning of the work. */
	z.strictObject({ do: z.literal("begin") }),
	z.strictObject({ do: z.literal("scene"), to: z.enum(["next", "before"]) }),
	/** In a shot of the stage; without, in another than now. */
	z.strictObject({ do: z.literal("view"), shot: name.optional() }),
	/** As the work has it again. */
	z.strictObject({ do: z.literal("leave") }),
	z.strictObject({
		do: z.literal("speed"),
		pace: z.enum(["slow", "usual", "fast"]),
	}),
]);
export type Order = z.infer<typeof orderForm>;
