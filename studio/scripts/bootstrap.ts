import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { APP_CONFIG_DEFAULTS } from "../api/config/appDefaults";
import { repositoryRoot } from "../shared/root";

function runCommand(
	cwd: string,
	command: string,
	args: string[],
	env = process.env,
): void {
	const result = spawnSync(command, args, {
		cwd,
		env,
		stdio: "inherit",
	});
	if (result.error) throw result.error;
	if (result.status !== 0) {
		throw new Error(`${command} ${args.join(" ")} failed.`);
	}
}

/** What a name is last given in an .env file, if it is given anything. */
function readValue(envText: string, name: string): string | undefined {
	let found: string | undefined;
	for (const line of envText.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		const separator = trimmed.indexOf("=");
		if (separator === -1) continue;
		if (trimmed.slice(0, separator).trim() !== name) continue;
		const value = trimmed
			.slice(separator + 1)
			.trim()
			.replace(/^(['"])(.*)\1$/, "$2");
		found = value || undefined;
	}
	return found;
}

export function ensureEnvFile(cwd = process.cwd()): string {
	const envPath = path.resolve(cwd, ".env");
	const envExamplePath = path.resolve(cwd, ".env.example");
	if (!fs.existsSync(envPath)) {
		// (Everything that is not in it has a default.)
		if (fs.existsSync(envExamplePath)) fs.copyFileSync(envExamplePath, envPath);
		else fs.writeFileSync(envPath, "", { mode: 0o600 });
		console.log("created .env");
	}
	// (It is to hold a secret, so nobody else on this machine may read it.)
	fs.chmodSync(envPath, 0o600);
	const envText = fs.readFileSync(envPath, "utf8");
	if (!readValue(envText, "MCP_TOKEN")) {
		const token = randomBytes(32).toString("base64url");
		const newLine = envText === "" || envText.endsWith("\n") ? "" : "\n";
		fs.appendFileSync(envPath, `${newLine}MCP_TOKEN=${token}\n`);
		console.log("added a new MCP_TOKEN to .env");
	}
	return readValue(envText, "DATABASE_URL") ?? APP_CONFIG_DEFAULTS.databaseUrl;
}

export function main(cwd = process.cwd()): void {
	const databaseUrl = ensureEnvFile(cwd);
	// three.js comes from the repository's own packages.
	for (const folder of [repositoryRoot(), cwd]) {
		if (fs.existsSync(path.resolve(folder, "node_modules"))) continue;
		console.log(`installing the packages of ${path.basename(folder)}`);
		runCommand(folder, "bun", ["install", "--frozen-lockfile"]);
	}
	runCommand(cwd, "bun", ["run", "db:migrate"], {
		...process.env,
		DATABASE_URL: databaseUrl,
	});
	console.log("bootstrap complete");
}

if (import.meta.main) main();
