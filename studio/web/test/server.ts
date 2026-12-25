/** A server with one work that is kept nowhere: what `createSession` asks of the real one. */
import {
	edited,
	form,
	registered,
	sample,
	type Edit,
	type Work,
} from "@shared/play";
import type { OpenWork } from "@shared/schemas/works";
import { ApiStatusError } from "../src/api";
import type { Server } from "../src/domains/editor/session";

export function fakeServer(work: Work = sample) {
	const versions = [{ work, parent: 0 }];
	let [head, revision] = [1, 1];
	const opened = (): OpenWork => ({
		id: "w1",
		revision,
		version: head,
		work: form.parse(JSON.parse(JSON.stringify(versions[head - 1]!.work))),
		before: versions[head - 1]!.parent > 0,
		after: versions.some(({ parent }) => parent === head),
		updatedAt: "2026-12-25T00:00:00.000Z",
	});
	/** What has been done, by the key it came with. */
	const done = new Set<string>();
	/** What was asked, in its order. */
	const asked: string[] = [];
	/** Set, everything waits for it; to fail, it is rejected. */
	const gate: { until?: Promise<void> } = {};
	const meets = (seen: number) => {
		if (seen !== revision)
			throw new ApiStatusError(409, {
				message: "先に直されていました。",
				now: opened(),
			});
	};
	const does = (edits: readonly Edit[]) => {
		const done = edited(versions[head - 1]!.work, edits, registered);
		if (!done.work)
			throw new ApiStatusError(422, {
				message: "入れられません。",
				faults: done.faults,
			});
		versions.push({ work: done.work, parent: head });
		head = versions.length;
		revision++;
		return { ...opened(), made: done.made };
	};
	const server: Server = {
		async open() {
			await gate.until;
			return opened();
		},
		async revision() {
			await gate.until;
			return revision;
		},
		async edit({ revision: seen, edits, says, key }) {
			asked.push(says);
			await gate.until;
			if (done.has(key)) return { ...opened(), made: [] };
			meets(seen);
			const answer = does(edits);
			done.add(key);
			return answer;
		},
		async goTo({ revision: seen, to }) {
			await gate.until;
			meets(seen);
			const next =
				to === "before"
					? versions[head - 1]!.parent
					: to === "after"
						? versions.findLastIndex(({ parent }) => parent === head) + 1
						: to;
			if (!next) throw new ApiStatusError(422, { message: "ありません。" });
			head = next;
			revision++;
			return opened();
		},
		async ask({ revision: seen, request, selected }, signal) {
			asked.push(`${request} ${selected ?? ""}`);
			await Promise.race([
				gate.until,
				new Promise((_, reject) =>
					signal.addEventListener("abort", () => reject(signal.reason)),
				),
			]);
			meets(seen);
			const answer = does([
				{ op: "change", id: "e6", set: { text: "ひゃあ、桃！" } },
			]);
			return { ...answer, says: "驚きを強めました。", without: ["踊り"] };
		},
	};
	return {
		server,
		opened,
		asked,
		gate,
		/** Somebody else changes it. */
		others: (edits: Edit[]) => does(edits),
	};
}
