type CspDirectives = Record<string, string[]>;

export const appContentSecurityPolicy: CspDirectives = {
	defaultSrc: ["'self'"],
	baseUri: ["'self'"],
	connectSrc: ["'self'"],
	fontSrc: ["'self'", "data:"],
	formAction: ["'self'"],
	frameAncestors: ["'self'"],
	imgSrc: ["'self'", "data:", "blob:"],
	manifestSrc: ["'self'"],
	objectSrc: ["'none'"],
	scriptSrc: ["'self'"],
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
