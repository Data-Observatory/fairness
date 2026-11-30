import { diffStages, type FileDiff } from './levels-diff.ts';
import type { ChangeView, DomainView, LevelsPage, StageView } from './levels-view.ts';

// Client-safe part of the FAIR levels page: the selection kept in the address, the stages being
// compared, and the numbers of the summary strip. Only types are imported from the view.

const PARAMS = ['domain', 'stage', 'a', 'b'] as const;

export type LevelsSelection = {
	domain: string;
	/** The stage whose files are shown. */
	stage: string;
	/** The two stages that are compared (any two, in any order). */
	a: string;
	b: string;
};

export type EffortCounts = { low: number; medium: number; high: number; total: number };

/** First domain, first stage, and the first stage compared with the one at the midpoint. */
export function defaultSelection(page: LevelsPage): LevelsSelection {
	const first = page.stages[0].id;
	const middle = page.stages.find((stage) => stage.percent === page.midpoint);
	return {
		domain: page.domains[0].id,
		stage: first,
		a: first,
		b: (middle ?? page.stages[page.stages.length - 1]).id
	};
}

/** Reads the query string (with or without `?`). A value that is not known gives the default. */
export function parseLevelsQuery(search: string, page: LevelsPage): LevelsSelection {
	const defaults = defaultSelection(page);
	const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
	const stageIds = page.stages.map((stage) => stage.id);
	const pick = (name: (typeof PARAMS)[number], allowed: string[]) => {
		const value = params.get(name);
		return value !== null && allowed.includes(value) ? value : defaults[name];
	};
	return {
		domain: pick(
			'domain',
			page.domains.map((domain) => domain.id)
		),
		stage: pick('stage', stageIds),
		a: pick('a', stageIds),
		b: pick('b', stageIds)
	};
}

/** The query string (without `?`) for a selection: only the values that differ from the default. */
export function levelsQuery(selection: LevelsSelection, page: LevelsPage): string {
	const defaults = defaultSelection(page);
	return PARAMS.filter((name) => selection[name] !== defaults[name])
		.map((name) => `${name}=${encodeURIComponent(selection[name])}`)
		.join('&');
}

/** The two stages with the lower level first, whatever the order they were chosen in. */
export function orderedStages(
	page: LevelsPage,
	a: string,
	b: string
): { from: StageView; to: StageView } {
	const first = page.stages.find((stage) => stage.id === a) ?? page.stages[0];
	const second = page.stages.find((stage) => stage.id === b) ?? page.stages[0];
	return first.percent <= second.percent
		? { from: first, to: second }
		: { from: second, to: first };
}

export type ChangeStep = { stageId: string; percent: number; changes: ChangeView[] };

/** The changes after the lower stage up to and including the higher one, step by step. */
export function changesBetween(
	domain: DomainView,
	page: LevelsPage,
	a: string,
	b: string
): ChangeStep[] {
	const { from, to } = orderedStages(page, a, b);
	return page.stages
		.filter((stage) => stage.percent > from.percent && stage.percent <= to.percent)
		.flatMap((stage) => {
			const entry = domain.stages.find((item) => item.id === stage.id);
			return entry ? [{ stageId: stage.id, percent: stage.percent, changes: entry.changes }] : [];
		});
}

export function effortCounts(changes: readonly Pick<ChangeView, 'effort'>[]): EffortCounts {
	const counts: EffortCounts = { low: 0, medium: 0, high: 0, total: changes.length };
	for (const change of changes) counts[change.effort]++;
	return counts;
}

/** Effort of the steps into stages up to the midpoint, and of the steps after it. */
export function effortSplit(
	domain: DomainView,
	page: LevelsPage
): { upTo: EffortCounts; after: EffortCounts } {
	const inStage = (test: (percent: number) => boolean) =>
		effortCounts(
			page.stages
				.filter((stage) => stage.index > 0 && test(stage.percent))
				.flatMap((stage) => domain.stages.find((item) => item.id === stage.id)?.changes ?? [])
		);
	return {
		upTo: inStage((percent) => percent <= page.midpoint),
		after: inStage((percent) => percent > page.midpoint)
	};
}

/** File by file differences from the lower stage to the higher one. */
export function compareDiff(
	domain: DomainView,
	page: LevelsPage,
	a: string,
	b: string
): FileDiff[] {
	const { from, to } = orderedStages(page, a, b);
	const files = (id: string) =>
		(domain.stages.find((stage) => stage.id === id)?.files ?? []).map(
			({ key, path, kind, caption, content }) => ({ key, path, kind, caption, content })
		);
	return diffStages(files(from.id), files(to.id));
}
