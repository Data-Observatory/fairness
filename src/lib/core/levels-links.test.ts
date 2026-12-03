import { describe, expect, it } from 'vitest';
import { loadContent } from './content';
import { buildLevelsPage, type ChangeView, type LevelsPage } from './levels-view';
import { toolLevelSteps, toolsInChanges } from './levels-links';
import { levelFiles } from './__fixtures__/levels';

// The links between the tool pages, the levels page and the guided finder are derived from the
// levels content: no new YAML. The fixture has the stages p00, p50 and p100, one domain (river),
// the tool f-uji in the step into p50 and the tool fair-enough in the step into p100.

const page = (locale: 'en' | 'es' = 'en'): LevelsPage =>
	buildLevelsPage(loadContent(levelFiles()), locale)!;

describe('toolLevelSteps', () => {
	it('lists the step of the domain whose changes mention the tool', () => {
		const steps = toolLevelSteps(page(), 'f-uji');
		expect(steps).toHaveLength(1);
		expect(steps[0]).toMatchObject({
			domainId: 'river',
			domainName: 'River temperature',
			stageId: 'p50',
			stageIndex: 1,
			percent: 50,
			stageName: 'Documented'
		});
		expect(steps[0].text.length).toBeGreaterThan(0);
	});

	it('finds the tool in a later step too', () => {
		const steps = toolLevelSteps(page(), 'fair-enough');
		expect(steps.map((step) => step.stageId)).toEqual(['p100']);
	});

	it('gives nothing for a tool that no step mentions', () => {
		expect(toolLevelSteps(page(), 'howfairis')).toEqual([]);
		expect(toolLevelSteps(page(), 'no-such-tool')).toEqual([]);
	});

	it('links to the step: the stage and the comparison with the previous stage', () => {
		// The default selection is the first stage compared with the midpoint stage (p50), so only
		// the values that differ from it are in the query.
		expect(toolLevelSteps(page(), 'f-uji')[0].query).toBe('stage=p50');
		expect(toolLevelSteps(page(), 'fair-enough')[0].query).toBe('stage=p100&a=p50&b=p100');
	});

	it('adds the domain to the query when it is not the first domain', () => {
		const base = page();
		const two: LevelsPage = {
			...base,
			domains: [...base.domains, { ...base.domains[0], id: 'second', name: 'Second' }]
		};
		const steps = toolLevelSteps(two, 'f-uji');
		expect(steps.map((step) => step.domainId)).toEqual(['river', 'second']);
		expect(steps[0].query).toBe('stage=p50');
		expect(steps[1].query).toBe('domain=second&stage=p50');
	});

	it('is resolved in the locale of the page', () => {
		const [step] = toolLevelSteps(page('es'), 'f-uji');
		expect(step.domainName).toBe('Temperatura de un río');
		expect(step.stageName).toBe(page('es').stages[1].name);
	});
});

describe('toolsInChanges', () => {
	const change = (...tools: string[]): Pick<ChangeView, 'tools'> => ({
		tools: tools.map((id) => ({ id, name: id.toUpperCase() }))
	});

	it('lists each tool once, in the order it first appears', () => {
		expect(toolsInChanges([change('b', 'a'), change('a', 'c'), change('b')])).toEqual([
			{ id: 'b', name: 'B' },
			{ id: 'a', name: 'A' },
			{ id: 'c', name: 'C' }
		]);
	});

	it('is empty when no change names a tool', () => {
		expect(toolsInChanges([change(), change()])).toEqual([]);
		expect(toolsInChanges([])).toEqual([]);
	});
});
