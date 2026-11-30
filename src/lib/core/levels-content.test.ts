import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getContent, loadContent } from './content';
import { buildLevelsPage } from './levels-view';
import { effortSplit } from './levels-state';
import { containsIdentifier } from './levels-identifiers';
import en from '../../../messages/en.json';
import es from '../../../messages/es.json';

// Tests the REAL content/levels folder: structure, the progression the workshop describes, and
// the rules for fictional identifiers. No wording is fixed here.

const ROOT = process.cwd();
const content = () => getContent();
const levels = () => {
	const found = content().levels;
	if (!found) throw new Error('content/levels is missing');
	return found;
};
const pageFor = (locale: 'en' | 'es') => buildLevelsPage(content(), locale)!;

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});
}

const PERCENTS = [0, 10, 30, 50, 80, 100];
const STAGE_IDS = ['p00', 'p10', 'p30', 'p50', 'p80', 'p100'];

describe('real levels: stages and domains', () => {
	it('defines the six stages 0, 10, 30, 50, 80 and 100', () => {
		expect(levels().stages.map((stage) => stage.percent)).toEqual(PERCENTS);
		expect(levels().stages.map((stage) => stage.id)).toEqual(STAGE_IDS);
	});

	it('has the domains biodiversity, environment and health', () => {
		expect(levels().domains.map((domain) => domain.id)).toEqual([
			'biodiversity',
			'environment',
			'health'
		]);
	});

	it('gives every domain every stage, each with at least one file', () => {
		for (const domain of levels().domains) {
			expect(domain.stages.map((stage) => stage.id)).toEqual(STAGE_IDS);
			for (const stage of domain.stages) {
				expect(stage.files.length, `${domain.id}/${stage.id}`).toBeGreaterThan(0);
			}
		}
	});

	it('gives every step after the first at least one change, and the first none', () => {
		for (const domain of levels().domains) {
			expect(domain.stages[0].changes).toEqual([]);
			for (const stage of domain.stages.slice(1)) {
				expect(stage.changes.length, `${domain.id}/${stage.id}`).toBeGreaterThan(0);
			}
		}
	});

	it('links changes to tools of the finder only', () => {
		const ids = new Set(content().tools.map((tool) => tool.id));
		for (const domain of levels().domains) {
			for (const stage of domain.stages) {
				for (const change of stage.changes) {
					for (const id of change.tools ?? []) expect(ids.has(id), id).toBe(true);
				}
			}
		}
	});
});

describe('real levels: the progression of the example datasets', () => {
	const stageOf = (domainId: string, stageId: string) =>
		levels()
			.domains.find((domain) => domain.id === domainId)!
			.stages.find((stage) => stage.id === stageId)!;
	const kindsOf = (domainId: string, stageId: string) =>
		stageOf(domainId, stageId).files.map((file) => file.kind);

	it.each(['biodiversity', 'environment', 'health'])(
		'%s: the first stage has a table and no README or metadata',
		(domainId) => {
			const kinds = kindsOf(domainId, 'p00');
			expect(kinds).toContain('data');
			expect(kinds).not.toContain('readme');
			expect(kinds).not.toContain('metadata');
		}
	);

	it.each(['biodiversity', 'environment', 'health'])(
		'%s: the 10 and 30 stages are README based, with no structured metadata file',
		(domainId) => {
			for (const stageId of ['p10', 'p30']) {
				const kinds = kindsOf(domainId, stageId);
				expect(kinds, `${domainId}/${stageId}`).toContain('readme');
				expect(kinds, `${domainId}/${stageId}`).not.toContain('metadata');
			}
		}
	);

	it.each(['biodiversity', 'environment', 'health'])(
		'%s: the 50 stage adds structured metadata, a data dictionary and a licence',
		(domainId) => {
			const kinds = kindsOf(domainId, 'p50');
			for (const kind of ['readme', 'metadata', 'dictionary', 'license']) {
				expect(kinds, `${domainId}/p50`).toContain(kind);
			}
		}
	);

	it.each(['biodiversity', 'environment', 'health'])(
		'%s: no fictional identifier before the 80 stage, and one from the 80 stage on',
		(domainId) => {
			const hasIdentifier = (stageId: string) =>
				stageOf(domainId, stageId).files.some((file) => containsIdentifier(file.content));
			for (const stageId of ['p00', 'p10', 'p30', 'p50']) {
				expect(hasIdentifier(stageId), `${domainId}/${stageId}`).toBe(false);
			}
			for (const stageId of ['p80', 'p100']) {
				expect(hasIdentifier(stageId), `${domainId}/${stageId}`).toBe(true);
			}
		}
	);

	it.each(['biodiversity', 'environment', 'health'])(
		'%s: the last stage holds at least as many files as the 80 stage',
		(domainId) => {
			expect(stageOf(domainId, 'p100').files.length).toBeGreaterThanOrEqual(
				stageOf(domainId, 'p80').files.length
			);
		}
	);
});

