// Rules for the fictional identifiers in the example datasets of the FAIR levels page. Pure, with
// no imports, so the page and the validation share them.
//
// Every DOI in a dataset file uses the DataCite test prefix 10.5072 (it never resolves), every
// ORCID-like id has the form 0000-0000-0000-000X, every URL points at example.org, example.com or
// a .invalid or .test host, and every e-mail address is on one of those hosts. A DOI or ORCID-like
// id must also have the word "fake" within a few lines of it, so a reader sees it is fictional.

/** The DataCite test prefix: DOIs with it never resolve to a real record. */
export const FAKE_DOI_PREFIX = '10.5072';

/** A marker (the word "fake") must be this many lines or fewer away from an identifier. */
export const MARKER_DISTANCE = 3;

export type Found = { value: string; line: number };

const DOI = /\b10\.\d{4,9}\/[^\s"'<>,;)\]}]+/g;
const ORCID = /(?<![\d-])\d{4}-\d{4}-\d{4}-\d{3}[\dX](?![\d-])/g;
const URL_PATTERN = /\bhttps?:\/\/[^\s"'<>)\]}]+/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const FAKE_ORCID = /^0000-0000-0000-000[\dX]$/;
const MARKER = /\bfake\b/i;

function find(text: string, pattern: RegExp): Found[] {
	const found: Found[] = [];
	const lines = text.split('\n');
	lines.forEach((content, index) => {
		for (const match of content.matchAll(pattern)) {
			found.push({ value: match[0].replace(/[.:]+$/, ''), line: index + 1 });
		}
	});
	return found;
}

export const findDois = (text: string): Found[] => find(text, DOI);
export const findOrcids = (text: string): Found[] => find(text, ORCID);

/** True when the text holds a DOI or an ORCID-like id (the page then shows the fake badge). */
export function containsIdentifier(text: string): boolean {
	return findDois(text).length > 0 || findOrcids(text).length > 0;
}

function hostAllowed(host: string): boolean {
	const name = host.toLowerCase();
	return (
		name === 'example.org' ||
		name === 'example.com' ||
		name.endsWith('.example.org') ||
		name.endsWith('.example.com') ||
		name.endsWith('.invalid') ||
		name.endsWith('.test')
	);
}

function hostOfUrl(value: string): string {
	try {
		return new URL(value).hostname;
	} catch {
		return '';
	}
}

/**
 * Problems found in the text of one dataset file, as sentences naming the value and its line.
 * An empty list means the file follows the rules.
 */
export function checkDatasetText(text: string): string[] {
	const problems: string[] = [];
	const lines = text.split('\n');
	const hasMarkerNear = (line: number) =>
		lines
			.slice(Math.max(0, line - 1 - MARKER_DISTANCE), line + MARKER_DISTANCE)
			.some((content) => MARKER.test(content));

	for (const { value, line } of findDois(text)) {
		if (!value.startsWith(`${FAKE_DOI_PREFIX}/`)) {
			problems.push(
				`line ${line}: DOI "${value}" must use the fictional prefix ${FAKE_DOI_PREFIX} (never a real DOI)`
			);
		} else if (!hasMarkerNear(line)) {
			problems.push(
				`line ${line}: DOI "${value}" needs the word "fake" within ${MARKER_DISTANCE} lines (for example "fake DOI, does not resolve")`
			);
		}
	}
	for (const { value, line } of findOrcids(text)) {
		if (!FAKE_ORCID.test(value)) {
			problems.push(
				`line ${line}: ORCID-like id "${value}" must use the fictional form 0000-0000-0000-000X`
			);
		} else if (!hasMarkerNear(line)) {
			problems.push(
				`line ${line}: ORCID-like id "${value}" needs the word "fake" within ${MARKER_DISTANCE} lines`
			);
		}
	}
	for (const { value, line } of find(text, URL_PATTERN)) {
		if (!hostAllowed(hostOfUrl(value))) {
			problems.push(
				`line ${line}: URL "${value}" is not allowed (use example.org, example.com, or a .invalid or .test host)`
			);
		}
	}
	lines.forEach((content, index) => {
		for (const match of content.matchAll(EMAIL)) {
			if (!hostAllowed(match[1])) {
				problems.push(
					`line ${index + 1}: address "${match[0]}" is not allowed (use example.org, example.com, or a .invalid or .test host)`
				);
			}
		}
	});
	return problems;
}
