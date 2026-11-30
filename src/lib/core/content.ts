import { parse } from 'yaml';
import { z } from 'zod';
import {
	caveatsSchema,
	changelogSchema,
	domainSchema,
	finderSchema,
	isIsoDate,
	levelsSchema,
	sectionsSchema,
	siteSchema,
	taxonomySchema,
	toolSchema,
	wizardSchema,
	TAXONOMY_GROUPS,
	WIZARD_BOOLEAN_QUESTIONS,
	type Caveats,
	type Changelog,
	type Finder,
	type Sections,
	type Site,
	type Taxonomy,
	type Tool,
	type Wizard
} from './schema.ts';
import { localIsoDate } from './freshness.ts';
import {
	LEVELS_DIR,
	LEVELS_FILE,
	buildLevels,
	domainFolders,
	levelsFiles,
	type DomainInput,
	type Levels
} from './levels.ts';

export type Issue = { file: string; path: string; message: string };

export type Content = {
	site: Site;
	taxonomy: Taxonomy;
	sections: Sections;
	finder: Finder;
	caveats: Caveats;
	wizard: Wizard;
	/** Newest first; the cross-checks guarantee the order and that the dates are not in the future. */
	changelog: Changelog;
	/** Sorted by id (plain string order). */
	tools: Tool[];
	/** The FAIR levels page content; undefined when content/levels does not exist. */
	levels: Levels | undefined;
};

export type LoadOptions = {
	/**
	 * Reference date for the "not in the future" check on `last_verified` and changelog dates. Defaults to now.
	 * Only its LOCAL calendar date counts for those. Metrics dates (UTC-sourced) also accept its UTC date.
	 */
	today?: Date;
};

export class ContentError extends Error {
	issues: Issue[];

	constructor(issues: Issue[]) {
		const lines = issues.map(
			(issue) => `${issue.file}: ${issue.path || '(root)'}: ${issue.message}`
		);
		super(`Content is invalid (${issues.length} issue(s)):\n${lines.join('\n')}`);
		this.name = 'ContentError';
		this.issues = issues;
	}
}

const SITE = 'content/site.yaml';
const TAXONOMY = 'content/taxonomy.yaml';
const SECTIONS = 'content/sections.yaml';
const FINDER = 'content/finder.yaml';
const CAVEATS = 'content/caveats.yaml';
const WIZARD = 'content/wizard.yaml';
const CHANGELOG = 'content/changelog.yaml';
const TOOL_FILE = /^content\/tools\/([^/]+)\.yaml$/;
const KNOWN_FILES = new Set([SITE, TAXONOMY, SECTIONS, FINDER, CAVEATS, WIZARD, CHANGELOG]);

const DOI_URL = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/\S+)$/i;
const URL_KEYS = new Set(['url', 'source_code', 'repository', 'contributeUrl']);

/** Rewrites DOI forms (`10.x/y`, `doi:10.x/y`, `http://dx.doi.org/10.x/y`) to `https://doi.org/10.x/y`. */
export function normalizeDoiUrl(value: string): string {
	const match = DOI_URL.exec(value.trim());
	return match ? `https://doi.org/${match[1]}` : value;
}

function normalizeDoiFields(value: unknown): void {
	if (Array.isArray(value)) {
		for (const item of value) normalizeDoiFields(item);
	} else if (value !== null && typeof value === 'object') {
		const record = value as Record<string, unknown>;
		for (const [key, item] of Object.entries(record)) {
			if (URL_KEYS.has(key) && typeof item === 'string') record[key] = normalizeDoiUrl(item);
			else normalizeDoiFields(item);
		}
	}
}

