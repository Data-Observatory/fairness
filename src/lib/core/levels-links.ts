import { levelsQuery, type LevelsSelection } from './levels-state.ts';
import type { ChangeView, LevelsPage } from './levels-view.ts';

// Links between the tool pages, the levels page and the guided finder, derived from the levels
// content (changes[].tools): no extra YAML. Client-safe: only types come from the view.

export type ToolLevelStep = {
	domainId: string;
	domainName: string;
	stageId: string;
	/** Level number, starting at 0. */
	stageIndex: number;
	percent: number;
	stageName: string;
	/** The text of the change that mentions the tool. */
	text: string;
	/** Query string (without `?`) that opens the levels page on this step. */
	query: string;
};

/**
 * The steps of the example datasets that mention a tool, by domain, then stage, then change.
 * The link opens the stage and compares it with the stage before it (the first stage compares
 * with itself).
 */
export function toolLevelSteps(page: LevelsPage, toolId: string): ToolLevelStep[] {
	return page.domains.flatMap((domain) =>
		page.stages.flatMap((stage, position) => {
			const entry = domain.stages.find((item) => item.id === stage.id);
			if (!entry) return [];
			const previous = page.stages[position - 1] ?? stage;
			const selection: LevelsSelection = {
				domain: domain.id,
				stage: stage.id,
				a: previous.id,
				b: stage.id
			};
			return entry.changes
				.filter((change) => change.tools.some((tool) => tool.id === toolId))
				.map((change) => ({
					domainId: domain.id,
					domainName: domain.name,
					stageId: stage.id,
					stageIndex: stage.index,
					percent: stage.percent,
					stageName: stage.name,
					text: change.text,
					query: levelsQuery(selection, page)
				}));
		})
	);
}

/** The tools named in the changes, each once, in the order they first appear. */
export function toolsInChanges(
	changes: readonly Pick<ChangeView, 'tools'>[]
): { id: string; name: string }[] {
	const seen = new Map<string, { id: string; name: string }>();
	for (const change of changes) {
		for (const tool of change.tools) if (!seen.has(tool.id)) seen.set(tool.id, tool);
	}
	return [...seen.values()];
}
