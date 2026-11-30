import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ContentError, loadContent } from './content';
import { siteSchema } from './schema';
import { validateProject } from './validate';
import { EM_DASH, loadFixtureFiles, mutate, without, type Files } from './__fixtures__/helpers';
import { LEVELS, RIVER, levelFiles, stageFile } from './__fixtures__/levels';

const base = levelFiles();
const issue = (file: string, path: string) => expect.objectContaining({ file, path });

function issuesOf(files: Files) {
	try {
		loadContent(files);
	} catch (error) {
		if (error instanceof ContentError) return error.issues;
		throw error;
	}
	throw new Error('expected loadContent to throw a ContentError');
}

const withFile = (files: Files, path: string, text: string): Files => ({ ...files, [path]: text });

describe('levels: loading a valid set', () => {
	it('loads the stages, the effort labels and the domain', () => {
		const { levels } = loadContent(base);
		expect(levels).toBeDefined();
		expect(levels!.stages.map((stage) => [stage.id, stage.percent])).toEqual([
			['p00', 0],
			['p50', 50],
			['p100', 100]
		]);
		expect(levels!.effort.medium.en).toBe('Medium');
		expect(levels!.domains.map((domain) => domain.id)).toEqual(['river']);
	});

	it('reads the file text from disk next to the listed file', () => {
		const river = loadContent(base).levels!.domains[0];
		expect(river.stages.map((stage) => stage.id)).toEqual(['p00', 'p50', 'p100']);
		expect(river.stages[0].files[0]).toMatchObject({ path: 'data.csv', kind: 'data' });
		expect(river.stages[0].files[0].content).toBe('t1,t2\n1,10.5\n2,11.0\n');
	});

	it('gives the steps after the first stage their changes and none to the first stage', () => {
		const river = loadContent(base).levels!.domains[0];
		expect(river.stages[0].changes).toEqual([]);
		expect(river.stages[1].changes).toHaveLength(1);
		expect(river.stages[1].changes[0]).toMatchObject({ effort: 'low', tools: ['f-uji'] });
	});

	it('keeps one key for a file that is renamed and then kept under its new name', () => {
		const river = loadContent(base).levels!.domains[0];
		const [p00, p50, p100] = river.stages;
		expect(p50.files[0].key).toBe(p00.files[0].key);
		expect(p100.files[0].key).toBe(p00.files[0].key);
		expect(p50.files[1].key).not.toBe(p50.files[0].key);
	});

	it('sorts domains by id', () => {
		let files = withFile(base, 'content/levels/alpine/domain.yaml', base[RIVER]);
		files = mutate(files, 'content/levels/alpine/domain.yaml', (doc) => {
			doc.id = 'alpine';
		});
		for (const [path, text] of Object.entries(base)) {
			if (path.startsWith('content/levels/river/p')) {
				files[path.replace('/river/', '/alpine/')] = text;
			}
		}
		expect(loadContent(files).levels!.domains.map((domain) => domain.id)).toEqual([
			'alpine',
			'river'
		]);
	});

	it('has no levels when there are no level files (the feature is optional)', () => {
		expect(loadContent(loadFixtureFiles()).levels).toBeUndefined();
	});

	it('ignores the _template folder', () => {
		const files = withFile(base, 'content/levels/_template/README.md', '# How to add a domain\n');
		expect(() => loadContent(files)).not.toThrow();
	});
});

describe('levels: site feature flag', () => {
	const site = parse(base['content/site.yaml']);

	it('allows an optional features.levels boolean in site.yaml', () => {
		expect(siteSchema.safeParse(site).success).toBe(true);
		const flag = (levels: unknown) =>
			siteSchema.safeParse({ ...site, features: { ...site.features, levels } }).success;
		expect(flag(true)).toBe(true);
		expect(flag(false)).toBe(true);
		expect(flag('yes')).toBe(false);
	});
});

