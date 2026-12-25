import { describe, expect, it } from "bun:test";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import * as schema from "./schema";

describe("database schema", () => {
	it("has works and their versions, which go with them", () => {
		expect(Object.keys(schema).sort()).toEqual(["versions", "works"]);
		const [key, ...others] = getTableConfig(schema.versions).foreignKeys;
		expect(others).toEqual([]);
		expect(key!.onDelete).toBe("cascade");
		expect(key!.reference().foreignTable).toBe(schema.works);
	});
});
