import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { linesOf, samples, type Work } from "@shared/play";
import { fakeVoices } from "../../../test/voices";
import { ApiStatusError } from "../../api";
import { createVoices, type Voices } from "./voices";

const tale = samples[1]!;
const all = [...new Set(linesOf(tale).map(({ asked }) => asked.read))];
/** The same with other words in its first line. */
function told(text: string): Work {
	const work = structuredClone(tale);
	Object.assign(work.scenes[0]!.beats[0]!.events[0]!, { text });
	return work;
}

let voices: Voices;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	voices.close();
	vi.useRealTimers();
});
/** So much time goes by, and all that it lets happen. */
async function pass(ms: number) {
	vi.advanceTimersByTime(ms);
	for (let i = 0; i < 40; i++) await Promise.resolve();
}
function begin(said: readonly string[], speaks?: boolean) {
	const fake = fakeVoices(said, speaks);
	voices = createVoices(fake.server);
	const heard = vi.fn();
	voices.onHeard(heard);
	return { ...fake, heard };
}

describe("the voices of a work", () => {
	it("knows at once what somebody has said before", async () => {
		const { asked } = begin(all);
		await voices.open(tale);
		expect(voices.now()).toEqual({ speaks: true, missing: 0, making: false });
		const [first] = linesOf(tale);
		expect(voices.voiced(first!.asked)).toMatchObject({
			clip: { seconds: 2 },
		});
		voices.put(tale);
		await pass(5000);
		expect(asked).toEqual([]);
	});

	it("has only the line said anew that was changed, once nobody writes any more", async () => {
		const { asked, heard } = begin(all);
		await voices.open(tale);
		heard.mockClear();
		for (const text of ["む", "むか", "むかし"]) {
			voices.put(told(text));
			await pass(700);
			expect(voices.voiced(linesOf(told(text))[0]!.asked)).toBeUndefined();
		}
		expect(asked).toEqual([]);
		await pass(1000);
		expect(asked).toEqual(["young-woman-calm：むかし"]);
		expect(heard).toHaveBeenCalledTimes(1);
		expect(voices.now()).toMatchObject({ missing: 0, making: false });
		// What had been said before is there again without being asked for.
		voices.put(tale);
		await pass(5000);
		expect(asked).toHaveLength(1);
	});

	it("makes nothing by itself for a work that nobody has had voices made for", async () => {
		const { asked, heard } = begin([]);
		await voices.open(tale);
		voices.put(told("むかし"));
		await pass(5000);
		expect(asked).toEqual([]);
		expect(voices.now().missing).toBe(10);
		await voices.make();
		expect(asked).toHaveLength(10);
		expect(voices.now().missing).toBe(0);
		// (All of them are heard at once.)
		expect(heard).toHaveBeenCalledTimes(1);
	});

	it("says why a voice could not be made, and does not try again by itself", async () => {
		const { asked, gate, heard } = begin(all);
		await voices.open(tale);
		heard.mockClear();
		gate.until = Promise.reject(
			new ApiStatusError(502, { message: "LARM が動いていません。" }),
		);
		gate.until.catch(() => {});
		voices.put(told("むかし"));
		await pass(2000);
		expect(voices.now()).toEqual({
			speaks: true,
			missing: 1,
			making: false,
			told: "LARM が動いていません。",
		});
		await pass(5000);
		expect(asked).toHaveLength(1);
		// Other words are asked for once more; after that it takes somebody to say so.
		for (const text of ["むかしむかし", "むかしむかしの"]) {
			voices.put(told(text));
			await pass(5000);
			expect(asked).toHaveLength(2);
		}
		voices.put(told("むかしむかし"));
		expect(heard).not.toHaveBeenCalled();
		delete gate.until;
		await voices.make();
		expect(asked.at(-1)).toBe("young-woman-calm：むかしむかし");
		expect(voices.now().told).toBeUndefined();
	});

	it("has the others said when one cannot be, and tries that one last", async () => {
		const { server, asked } = begin([]);
		const one = server.one.bind(server);
		let bad = [all[0], all[3]];
		vi.spyOn(server, "one").mockImplementation(async (line) => {
			if (!bad.includes(line.read)) return one(line);
			asked.push("bad");
			throw new ApiStatusError(422, { message: "その声はありません。" });
		});
		await voices.open(tale);
		await voices.make();
		expect(voices.now()).toMatchObject({
			missing: 2,
			making: false,
			told: "その声はありません。",
		});
		expect(asked).toHaveLength(10);
		// What is written now is said by itself; those two wait until somebody asks.
		voices.put(told("むかし"));
		await pass(2000);
		expect(asked.slice(10)).toEqual(["young-woman-calm：むかし"]);
		bad = [];
		await voices.make();
		expect(asked.slice(11)).toHaveLength(1);
		expect(voices.now()).toMatchObject({ missing: 0 });
	});

	it("asks nobody any more who has not answered twice, until somebody says so", async () => {
		const { server, asked } = begin([]);
		await voices.open(tale);
		const one = vi
			.spyOn(server, "one")
			.mockRejectedValue(new ApiStatusError(502, { message: "だめです。" }));
		await voices.make();
		expect(one).toHaveBeenCalledTimes(2);
		one.mockRestore();
		voices.put(told("むかし"));
		await pass(5000);
		expect(asked).toEqual([]);
		await voices.make();
		expect(asked).toHaveLength(10);
		expect(voices.now().missing).toBe(0);
	});

	it("goes on saying the only line of a work, whatever becomes of it", async () => {
		const { asked } = begin([]);
		const only = (text: string) => {
			const work = told(text);
			work.scenes.splice(1);
			work.scenes[0]!.beats.splice(1);
			return work;
		};
		await voices.open(only("むかし"));
		await voices.make();
		voices.put(only("むかしむかし"));
		await pass(2000);
		expect(asked).toEqual([
			"young-woman-calm：むかし",
			"young-woman-calm：むかしむかし",
		]);
	});

	it("goes on without a server, and without anybody who speaks", async () => {
		const { server, asked } = begin(all, false);
		const find = vi
			.spyOn(server, "find")
			.mockRejectedValueOnce(new Error("no way there"));
		await voices.open(tale);
		expect(voices.now().missing).toBe(0);
		// It looks again a little later, though nothing is changed.
		await pass(3100);
		expect(find).toHaveBeenCalledTimes(2);
		expect(voices.voiced(linesOf(tale)[0]!.asked)).toBeDefined();
		voices.put(told("むかし"));
		await pass(5000);
		expect(find).toHaveBeenCalledTimes(3);
		expect(voices.now()).toMatchObject({ speaks: false, missing: 1 });
		await voices.make();
		expect(asked).toEqual([]);
	});

	it("tells of a server that is gone while a voice is made, and stops when the page is left", async () => {
		const { gate, heard } = begin([]);
		await voices.open(tale);
		gate.until = Promise.reject(new TypeError("no way there"));
		gate.until.catch(() => {});
		await voices.make();
		expect(voices.now().told).toBe("サーバーにつながりません。");
		let go = () => {};
		gate.until = new Promise((resolve) => (go = resolve));
		const making = voices.make();
		expect(voices.now().making).toBe(true);
		voices.close();
		go();
		await making;
		expect(heard).not.toHaveBeenCalled();
	});
});
