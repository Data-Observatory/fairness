import { describe, expect, it } from 'vitest';
import { checkDatasetText, containsIdentifier, findDois, findOrcids } from './levels-identifiers';

// Identifiers in the example datasets are fictional and must say so next to the identifier.
// The only DOI prefix allowed is 10.5072 (the DataCite test prefix, which never resolves).

describe('findDois', () => {
	it('finds bare DOIs with their line number', () => {
		expect(findDois('title\nid: 10.5072/abc.1 (fake)\n')).toEqual([
			{ value: '10.5072/abc.1', line: 2 }
		]);
	});

	it('finds a DOI inside JSON and stops at the closing quote', () => {
		expect(findDois('{"identifier": "10.5072/abc-1", "x": 1}')).toEqual([
			{ value: '10.5072/abc-1', line: 1 }
		]);
	});

	it('does not take a decimal number as a DOI', () => {
		expect(findDois('value,10.5,10.25/3\n')).toEqual([]);
	});
});

describe('findOrcids', () => {
	it('finds ORCID-like identifiers', () => {
		expect(findOrcids('author: 0000-0000-0000-0001')).toEqual([
			{ value: '0000-0000-0000-0001', line: 1 }
		]);
		expect(findOrcids('author: 0000-0000-0000-000X')).toHaveLength(1);
	});

	it('does not take a date as an ORCID', () => {
		expect(findOrcids('2021-03-04')).toEqual([]);
	});
});

describe('containsIdentifier', () => {
	it('is true for a DOI or an ORCID-like id and false otherwise', () => {
		expect(containsIdentifier('doi 10.5072/x (fake)')).toBe(true);
		expect(containsIdentifier('0000-0000-0000-0001 fake')).toBe(true);
		expect(containsIdentifier('plain text, 12.5 and 2021-03-04')).toBe(false);
	});
});

describe('checkDatasetText', () => {
	it('accepts text without identifiers, URLs or addresses', () => {
		expect(checkDatasetText('a,b\n1,2\n')).toEqual([]);
	});

	it('accepts a fictional DOI with the fake marker on the same line', () => {
		expect(checkDatasetText('DOI: 10.5072/workshop.1 (fake DOI, does not resolve)')).toEqual([]);
	});

	it('accepts the marker on a neighbouring line (JSON sibling field)', () => {
		const text =
			'{\n  "identifier": "10.5072/workshop.1",\n  "identifier_note": "FAKE DOI for the workshop"\n}';
		expect(checkDatasetText(text)).toEqual([]);
	});

	it('rejects a DOI that does not use the 10.5072 prefix', () => {
		const problems = checkDatasetText('DOI: 10.1234/real.1 (fake)');
		expect(problems).toHaveLength(1);
		expect(problems[0]).toContain('10.1234/real.1');
		expect(problems[0]).toContain('10.5072');
	});

	it('rejects a fictional DOI without a fake marker', () => {
		const problems = checkDatasetText('DOI: 10.5072/workshop.1');
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(/fake/i);
	});

	it('rejects a marker that is far from the identifier', () => {
		const text = ['DOI: 10.5072/workshop.1', 'a', 'b', 'c', 'd', 'e', 'this is fake'].join('\n');
		expect(checkDatasetText(text)).toHaveLength(1);
	});

	it('rejects an ORCID-like id that is not the fictional form', () => {
		const problems = checkDatasetText('author: 0000-0002-1825-0097 (fake)');
		expect(problems).toHaveLength(1);
		expect(problems[0]).toContain('0000-0002-1825-0097');
	});

	it('accepts the fictional ORCID form with a marker and rejects it without', () => {
		expect(checkDatasetText('author: 0000-0000-0000-0001 (fake ORCID)')).toEqual([]);
		expect(checkDatasetText('author: 0000-0000-0000-0001')).toHaveLength(1);
	});

	it.each([
		'https://example.org/data',
		'https://data.example.org/api/v1',
		'http://example.com',
		'https://repo.invalid/x',
		'https://portal.test/x'
	])('accepts the URL %s', (url) => {
		expect(checkDatasetText(`see ${url}`)).toEqual([]);
	});

	it.each(['https://doi.org/10.1234/x', 'https://zenodo.org/records/1', 'http://www.w3.org/x'])(
		'rejects the URL %s',
		(url) => {
			const problems = checkDatasetText(`see ${url}`);
			expect(problems.length).toBeGreaterThan(0);
			expect(problems.join(' ')).toContain(url);
		}
	);

	it('rejects a lookalike host such as notexample.org', () => {
		expect(checkDatasetText('https://notexample.org/x')).toHaveLength(1);
	});

	it('accepts example addresses and rejects other e-mail addresses', () => {
		expect(checkDatasetText('contact: person@example.org')).toEqual([]);
		expect(checkDatasetText('contact: person@university.edu')).toHaveLength(1);
	});
});
