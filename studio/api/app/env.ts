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

/** (It is told nowhere: what is wrong with it is said without it.) */
const optionalAddress = z.preprocess(
	(value) =>
		typeof value === "string" && value.trim() === "" ? undefined : value,
	z.url({ protocol: /^https?$/, error: "must be an address" }).optional(),
);

const EnvSchema = z.object({
	NODE_ENV: z
		.enum(["development", "test", "production"])
		.default(APP_CONFIG_DEFAULTS.nodeEnv),
	HOST: optionalTrimmedString,
	PORT: optionalPort,
	DATABASE_URL: optionalTrimmedString,
	MCP_TOKEN: optionalToken,
	LARM_BASE_URL: optionalAddress,
	LARM_API_TOKEN: optionalTrimmedString,
});

export type AppEnv = {
	nodeEnv: "development" | "test" | "production";
	host: string;
	port: number;
	databaseUrl: string;
	/** What programs that come by MCP must know. Without one, none can come. */
	mcpToken?: string | undefined;
	/** Where voices are made, if that is not to be looked for (../modules/sounds/neighbour.ts), and what lets one in. */
	larm: { base?: string | undefined; key?: string | undefined };
};

export function readAppEnv(env: NodeJS.ProcessEnv = process.env): AppEnv {
	const parsed = EnvSchema.parse(env);
	return {
		nodeEnv: parsed.NODE_ENV,
		host: parsed.HOST ?? APP_CONFIG_DEFAULTS.host,
		port: parsed.PORT ?? APP_CONFIG_DEFAULTS.port,
		databaseUrl: parsed.DATABASE_URL ?? APP_CONFIG_DEFAULTS.databaseUrl,
		mcpToken: parsed.MCP_TOKEN,
		larm: { base: parsed.LARM_BASE_URL, key: parsed.LARM_API_TOKEN },
	};
}
