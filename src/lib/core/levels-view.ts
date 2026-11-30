import type { Content } from './content.ts';
import type { Locale } from './labels.ts';
import { containsIdentifier } from './levels-identifiers.ts';
import { MIDPOINT_PERCENT } from './levels.ts';
import type { Effort, LevelFileKind } from './schema.ts';

// The FAIR levels page as the browser needs it: one locale, text resolved, tool ids turned into
// names. Types only are imported by client code (see levels-state.ts).

export type StageView = {
	id: string;
	/** Level number, starting at 0. */
	index: number;
	percent: number;
	name: string;
	summary: string;
};

export type FileView = {
	/** Identity across stages (a renamed file keeps its key). */
	key: string;
	path: string;
	kind: LevelFileKind;
	caption: string;
	content: string;
	/** True when the text holds a fictional DOI or ORCID-like id: the page shows a badge. */
	hasIdentifier: boolean;
};

export type ChangeView = {
	text: string;
	effort: Effort;
	effortLabel: string;
	work: string;
	tools: { id: string; name: string }[];
	files: string[];
};

export type DomainStageView = { id: string; files: FileView[]; changes: ChangeView[] };

export type DomainView = {
	id: string;
	name: string;
	description: string;
	basedOn?: { text: string; url?: string };
	stages: DomainStageView[];
};

export type LevelsPage = {
	/** Percentage the workshop message splits at (about 50). */
	midpoint: number;
	effortLabels: Record<Effort, string>;
	stages: StageView[];
	domains: DomainView[];
};

/** The page for a locale, or undefined when the feature is off or there is no content. */
export function buildLevelsPage(content: Content, locale: Locale): LevelsPage | undefined {
	const { levels } = content;
	if (!levels || content.site.features.levels === false) return undefined;

	const names = new Map(content.tools.map((tool) => [tool.id, tool.name]));
	const effortLabels: Record<Effort, string> = {
		low: levels.effort.low[locale],
		medium: levels.effort.medium[locale],
		high: levels.effort.high[locale]
	};

	return {
		midpoint: MIDPOINT_PERCENT,
		effortLabels,
		stages: levels.stages.map((stage) => ({
			id: stage.id,
			index: stage.index,
			percent: stage.percent,
			name: stage.name[locale],
			summary: stage.summary[locale]
		})),
		domains: levels.domains.map((domain) => ({
			id: domain.id,
			name: domain.name[locale],
			description: domain.description[locale],
			...(domain.basedOn
				? {
						basedOn: {
							text: domain.basedOn.text[locale],
							...(domain.basedOn.url ? { url: domain.basedOn.url } : {})
						}
					}
				: {}),
			stages: domain.stages.map((stage) => ({
				id: stage.id,
				files: stage.files.map((file) => ({
					key: file.key,
					path: file.path,
					kind: file.kind,
					caption: file.caption[locale],
					content: file.content,
					hasIdentifier: containsIdentifier(file.content)
				})),
				changes: stage.changes.map((change) => ({
					text: change.text[locale],
					effort: change.effort,
					effortLabel: effortLabels[change.effort],
					work: change.work[locale],
					tools: (change.tools ?? []).map((id) => ({ id, name: names.get(id) ?? id })),
					files: change.files ?? []
				}))
			}))
		}))
	};
}
