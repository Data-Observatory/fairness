import { describe, expect, it } from 'vitest';
import { loadContent } from './content';
import { buildLevelsPage } from './levels-view';
import { mutate } from './__fixtures__/helpers';
import { levelFiles } from './__fixtures__/levels';
import { loadFixtureFiles } from './__fixtures__/helpers';

const content = () => loadContent(levelFiles());

describe('buildLevelsPage', () => {
	it('lists the stages with their level number, percent and localized text', () => {
		const page = buildLevelsPage(content(), 'en')!;
		expect(page.stages).toEqual([
			{ id: 'p00', index: 0, percent: 0, name: 'Raw', summary: 'A bare table.' },
			{ id: 'p50', index: 1, percent: 50, name: 'Documented', summary: 'A table with a README.' },
			{
				id: 'p100',
				index: 2,
				percent: 100,
				name: 'Comprehensive',
				summary: 'Machine-readable metadata.'
			}
		]);
	});

	it('uses the Spanish text for the es locale', () => {
		const page = buildLevelsPage(content(), 'es')!;
		expect(page.stages[0].name).toBe('Sin tratar');
		expect(page.effortLabels).toEqual({ low: 'Bajo', medium: 'Medio', high: 'Alto' });
		expect(page.domains[0].name).toBe('Temperatura de un río');
	});

	it('builds the domains with their stages, files and changes', () => {
		const [river] = buildLevelsPage(content(), 'en')!.domains;
		expect(river).toMatchObject({ id: 'river', name: 'River temperature' });
		expect(river.stages.map((stage) => stage.id)).toEqual(['p00', 'p50', 'p100']);
		expect(river.stages[1].files.map((file) => file.path)).toEqual([
			'river_temperature.csv',
			'README.md'
		]);
		expect(river.stages[1].changes[0]).toMatchObject({
			text: 'Rename the file and add a README',
			effort: 'low',
			effortLabel: 'Low',
			work: 'About an hour.',
			files: ['river_temperature.csv', 'README.md']
		});
	});

	it('resolves the tool ids to names', () => {
		const [river] = buildLevelsPage(content(), 'en')!.domains;
		const tools = river.stages[1].changes[0].tools;
		expect(tools).toHaveLength(1);
		expect(tools[0].id).toBe('f-uji');
		expect(tools[0].name.length).toBeGreaterThan(0);
	});

	it('gives each file its text, kind, caption and key', () => {
		const [river] = buildLevelsPage(content(), 'en')!.domains;
		const file = river.stages[0].files[0];
		expect(file).toMatchObject({
			path: 'data.csv',
			kind: 'data',
			caption: 'Raw table',
			content: 't1,t2\n1,10.5\n2,11.0\n'
		});
		expect(typeof file.key).toBe('string');
	});

	it('flags a file that holds a fictional identifier and no other file', () => {
		const [river] = buildLevelsPage(content(), 'en')!.domains;
		const flagged = river.stages.flatMap((stage) =>
			stage.files.filter((file) => file.hasIdentifier).map((file) => `${stage.id}/${file.path}`)
		);
		expect(flagged).toEqual(['p100/metadata.json']);
	});

	it('exposes the midpoint of the workshop message as 50', () => {
		expect(buildLevelsPage(content(), 'en')!.midpoint).toBe(50);
	});

	it('is undefined when the content has no levels', () => {
		expect(buildLevelsPage(loadContent(loadFixtureFiles()), 'en')).toBeUndefined();
	});

	it('is undefined when features.levels is false', () => {
		const files = mutate(levelFiles(), 'content/site.yaml', (doc) => {
			doc.features.levels = false;
		});
		expect(buildLevelsPage(loadContent(files), 'en')).toBeUndefined();
	});

	it('carries the based_on text of a domain when it has one', () => {
		const files = mutate(levelFiles(), 'content/levels/river/domain.yaml', (doc) => {
			doc.based_on = {
				text: { en: 'Modelled on monitoring data.', es: 'Basado en datos de monitoreo.' }
			};
		});
		const [river] = buildLevelsPage(loadContent(files), 'es')!.domains;
		expect(river.basedOn).toEqual({ text: 'Basado en datos de monitoreo.' });
	});
});