describe('levels: files and folders', () => {
	it('reports levels.yaml as missing when domain files exist without it', () => {
		expect(issuesOf(without(base, LEVELS))).toContainEqual(issue(LEVELS, ''));
	});

	it('reports a domain folder without domain.yaml', () => {
		const issues = issuesOf(without(base, RIVER));
		expect(issues).toContainEqual(issue(RIVER, ''));
	});

	it('reports an unexpected file in the levels folder', () => {
		const issues = issuesOf(withFile(base, 'content/levels/notes.txt', 'x'));
		expect(issues).toContainEqual(issue('content/levels/notes.txt', ''));
	});

	it('reports a domain id that differs from its folder name', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.id = 'lake';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'id'));
	});

	it('reports a missing stage in a domain', () => {
		const files = mutate(base, RIVER, (doc) => {
			delete doc.stages.p100;
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p100'));
	});

	it('reports a stage key that levels.yaml does not define', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p75 = doc.stages.p50;
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p75'));
	});

	it('reports a listed file that is not on disk', () => {
		const issues = issuesOf(without(base, stageFile('p50', 'README.md')));
		expect(issues).toContainEqual(issue(RIVER, 'stages.p50.files.1.path'));
	});

	it('reports a file in a stage folder that domain.yaml does not list', () => {
		const stray = stageFile('p50', 'extra.txt');
		expect(issuesOf(withFile(base, stray, 'x'))).toContainEqual(issue(stray, ''));
	});

	it('reports a stage folder that levels.yaml does not define', () => {
		const stray = stageFile('p75', 'data.csv');
		expect(issuesOf(withFile(base, stray, 'a,b\n1,2\n'))).toContainEqual(issue(stray, ''));
	});

	it('reports a path listed twice in one stage', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.files.push({ ...doc.stages.p50.files[1] });
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.files.2.path'));
	});

	it('rejects a path with a folder part', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p00.files[0].path = 'sub/data.csv';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p00.files.0.path'));
	});

	it('rejects a file extension that is not allowed', () => {
		let files = mutate(base, RIVER, (doc) => {
			doc.stages.p00.files[0].path = 'data.exe';
		});
		files = withFile(
			without(files, stageFile('p00', 'data.csv')),
			stageFile('p00', 'data.exe'),
			'x'
		);
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p00.files.0.path'));
	});

	it('rejects a file larger than 8 KB', () => {
		const path = stageFile('p00', 'data.csv');
		const files = withFile(base, path, `a,b\n${'1,2\n'.repeat(3000)}`);
		expect(issuesOf(files)).toContainEqual(issue(path, ''));
	});

	it('accepts a file of exactly 8 KB', () => {
		const path = stageFile('p00', 'data.csv');
		const header = 'a,b\n';
		const body = '1,2\n'.repeat(Math.floor((8192 - header.length) / 4));
		const text = `${header}${body}`;
		expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(8192);
		expect(() => loadContent(withFile(base, path, text))).not.toThrow();
	});

	it('rejects a json file that does not parse', () => {
		const path = stageFile('p100', 'metadata.json');
		const files = withFile(base, path, '{"title": ');
		expect(issuesOf(files)).toContainEqual(issue(path, ''));
	});

	it('rejects an empty csv file', () => {
		const path = stageFile('p00', 'data.csv');
		expect(issuesOf(withFile(base, path, '  \n'))).toContainEqual(issue(path, ''));
	});

	it('rejects an empty text file', () => {
		const path = stageFile('p50', 'README.md');
		expect(issuesOf(withFile(base, path, ''))).toContainEqual(issue(path, ''));
	});
});

describe('levels: stages in levels.yaml', () => {
	it('rejects a percent that is not in order', () => {
		const files = mutate(base, LEVELS, (doc) => {
			doc.stages[1].percent = 120;
		});
		expect(issuesOf(files).length).toBeGreaterThan(0);
	});

	it('rejects two stages with the same percent', () => {
		const files = mutate(base, LEVELS, (doc) => {
			doc.stages[2].percent = 50;
		});
		expect(issuesOf(files)).toContainEqual(issue(LEVELS, 'stages.2.percent'));
	});

	it('rejects stages that are not in increasing order', () => {
		const files = mutate(base, LEVELS, (doc) => {
			doc.stages.reverse();
		});
		expect(issuesOf(files)).toContainEqual(issue(LEVELS, 'stages.1.percent'));
	});

	it('requires the effort labels', () => {
		const files = mutate(base, LEVELS, (doc) => {
			delete doc.effort.high;
		});
		expect(issuesOf(files)).toContainEqual(issue(LEVELS, 'effort.high'));
	});
});

