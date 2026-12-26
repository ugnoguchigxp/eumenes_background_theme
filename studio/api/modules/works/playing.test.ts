import fs from "node:fs/promises";
import { expect, it, vi } from "bun:test";
import {
	check,
	emptyWork,
	registered,
	sample,
	samples,
	type Work,
} from "../../../shared/play";
import { createVoices } from "../sounds/voices";
import { bodiesFor, secondsOf } from "./playing";

it("reads what is known of people when somebody is first asked for, and again if that failed", async () => {
	const read = vi
		.spyOn(fs, "readFile")
		.mockRejectedValueOnce(new Error("not now"));
	expect(await bodiesFor(emptyWork())).toEqual({});
	expect(read).not.toHaveBeenCalled();
	await expect(bodiesFor(sample)).rejects.toThrow("not now");
	const { grandmother } = await bodiesFor(sample);
	expect(grandmother!.speed).toBeGreaterThan(0);
	expect(read).toHaveBeenCalledTimes(2);
	// Whoever is the same moves the same, and need not be made again.
	expect((await bodiesFor(sample)).grandmother).toBe(grandmother!);
	read.mockRestore();
});

it("adds up how long a work plays", async () => {
	const voices = createVoices({ folder: "/nobody/has/said/anything" });
	const long = async (work: Work) => {
		const judged = check(work, registered);
		return secondsOf(judged.work ? judged : expect.unreachable(), voices);
	};
	expect(await long(sample)).toBeGreaterThan(20);
	expect(await long(emptyWork())).toBe(0);
	// (With the voices that are kept it is as long as it is heard.)
	const { sound: _, ...silent } = samples[1]!;
	const heard = await long(samples[1]!);
	expect(heard).toBeCloseTo(96.65, 1);
	expect(await long(silent)).not.toBeCloseTo(heard, 1);
});
