import { describe, expect, it } from 'vitest';
import { loadContent } from './content';
import {
	changesBetween,
	compareDiff,
	defaultSelection,
	effortCounts,
	effortSplit,
	levelsQuery,
	orderedStages,
	parseLevelsQuery
} from './levels-state';
import { buildLevelsPage } from './levels-view';
import { levelFiles } from './__fixtures__/levels';

const page = buildLevelsPage(loadContent(levelFiles()), 'en')!;
const river = page.domains[0];

describe('defaultSelection', () => {
	it('selects the first domain and stage, and compares the first stage with the midpoint stage', () => {
		expect(defaultSelection(page)).toEqual({ domain: 'river', stage: 'p00', a: 'p00', b: 'p50' });
	});

	it('compares with the last stage when no stage sits at the midpoint', () => {
		const shifted = { ...page, midpoint: 60 };
		expect(defaultSelection(shifted).b).toBe('p100');
	});
});

describe('parseLevelsQuery', () => {
	it('returns the default selection for an empty query', () => {
		expect(parseLevelsQuery('', page)).toEqual(defaultSelection(page));
		expect(parseLevelsQuery('?', page)).toEqual(defaultSelection(page));
	});

	it('reads domain, stage, a and b, with or without the leading question mark', () => {
		const expected = { domain: 'river', stage: 'p100', a: 'p50', b: 'p100' };
		expect(parseLevelsQuery('?domain=river&stage=p100&a=p50&b=p100', page)).toEqual(expected);
		expect(parseLevelsQuery('domain=river&stage=p100&a=p50&b=p100', page)).toEqual(expected);
	});

	it('falls back to the default for each value that is unknown', () => {
		expect(parseLevelsQuery('?domain=nope&stage=p77&a=x&b=', page)).toEqual(defaultSelection(page));
	});

	it('keeps valid values when others are invalid', () => {
		expect(parseLevelsQuery('?stage=p50&b=zzz', page)).toEqual({
			domain: 'river',
			stage: 'p50',
			a: 'p00',
			b: 'p50'
		});
	});
});

describe('levelsQuery', () => {
	it('is empty for the default selection', () => {
		expect(levelsQuery(defaultSelection(page), page)).toBe('');
	});

	it('writes only the values that differ from the default', () => {
		expect(levelsQuery({ ...defaultSelection(page), stage: 'p100' }, page)).toBe('stage=p100');
		expect(levelsQuery({ domain: 'river', stage: 'p50', a: 'p50', b: 'p100' }, page)).toBe(
			'stage=p50&a=p50&b=p100'
		);
	});

	it('round-trips through parseLevelsQuery', () => {
		const selection = { domain: 'river', stage: 'p100', a: 'p100', b: 'p00' };
		expect(parseLevelsQuery(levelsQuery(selection, page), page)).toEqual(selection);
	});
});

describe('orderedStages', () => {
	it('returns the lower stage first whatever the order given', () => {
		const forward = orderedStages(page, 'p00', 'p100');
		const backward = orderedStages(page, 'p100', 'p00');
		expect(forward.from.id).toBe('p00');
		expect(forward.to.id).toBe('p100');
		expect(backward).toEqual(forward);
	});

	it('returns the same stage on both sides when both are equal', () => {
		const same = orderedStages(page, 'p50', 'p50');
		expect(same.from.id).toBe('p50');
		expect(same.to.id).toBe('p50');
	});
});

describe('changesBetween', () => {
	it('lists the steps after the lower stage up to and including the higher stage', () => {
		const steps = changesBetween(river, page, 'p00', 'p100');
		expect(steps.map((step) => step.stageId)).toEqual(['p50', 'p100']);
		expect(steps[0].changes[0].effort).toBe('low');
		expect(steps[1].changes[0].effort).toBe('high');
	});

	it('works for any pair and in either order', () => {
		expect(changesBetween(river, page, 'p50', 'p100').map((step) => step.stageId)).toEqual([
			'p100'
		]);
		expect(changesBetween(river, page, 'p100', 'p50').map((step) => step.stageId)).toEqual([
			'p100'
		]);
	});

	it('is empty for the same stage', () => {
		expect(changesBetween(river, page, 'p50', 'p50')).toEqual([]);
	});
});

describe('effortCounts', () => {
	it('counts changes per effort and the total', () => {
		const steps = changesBetween(river, page, 'p00', 'p100');
		expect(effortCounts(steps.flatMap((step) => step.changes))).toEqual({
			low: 1,
			medium: 0,
			high: 1,
			total: 2
		});
	});

	it('is all zero for no changes', () => {
		expect(effortCounts([])).toEqual({ low: 0, medium: 0, high: 0, total: 0 });
	});
});

describe('effortSplit', () => {
	it('splits the steps into those up to the midpoint and those after it', () => {
		expect(effortSplit(river, page)).toEqual({
			upTo: { low: 1, medium: 0, high: 0, total: 1 },
			after: { low: 0, medium: 0, high: 1, total: 1 }
		});
	});
});

describe('compareDiff', () => {
	it('diffs the lower stage with the higher stage whatever the order given', () => {
		const forward = compareDiff(river, page, 'p00', 'p100');
		expect(compareDiff(river, page, 'p100', 'p00')).toEqual(forward);
		const byPath = Object.fromEntries(forward.map((item) => [item.path, item.status]));
		expect(byPath).toEqual({
			'river_temperature.csv': 'renamed',
			'README.md': 'added',
			'metadata.json': 'added'
		});
	});

	it('follows a rename across stages that are not neighbours', () => {
		const forward = compareDiff(river, page, 'p00', 'p100');
		expect(forward.find((item) => item.path === 'river_temperature.csv')?.previousPath).toBe(
			'data.csv'
		);
	});

	it('reports a file that changed between two stages', () => {
		const diff = compareDiff(river, page, 'p50', 'p100');
		expect(diff.find((item) => item.path === 'README.md')?.status).toBe('changed');
		expect(diff.find((item) => item.path === 'river_temperature.csv')?.status).toBe('unchanged');
	});

	it('reports every file as unchanged for the same stage', () => {
		const diff = compareDiff(river, page, 'p50', 'p50');
		expect(diff.every((item) => item.status === 'unchanged')).toBe(true);
	});
});