describe('levels: localized text', () => {
	it('requires a Spanish caption', () => {
		const files = mutate(base, RIVER, (doc) => {
			delete doc.stages.p00.files[0].caption.es;
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p00.files.0.caption.es'));
	});

	it('requires a Spanish stage name', () => {
		const files = mutate(base, LEVELS, (doc) => {
			delete doc.stages[0].name.es;
		});
		expect(issuesOf(files)).toContainEqual(issue(LEVELS, 'stages.0.name.es'));
	});

	it('rejects a TODO placeholder in the Spanish text of a change', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.changes[0].text.es = 'TODO traducir';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.changes.0.text.es'));
	});
});

describe('levels: changes', () => {
	it('rejects an unknown effort', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.changes[0].effort = 'huge';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.changes.0.effort'));
	});

	it('rejects changes on the first stage', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p00.changes = doc.stages.p50.changes;
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p00.changes'));
	});

	it('requires at least one change on every later stage', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p100.changes = [];
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p100.changes'));
	});

	it('rejects a tool id that does not exist', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.changes[0].tools = ['no-such-tool'];
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.changes.0.tools.0'));
	});

	it('rejects a file path that is not in the stage or the one before it', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.changes[0].files = ['nothing.txt'];
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.changes.0.files.0'));
	});

	it('rejects replaces that names no file of the previous stage', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.files[0].replaces = 'missing.csv';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p50.files.0.replaces'));
	});

	it('rejects replaces on the first stage', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p00.files[0].replaces = 'data.csv';
		});
		expect(issuesOf(files)).toContainEqual(issue(RIVER, 'stages.p00.files.0.replaces'));
	});
});

describe('levels: fictional identifiers in the dataset files', () => {
	const metadata = stageFile('p100', 'metadata.json');
	const json = (extra: Record<string, string>) => JSON.stringify({ title: 'x', ...extra }, null, 2);

	it('accepts a fake DOI marked next to the identifier', () => {
		expect(() => loadContent(base)).not.toThrow();
	});

	it('rejects a DOI that does not use the fictional prefix', () => {
		const files = withFile(
			base,
			metadata,
			json({ identifier: '10.1234/real', identifier_note: 'FAKE' })
		);
		expect(issuesOf(files)).toContainEqual(issue(metadata, ''));
	});

	it('rejects a fictional DOI without the explicit fake marker', () => {
		const files = withFile(base, metadata, json({ identifier: '10.5072/workshop.river' }));
		const found = issuesOf(files).find((item) => item.file === metadata);
		expect(found?.message).toMatch(/fake/i);
	});

	it('rejects a real looking ORCID id', () => {
		const files = withFile(
			base,
			metadata,
			json({ creator_id: '0000-0002-1825-0097', note: 'FAKE' })
		);
		expect(issuesOf(files)).toContainEqual(issue(metadata, ''));
	});

	it('rejects a URL on a real host', () => {
		const files = withFile(base, metadata, json({ landing: 'https://zenodo.org/records/1' }));
		const found = issuesOf(files).find((item) => item.file === metadata);
		expect(found?.message).toContain('https://zenodo.org/records/1');
	});

	it('accepts a URL on example.org', () => {
		const files = withFile(base, metadata, json({ landing: 'https://data.example.org/river' }));
		expect(() => loadContent(files)).not.toThrow();
	});

	it('names the file and the line of a problem', () => {
		const files = withFile(base, metadata, json({ identifier: '10.5072/workshop.river' }));
		const found = issuesOf(files).find((item) => item.file === metadata);
		expect(found?.message).toMatch(/line \d+/);
	});
});

describe('levels: style lint', () => {
	it('lints captions and changes of domain.yaml', () => {
		const files = mutate(base, RIVER, (doc) => {
			doc.stages.p50.changes[0].text.en = `Rename${EM_DASH}and add a README`;
		});
		const { problems } = validateProject(files, { en: {}, es: {} });
		expect(problems).toContainEqual(
			expect.objectContaining({
				file: RIVER,
				path: 'stages.p50.changes.0.text.en',
				message: expect.stringContaining('forbidden-character')
			})
		);
	});

	it('lints the stage names of levels.yaml', () => {
		const files = mutate(base, LEVELS, (doc) => {
			doc.stages[0].name.es = 'Es el mejor nivel';
		});
		const { problems } = validateProject(files, { en: {}, es: {} });
		expect(problems).toContainEqual(
			expect.objectContaining({ file: LEVELS, path: 'stages.0.name.es' })
		);
	});

	it('does not lint the body of a dataset file', () => {
		const path = stageFile('p50', 'README.md');
		const files = withFile(base, path, `# River${EM_DASH}temperature\n\nthe best readings\n`);
		const { problems } = validateProject(files, { en: {}, es: {} });
		expect(problems).toEqual([]);
	});

	it('passes for the valid set', () => {
		expect(validateProject(base, { en: {}, es: {} }).problems).toEqual([]);
	});
});
