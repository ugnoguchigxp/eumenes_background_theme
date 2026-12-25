import type { Config } from "drizzle-kit";

// (Only SQL is made with it: api/cli/migrate.ts runs that on a database.)
export default {
	schema: "./api/db/schema.ts",
	out: "./drizzle",
	dialect: "sqlite",
} satisfies Config;
