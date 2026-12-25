type CspDirectives = Record<string, string[]>;

export const appContentSecurityPolicy: CspDirectives = {
	defaultSrc: ["'self'"],
	baseUri: ["'self'"],
	// (The pictures of a model are read from what the page has unpacked itself.)
	connectSrc: ["'self'", "blob:"],
	fontSrc: ["'self'", "data:"],
	formAction: ["'self'"],
	frameAncestors: ["'self'"],
	imgSrc: ["'self'", "data:", "blob:"],
	manifestSrc: ["'self'"],
	objectSrc: ["'none'"],
	// (What unpacks the stages' models is WebAssembly. No text can be run as a script for it.)
	scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
	styleSrc: ["'self'", "'unsafe-inline'"],
	workerSrc: ["'self'", "blob:"],
};

const toKebabCase = (value: string): string =>
	value.replace(/[A-Z]+(?![a-z])|[A-Z]/g, (match, offset) =>
		offset ? `-${match.toLowerCase()}` : match.toLowerCase(),
	);

export function serializeContentSecurityPolicy(policy: CspDirectives): string {
	return Object.entries(policy)
		.map(
			([directive, values]) => `${toKebabCase(directive)} ${values.join(" ")}`,
		)
		.join("; ");
}
