import { z } from "zod";
import { APP_CONFIG_DEFAULTS } from "../config/appDefaults";

const optionalTrimmedString = z.preprocess((value) => {
	if (typeof value !== "string") return value;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}, z.string().trim().optional());

const optionalPort = z.preprocess((value) => {
	if (typeof value === "number") return value;
	if (typeof value !== "string") return value;
	const trimmed = value.trim();
	return trimmed.length > 0 ? Number(trimmed) : undefined;
}, z.number().int().min(1).max(65535).optional());

const optionalToken = z.preprocess(
	(value) =>
		typeof value === "string" && value.trim() === "" ? undefined : value,
	z.string().trim().min(32).optional(),
);

const EnvSchema = z.object({
	NODE_ENV: z
		.enum(["development", "test", "production"])
		.default(APP_CONFIG_DEFAULTS.nodeEnv),
	HOST: optionalTrimmedString,
	PORT: optionalPort,
	DATABASE_URL: optionalTrimmedString,
	MCP_TOKEN: optionalToken,
});

export type AppEnv = {
	nodeEnv: "development" | "test" | "production";
	host: string;
	port: number;
	databaseUrl: string;
	/** What programs that come by MCP must know. Without one, none can come. */
	mcpToken?: string | undefined;
};

export function readAppEnv(env: NodeJS.ProcessEnv = process.env): AppEnv {
	const parsed = EnvSchema.parse(env);
	return {
		nodeEnv: parsed.NODE_ENV,
		host: parsed.HOST ?? APP_CONFIG_DEFAULTS.host,
		port: parsed.PORT ?? APP_CONFIG_DEFAULTS.port,
		databaseUrl: parsed.DATABASE_URL ?? APP_CONFIG_DEFAULTS.databaseUrl,
		mcpToken: parsed.MCP_TOKEN,
	};
}