function fromZod(file: string, error: z.ZodError): Issue[] {
	return error.issues.flatMap((issue) => {
		const base = issue.path.map(String);
		if (issue.code === 'unrecognized_keys') {
			return issue.keys.map((key) => ({
				file,
				path: [...base, key].join('.'),
				message: `Unknown key "${key}"`
			}));
		}
		return [{ file, path: base.join('.'), message: issue.message }];
	});
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A localized map: an object of strings that has an `en` or `es` key. */
function isLocalizedMap(value: unknown): value is Record<string, string> {
	return (
		isPlainRecord(value) &&
		('en' in value || 'es' in value) &&
		Object.values(value).every((item) => typeof item === 'string')
	);
}

function visitLocalized(
	value: unknown,
	path: string[],
	visit: (path: string[], map: Record<string, string>) => void
): void {
	if (isLocalizedMap(value)) {
		visit(path, value);
	} else if (Array.isArray(value)) {
		value.forEach((item, index) => visitLocalized(item, [...path, String(index)], visit));
	} else if (isPlainRecord(value)) {
		for (const [key, item] of Object.entries(value)) visitLocalized(item, [...path, key], visit);
	}
}

/**
 * Loads, validates and cross-checks content. `files` maps `content/site.yaml`,
 * `content/tools/<id>.yaml`, ... to the raw YAML text. Throws a ContentError listing every
 * problem with its file and path.
 */
export function loadContent(files: Record<string, string>, options: LoadOptions = {}): Content {
	const issues: Issue[] = [];
	const add = (file: string, path: string, message: string) => issues.push({ file, path, message });

	function load<S extends z.ZodType>(file: string, schema: S): z.infer<S> | undefined {
		const raw = files[file];
		if (raw === undefined) {
			add(file, '', 'File is missing');
			return undefined;
		}
		let data: unknown;
		try {
			data = parse(raw);
		} catch (error) {
			add(
				file,
				'',
				`Invalid YAML: ${error instanceof Error ? error.message.split('\n')[0] : error}`
			);
			return undefined;
		}
		normalizeDoiFields(data);
		const result = schema.safeParse(data);
		if (!result.success) {
			issues.push(...fromZod(file, result.error));
			return undefined;
		}
		return result.data;
	}

	// Anything under content/ that is not a known file or content/tools/<name>.yaml is a mistake
	// (a typo in a file name would otherwise be silently ignored).
	for (const file of Object.keys(files).sort()) {
		// content/levels/ has its own layout, checked file by file in levels.ts.
		if (file.startsWith(`${LEVELS_DIR}/`)) continue;
		if (file.startsWith('content/') && !KNOWN_FILES.has(file) && !TOOL_FILE.test(file)) {
			add(
				file,
				'',
				'Unexpected file (allowed: content/{site,taxonomy,sections,finder,caveats,wizard,changelog}.yaml and content/tools/<id>.yaml)'
			);
		}
	}

	const site = load(SITE, siteSchema);
	const taxonomy = load(TAXONOMY, taxonomySchema);
	const sections = load(SECTIONS, sectionsSchema);
	const finder = load(FINDER, finderSchema);
	const caveats = load(CAVEATS, caveatsSchema);
	const wizard = load(WIZARD, wizardSchema);
	const changelog = load(CHANGELOG, changelogSchema);

	const tools: { file: string; tool: Tool }[] = [];
	const toolFiles = Object.keys(files)
		.filter((file) => {
			const name = TOOL_FILE.exec(file)?.[1];
			return name !== undefined && !name.startsWith('_');
		})
		.sort();
	for (const file of toolFiles) {
		const tool = load(file, toolSchema);
		if (tool) tools.push({ file, tool });
	}

	// FAIR levels: only when the folder has files (the feature is optional).
	let levelsYaml: ReturnType<typeof load<typeof levelsSchema>>;
	const domainInputs: DomainInput[] = [];
	if (levelsFiles(files).length > 0) {
		levelsYaml = load(LEVELS_FILE, levelsSchema);
		for (const folder of domainFolders(files)) {
			const file = `${LEVELS_DIR}/${folder}/domain.yaml`;
			domainInputs.push({ file, folder, data: load(file, domainSchema) });
		}
	}

	const loaded: { file: string; data: unknown }[] = [
		{ file: SITE, data: site },
		{ file: TAXONOMY, data: taxonomy },
		{ file: SECTIONS, data: sections },
		{ file: FINDER, data: finder },
		{ file: CAVEATS, data: caveats },
		{ file: WIZARD, data: wizard },
		{ file: CHANGELOG, data: changelog },
		...tools.map(({ file, tool }) => ({ file, data: tool })),
		{ file: LEVELS_FILE, data: levelsYaml },
		...domainInputs.map(({ file, data }) => ({ file, data }))
	];

	// Locales: declared in site.yaml, required and exclusive on every localized field.
	if (site) {
		if (!site.locales.includes(site.defaultLocale)) {
			add(SITE, 'defaultLocale', `defaultLocale "${site.defaultLocale}" is not in locales`);
		}
		for (const locale of Object.keys(site.style.forbiddenTerms)) {
			if (!site.locales.includes(locale)) {
				add(
					SITE,
					`style.forbiddenTerms.${locale}`,
					`Locale "${locale}" is not declared in site.yaml locales`
				);
			}
		}
		for (const { file, data } of loaded) {
			visitLocalized(data, [], (path, map) => {
				const at = (locale: string) => [...path, locale].join('.');
				for (const locale of Object.keys(map)) {
					if (!site.locales.includes(locale)) {
						add(file, at(locale), `Locale "${locale}" is not declared in site.yaml locales`);
					}
				}
				for (const locale of site.locales) {
					if (!(locale in map)) add(file, at(locale), `Missing translation for locale "${locale}"`);
					else if (locale !== site.defaultLocale && /^\s*TODO\b/.test(map[locale])) {
						add(file, at(locale), 'Placeholder "TODO" left in a non-default locale');
					}
				}
			});
		}
	}

	// Unique ids.
	if (sections) {
		const seen = new Set<string>();
		sections.forEach((section, index) => {
			if (seen.has(section.id))
				add(SECTIONS, `${index}.id`, `Duplicate section id "${section.id}"`);
			seen.add(section.id);
		});
	}
	if (caveats) {
		const seen = new Set<string>();
		caveats.forEach((caveat, index) => {
			if (seen.has(caveat.id)) add(CAVEATS, `${index}.id`, `Duplicate caveat id "${caveat.id}"`);
			seen.add(caveat.id);
		});
	}
	const taxonomyIds: Record<string, Set<string>> = {};
	if (taxonomy) {
		for (const group of TAXONOMY_GROUPS) {
			const seen = new Set<string>();
			taxonomy[group].forEach((value, index) => {
				if (seen.has(value.id)) {
					add(TAXONOMY, `${group}.${index}.id`, `Duplicate id "${value.id}" in ${group}`);
				}
				seen.add(value.id);
			});
			taxonomyIds[group] = seen;
		}
		const groups: readonly string[] = TAXONOMY_GROUPS;
		const seenFilters = new Set<string>();
		taxonomy.filters.forEach((group, index) => {
			if (!groups.includes(group)) {
				add(TAXONOMY, `filters.${index}`, `Unknown taxonomy group "${group}"`);
			}
			if (seenFilters.has(group)) add(TAXONOMY, `filters.${index}`, `Duplicate filter "${group}"`);
			seenFilters.add(group);
		});
	}
	const toolIds = new Set<string>();
	for (const { file, tool } of tools) {
		const name = TOOL_FILE.exec(file)?.[1];
		if (tool.id !== name) add(file, 'id', `id "${tool.id}" must equal the file name "${name}"`);
		if (toolIds.has(tool.id)) add(file, 'id', `Duplicate tool id "${tool.id}"`);
		toolIds.add(tool.id);
	}

	// Wizard: questions are unique, levels only list asked questions, simple is a subset of advanced,
	// and only the boolean questions (api, self_hostable) carry an option label.
	if (wizard) {
		const asked = new Set<string>();
		wizard.questions.forEach((question, index) => {
			if (asked.has(question.id)) {
				add(WIZARD, `questions.${index}.id`, `Duplicate question id "${question.id}"`);
			}
			asked.add(question.id);
			const boolean = (WIZARD_BOOLEAN_QUESTIONS as readonly string[]).includes(question.id);
			if (boolean && question.option === undefined) {
				add(WIZARD, `questions.${index}.option`, `Required for the question "${question.id}"`);
			}
			if (!boolean && question.option !== undefined) {
				add(
					WIZARD,
					`questions.${index}.option`,
					`Not allowed for the taxonomy question "${question.id}"`
				);
			}
		});
		for (const level of ['simple', 'advanced'] as const) {
			const seen = new Set<string>();
			wizard.levels[level].forEach((id, index) => {
				const path = `levels.${level}.${index}`;
				if (seen.has(id)) add(WIZARD, path, `Duplicate question id "${id}" in this level`);
				seen.add(id);
				if (!asked.has(id))
					add(WIZARD, path, `Question "${id}" is listed but has no entry in questions`);
			});
		}
		const advanced = new Set<string>(wizard.levels.advanced);
		wizard.levels.simple.forEach((id, index) => {
			if (!advanced.has(id)) {
				add(WIZARD, `levels.simple.${index}`, `Question "${id}" must also be listed in advanced`);
			}
		});
	}

	// References resolve, dates are not in the future.
	const now = options.today ?? new Date();
	const today = localIsoDate(now);
	// Metrics dates come from the refresh job and from GitHub, which use the UTC day. A date is in
	// the future only when it is after both the local day and the UTC day.
	const utcToday = now.toISOString().slice(0, 10);
	const metricsToday = utcToday > today ? utcToday : today;
	const sectionIds = new Set(sections?.map((section) => section.id));
	for (const { file, tool } of tools) {
		if (sections && !sectionIds.has(tool.section)) {
			add(file, 'section', `Unknown section "${tool.section}"`);
		}
		if (taxonomy) {
			const check = (group: string, value: string, path: string) => {
				if (!taxonomyIds[group].has(value)) add(file, path, `Unknown ${group} id "${value}"`);
			};
			tool.targets?.forEach((value, index) => check('target', value, `targets.${index}`));
			if (tool.mode !== undefined) check('mode', tool.mode, 'mode');
			tool.inputs?.forEach((value, index) => check('input', value, `inputs.${index}`));
			tool.frameworks?.forEach((value, index) => check('framework', value, `frameworks.${index}`));
			check('status', tool.status, 'status');
		}
		if (isIsoDate(tool.last_verified) && tool.last_verified > today) {
			add(file, 'last_verified', `last_verified ${tool.last_verified} is in the future`);
		}
		const { metrics } = tool;
		if (metrics !== undefined) {
			const notFuture = (path: string, value: string) => {
				if (isIsoDate(value) && value > metricsToday) {
					add(file, `metrics.${path}`, `${path} ${value} is in the future`);
				}
			};
			notFuture('checked', metrics.checked);
			if (metrics.github !== undefined) {
				notFuture('github.last_push', metrics.github.last_push);
				if (metrics.github.last_release !== undefined) {
					notFuture('github.last_release.date', metrics.github.last_release.date);
				}
				if (!/^https:\/\/github\.com\/[^/]+\/[^/]+/.test(tool.source_code ?? '')) {
					add(
						file,
						'metrics.github',
						'GitHub numbers need a source_code URL that is a github.com repository'
					);
				}
			}
		}
	}

	// Changelog: dates are not in the future, entries are listed newest first (several entries may
	// share a date), and the tool ids resolve.
	if (changelog) {
		const knownTools = new Set(tools.map(({ tool }) => tool.id));
		changelog.forEach((entry, index) => {
			if (isIsoDate(entry.date) && entry.date > today) {
				add(CHANGELOG, `${index}.date`, `date ${entry.date} is in the future`);
			}
			if (index > 0 && entry.date > changelog[index - 1].date) {
				add(
					CHANGELOG,
					`${index}.date`,
					`Entries must be listed newest first: ${entry.date} follows ${changelog[index - 1].date}`
				);
			}
			const seen = new Set<string>();
			entry.tools?.forEach((id, toolIndex) => {
				const path = `${index}.tools.${toolIndex}`;
				if (seen.has(id)) add(CHANGELOG, path, `Duplicate tool id "${id}" in this entry`);
				seen.add(id);
				// Only report when every tool file loaded; otherwise the tool's own issues explain it.
				if (!knownTools.has(id) && tools.length === toolFiles.length) {
					add(CHANGELOG, path, `Unknown tool id "${id}"`);
				}
			});
		});
	}

	// Finder rows only list existing tools that accept the row input.
	if (finder) {
		const byId = new Map(tools.map(({ tool }) => [tool.id, tool]));
		const seenInputs = new Set<string>();
		finder.rows.forEach((row, rowIndex) => {
			if (seenInputs.has(row.input)) {
				add(FINDER, `rows.${rowIndex}.input`, `Duplicate finder row for input "${row.input}"`);
			}
			seenInputs.add(row.input);
			const seenTools = new Set<string>();
			const inputKnown = taxonomy ? taxonomyIds.input.has(row.input) : true;
			if (!inputKnown) add(FINDER, `rows.${rowIndex}.input`, `Unknown input id "${row.input}"`);
			row.tools.forEach((id, toolIndex) => {
				const path = `rows.${rowIndex}.tools.${toolIndex}`;
				if (seenTools.has(id)) add(FINDER, path, `Duplicate tool id "${id}" in this row`);
				seenTools.add(id);
				const tool = byId.get(id);
				if (!tool) {
					// Only report when every tool file loaded; otherwise the tool's own issues explain it.
					if (tools.length === toolFiles.length) add(FINDER, path, `Unknown tool id "${id}"`);
				} else if (inputKnown && !tool.inputs?.includes(row.input)) {
					add(FINDER, path, `Tool "${id}" does not accept input "${row.input}"`);
				}
			});
		});
	}

	// FAIR levels: file layout, stages, files, changes and fictional identifiers.
	const levels =
		levelsFiles(files).length > 0
			? buildLevels({
					files,
					levels: levelsYaml,
					domains: domainInputs,
					// Only report unknown tool ids when every tool file loaded.
					toolIds: tools.length === toolFiles.length ? toolIds : undefined,
					add
				})
			: undefined;

	if (issues.length > 0) throw new ContentError(issues);

	return {
		site: site!,
		taxonomy: taxonomy!,
		sections: sections!,
		finder: finder!,
		caveats: caveats!,
		wizard: wizard!,
		changelog: changelog!,
		tools: tools.map(({ tool }) => tool).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
		levels
	};
}

let cached: Content | undefined;

/**
 * The real files under content/, bundled at build time and keyed like `content/site.yaml`: the YAML
 * files, plus the dataset files of the FAIR levels (read as text, never run).
 */
export function rawContentFiles(): Record<string, string> {
	const modules = import.meta.glob(
		['/content/**/*.yaml', '/content/levels/**/*.{csv,json,md,txt,xml}'],
		{ query: '?raw', eager: true }
	) as Record<string, { default: string }>;
	const files: Record<string, string> = {};
	for (const [path, module] of Object.entries(modules)) {
		files[path.replace(/^\//, '')] = module.default;
	}
	return files;
}

/** Loads the real content files bundled at build time. Throws ContentError when invalid. */
export function getContent(): Content {
	if (cached) return cached;
	cached = loadContent(rawContentFiles());
	return cached;
}
