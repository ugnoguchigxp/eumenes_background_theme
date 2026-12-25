import { describe, expect, it } from "bun:test";
import { APP_CONFIG_DEFAULTS } from "../config/appDefaults";
import { readAppEnv } from "./env";

describe("readAppEnv", () => {
	it("uses the defaults, and for what is left blank too", () => {
		for (const said of [
			{},
			{ HOST: " ", PORT: " ", DATABASE_URL: " ", MCP_TOKEN: " " },
		])
			expect(readAppEnv(said)).toEqual({
				...APP_CONFIG_DEFAULTS,
				mcpToken: undefined,
				larm: {},
			});
	});

	it("takes what it is told", () => {
		const env = readAppEnv({
			NODE_ENV: "production",
			HOST: "::1",
			PORT: "5174",
			DATABASE_URL: "tmp/app.sqlite",
		});
		expect(env).toMatchObject({
			nodeEnv: "production",
			host: "::1",
			port: 5174,
			databaseUrl: "tmp/app.sqlite",
		});
		expect(() => readAppEnv({ PORT: "none" })).toThrow("PORT");
	});

	it("takes a token for MCP only if it is long, and never repeats it", () => {
		const token = "t".repeat(32);
		expect(readAppEnv({ MCP_TOKEN: ` ${token} ` }).mcpToken).toBe(token);
		expect(readAppEnv({ MCP_TOKEN: " " }).mcpToken).toBeUndefined();
		let said = "";
		try {
			readAppEnv({ MCP_TOKEN: "too-short" });
		} catch (error) {
			said = String(error);
		}
		expect(said).toContain("MCP_TOKEN");
		expect(said).not.toContain("too-short");
	});
});