describe('real levels: the workshop message is backed by the effort tags', () => {
	// Steps into a stage up to the midpoint (about 50%) against the steps after it.
	it('has no high effort step up to the 50 stage', () => {
		for (const domain of pageFor('en').domains) {
			expect(effortSplit(domain, pageFor('en')).upTo.high, domain.id).toBe(0);
		}
	});

	it('has mostly low effort steps up to the 50 stage, in every domain', () => {
		const page = pageFor('en');
		for (const domain of page.domains) {
			const { upTo } = effortSplit(domain, page);
			expect(upTo.total).toBeGreaterThan(0);
			expect(upTo.low / upTo.total, domain.id).toBeGreaterThan(0.5);
		}
	});

	it('has mostly medium or high effort steps after the 50 stage, in every domain', () => {
		const page = pageFor('en');
		for (const domain of page.domains) {
			const { after } = effortSplit(domain, page);
			expect(after.total).toBeGreaterThan(0);
			expect((after.medium + after.high) / after.total, domain.id).toBeGreaterThan(0.5);
		}
	});

	it('has a larger share of high effort steps after the 50 stage than before it, overall', () => {
		const page = pageFor('en');
		let upTo = { high: 0, total: 0 };
		let after = { high: 0, total: 0 };
		for (const domain of page.domains) {
			const split = effortSplit(domain, page);
			upTo = { high: upTo.high + split.upTo.high, total: upTo.total + split.upTo.total };
			after = { high: after.high + split.after.high, total: after.total + split.after.total };
		}
		expect(after.high / after.total).toBeGreaterThan(upTo.high / upTo.total);
	});
});

describe('real levels: wording', () => {
	const strings = (value: unknown): string[] =>
		typeof value === 'string'
			? [value]
			: Array.isArray(value)
				? value.flatMap(strings)
				: value !== null && typeof value === 'object'
					? Object.values(value).flatMap(strings)
					: [];

	// File bodies and file contents are data; the rest of the level data is wording.
	const wording = () => {
		const { stages, effort, domains } = levels();
		const prose = domains.map((domain) => ({
			name: domain.name,
			description: domain.description,
			basedOn: domain.basedOn,
			stages: domain.stages.map((stage) => ({
				files: stage.files.map((file) => file.caption),
				changes: stage.changes
			}))
		}));
		return strings({ stages, effort, prose });
	};

	it('never writes a percentage in the content: the page adds it, with "approx."', () => {
		for (const text of wording()) expect(text).not.toMatch(/%/);
	});

	it('never calls a level a score or compliance, in English or Spanish', () => {
		const pattern =
			/\b(scores?|scoring|compliance|compliant|puntaje|puntuaci[oó]n|cumplimiento)\b/i;
		for (const text of wording()) expect(text).not.toMatch(pattern);
		for (const [key, text] of [...Object.entries(en), ...Object.entries(es)]) {
			if (key.startsWith('levels_') && typeof text === 'string') {
				expect(text, key).not.toMatch(pattern);
			}
		}
	});

	it('shows every percentage in the UI messages with approx. or aprox.', () => {
		for (const [messages, word] of [
			[en, 'approx.'],
			[es, 'aprox.']
		] as const) {
			const percentMessages = Object.entries(messages).filter(
				([key, text]) =>
					key.startsWith('levels_') && typeof text === 'string' && /\{percent\}/.test(text)
			);
			expect(percentMessages.length).toBeGreaterThan(0);
			for (const [key, text] of percentMessages) expect(text, key).toContain(word);
		}
	});

	it('has the illustrative-levels banner in both languages', () => {
		expect(en.levels_banner).toBe(
			'Illustrative levels for a workshop. FAIR has no official 0-100 scale; the percentages are references and can change.'
		);
		expect(typeof es.levels_banner).toBe('string');
		expect(es.levels_banner.length).toBeGreaterThan(20);
	});
});

describe('real levels: the template', () => {
	const template = join(ROOT, 'content', 'levels', '_template');

	it('exists, with a README that explains how to add a domain', () => {
		expect(existsSync(join(template, 'README.md'))).toBe(true);
		expect(existsSync(join(template, 'domain.yaml'))).toBe(true);
		expect(readFileSync(join(template, 'README.md'), 'utf8')).toMatch(/domain/i);
	});

	it('is itself a valid domain when copied to a new folder', () => {
		const files: Record<string, string> = {};
		const contentDir = join(ROOT, 'content');
		for (const full of walk(contentDir)) {
			const name = relative(ROOT, full).split(sep).join('/');
			if (name === 'content/tool.schema.json' || name === 'content/levels/_template/README.md')
				continue;
			files[name.replace('content/levels/_template/', 'content/levels/example-domain/')] =
				readFileSync(full, 'utf8');
		}
		files['content/levels/example-domain/domain.yaml'] = readFileSync(
			join(template, 'domain.yaml'),
			'utf8'
		).replace(/^id: .*$/m, 'id: example-domain');
		const loaded = loadContent(files);
		expect(loaded.levels!.domains.map((domain) => domain.id)).toContain('example-domain');
	});
});
