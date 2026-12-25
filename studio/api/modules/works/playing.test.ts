import fs from "node:fs/promises";
import { expect, it, vi } from "bun:test";
import { check, emptyWork, registered, sample } from "../../../shared/play";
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
	const judged = check(sample, registered);
	expect(
		await secondsOf(judged.work ? judged : expect.unreachable()),
	).toBeGreaterThan(20);
	const empty = check(emptyWork(), registered);
	expect(await secondsOf(empty.work ? empty : expect.unreachable())).toBe(0);
});
