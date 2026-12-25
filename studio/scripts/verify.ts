/**
 * The tests that open a port. `verify --local` is `verify` without them, for whoever may not start a server; a test
 * that comes to open one is added here.
 */
const OPENS_A_PORT = [
	"api/app/server.integration.test.ts",
	"scripts/dev.integration.test.ts",
];

const local = process.argv.includes("--local");

type VerifyStep = {
	label: string;
	command: string[];
	summarizeCoverage?: boolean;
};

const steps: VerifyStep[] = [
	{ label: "typecheck", command: ["bun", "run", "typecheck"] },
	{ label: "lint", command: ["bun", "run", "lint"] },
	{ label: "format", command: ["bun", "run", "format:check"] },
	{
		label: "test:coverage",
		command: [
			"bun",
			"run",
			"test:coverage",
			"--only-failures",
			...(local
				? // (The flag takes the place of the list in bunfig.toml.)
					["tests/e2e/**", ...OPENS_A_PORT].map(
						(path) => `--path-ignore-patterns=${path}`,
					)
				: []),
		],
		summarizeCoverage: true,
	},
	{ label: "build", command: ["bun", "run", "build"] },
];

const decoder = new TextDecoder();
const coverageTotals =
	/^All files +\| +(?<functions>\d+\.\d+) +\| +(?<lines>\d+\.\d+) +\|/m;

for (const step of steps) {
	const proc = Bun.spawn(step.command, {
		stdout: "pipe",
		stderr: "pipe",
		env: process.env,
	});

	const [stdout, stderr, exitCode] = await Promise.all([
		new Response(proc.stdout).arrayBuffer(),
		new Response(proc.stderr).arrayBuffer(),
		proc.exited,
	]);

	if (exitCode === 0) {
		const totals = step.summarizeCoverage
			? Bun.stripANSI(decoder.decode(stderr)).match(coverageTotals)?.groups
			: undefined;
		const summary = totals
			? ` (lines ${totals.lines}%, functions ${totals.functions}%)`
			: "";
		console.log(`OK ${step.label}${summary}`);
		continue;
	}

	console.error(`FAIL ${step.label}`);
	console.error(`$ ${step.command.join(" ")}`);

	const stdoutText = decoder.decode(stdout);
	const stderrText = decoder.decode(stderr);
	if (stdoutText.length > 0) console.error(stdoutText.trimEnd());
	if (stderrText.length > 0) console.error(stderrText.trimEnd());

	process.exit(exitCode);
}

console.log(
	local
		? `OK verify --local complete, without ${OPENS_A_PORT.join(" and ")}`
		: "OK verify complete",
);

export {};
