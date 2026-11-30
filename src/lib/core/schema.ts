import { z } from 'zod';
import { isIsoDate } from './iso-date.ts';

export { isIsoDate };

/** A non-empty string with at least one non-whitespace character (whitespace-only is rejected). */
const text = z.string().regex(/\S/, { message: 'must not be empty or whitespace only' });

/**
 * A localized string. v1 hardcodes the locales `en` and `es` here: both are always required by
 * the schemas. The locales declared in `site.yaml` are checked in `content.ts` (undeclared
 * locales rejected, declared ones required), so a third locale needs a change in this file too.
 */
export const localized = z.object({ en: text, es: text }).catchall(text);
export type Localized = z.infer<typeof localized>;

// `https://` followed by a host. `https:foo` and `https:/foo` parse as valid URLs, so they are
// rejected by the pattern, not by the URL parser.
const HTTPS_WITH_HOST = /^https:\/\/[^\s/?#]+/;

const httpsUrl = z.string().refine(
	(value) => {
		if (!HTTPS_WITH_HOST.test(value)) return false;
		try {
			const url = new URL(value);
			return url.protocol === 'https:' && url.hostname !== '';
		} catch {
			return false;
		}
	},
	{ message: 'URL must be absolute and use https:// followed by a host' }
);

const kebabId = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'id must be kebab-case (a-z, 0-9, hyphens)' });

const taxonomyId = z
	.string()
	.regex(/^[a-z0-9][a-z0-9_-]*$/, { message: 'id must use a-z, 0-9, underscores or hyphens' });

const isoDate = z.string().refine(isIsoDate, { message: 'must be an ISO date (YYYY-MM-DD)' });

export const FORBIDDEN_CHARACTER_NAMES = ['em_dash', 'en_dash'] as const;

/* site.yaml */

export const siteSchema = z.strictObject({
	name: localized,
	shortName: localized.optional(),
	tagline: localized,
	domain: text,
	repository: httpsUrl,
	contributeUrl: httpsUrl,
	contactEmail: text.optional(),
	locales: z.array(text).min(1),
	defaultLocale: text,
	features: z.strictObject({
		bestFor: z.boolean(),
		finderTable: z.boolean(),
		statusFilter: z.boolean(),
		wizard: z.boolean(),
		compare: z.boolean(),
		/** The FAIR levels page. Off only when false: the page also needs content/levels. */
		levels: z.boolean().optional()
	}),
	verification: z.strictObject({
		staleAfterDays: z.number().int().positive()
	}),
	style: z.strictObject({
		forbiddenTerms: z.record(z.string(), z.array(text)),
		voseoWords: z.array(text),
		informalWords: z.array(text),
		forbiddenCharacters: z.array(z.enum(FORBIDDEN_CHARACTER_NAMES))
	})
});
export type Site = z.infer<typeof siteSchema>;

/* taxonomy.yaml */

export const TAXONOMY_GROUPS = ['target', 'mode', 'input', 'framework', 'status'] as const;
export type TaxonomyGroup = (typeof TAXONOMY_GROUPS)[number];

const taxonomyValue = z.strictObject({
	id: taxonomyId,
	label: localized,
	description: localized.optional()
});
export type TaxonomyValue = z.infer<typeof taxonomyValue>;

export const taxonomySchema = z.strictObject({
	filters: z.array(text),
	target: z.array(taxonomyValue),
	mode: z.array(taxonomyValue),
	input: z.array(taxonomyValue),
	framework: z.array(taxonomyValue),
	status: z.array(taxonomyValue)
});
export type Taxonomy = z.infer<typeof taxonomySchema>;

/* sections.yaml */

export const sectionsSchema = z.array(
	z.strictObject({
		id: kebabId,
		title: localized,
		intro: localized.optional(),
		collapsed: z.boolean().optional()
	})
);
export type Sections = z.infer<typeof sectionsSchema>;
export type Section = Sections[number];

/* finder.yaml */

export const finderSchema = z.strictObject({
	rows: z.array(
		z.strictObject({
			input: text,
			note: localized.optional(),
			tools: z.array(text).min(1)
		})
	)
});
export type Finder = z.infer<typeof finderSchema>;

/* caveats.yaml */

export const caveatsSchema = z.array(z.strictObject({ id: text, text: localized }));
export type Caveats = z.infer<typeof caveatsSchema>;

/* changelog.yaml */

/**
 * A hand-maintained list of user-visible changes (content and features), newest first. The order
 * and the dates are cross-checked in `content.ts`.
 */
export const changelogSchema = z
	.array(
		z.strictObject({
			date: isoDate,
			text: localized,
			tools: z.array(text).min(1).optional()
		})
	)
	.min(1);
export type Changelog = z.infer<typeof changelogSchema>;
export type ChangelogEntry = Changelog[number];

/* wizard.yaml */

/** Question ids of the guided finder: a taxonomy group, or one of the two boolean tool facts. */
export const WIZARD_BOOLEAN_QUESTIONS = ['api', 'self_hostable'] as const;
export const WIZARD_QUESTION_IDS = [...TAXONOMY_GROUPS, ...WIZARD_BOOLEAN_QUESTIONS] as const;
export type WizardQuestionId = (typeof WIZARD_QUESTION_IDS)[number];

const wizardQuestionId = z.enum(WIZARD_QUESTION_IDS);

export const wizardSchema = z.strictObject({
	questions: z.array(
		z.strictObject({
			id: wizardQuestionId,
			question: localized,
			help: localized.optional(),
			option: localized.optional()
		})
	),
	levels: z.strictObject({
		simple: z.array(wizardQuestionId).min(1),
		advanced: z.array(wizardQuestionId).min(1)
	})
});
export type Wizard = z.infer<typeof wizardSchema>;

/* tools/<id>.yaml */

export const TOOL_KINDS = ['tool', 'framework', 'directory', 'guide'] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];

const TOOL_ONLY_FIELDS = ['targets', 'mode', 'inputs', 'output'] as const;

/** A bare DOI (no `https://doi.org/` prefix and no `doi:` scheme). */
export const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;

const count = z.number().int().nonnegative();

/**
 * Numbers recorded about an entry, shown as plain facts with their source and the date they were
 * checked. They are never ranked, scored or sorted. `github` is only allowed on entries whose
 * `source_code` is a github.com repository (cross-check in `content.ts`).
 */
export const METRICS_PARTS = ['citations', 'github', 'downloads'] as const;
export const metricsSchema = z
	.strictObject({
		checked: isoDate,
		citations: z
			.array(
				z.strictObject({
					label: text,
					doi: z.string().regex(DOI_PATTERN, { message: 'must be a bare DOI such as 10.1234/abc' }),
					count
				})
			)
			.min(1)
			.optional(),
		github: z
			.strictObject({
				stars: count,
				forks: count,
				contributors: count,
				last_push: isoDate,
				last_release: z.strictObject({ tag: text, date: isoDate }).optional()
			})
			.optional(),
		downloads: z
			.array(
				z
					.strictObject({
						source: z.enum(['zenodo', 'pypi']),
						/** Zenodo record id (digits), the record whose download count is shown. */
						record: z
							.string()
							.regex(/^\d+$/, { message: 'must be a Zenodo record id (digits only)' })
							.optional(),
						/** PyPI package name whose downloads are shown. */
						package: z
							.string()
							.regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, { message: 'must be a PyPI package name' })
							.optional(),
						count,
						period: z.enum(['total', 'last_30_days'])
					})
					.superRefine((item, ctx) => {
						if (item.record !== undefined && item.source !== 'zenodo') {
							ctx.addIssue({
								code: 'custom',
								path: ['record'],
								message: 'record is only allowed when source is "zenodo"'
							});
						}
						if (item.package !== undefined && item.source !== 'pypi') {
							ctx.addIssue({
								code: 'custom',
								path: ['package'],
								message: 'package is only allowed when source is "pypi"'
							});
						}
					})
			)
			.min(1)
			.optional()
	})
	.refine((metrics) => METRICS_PARTS.some((part) => metrics[part] !== undefined), {
		message: 'At least one of citations, github and downloads is required'
	});
export type Metrics = z.infer<typeof metricsSchema>;

export const toolSchema = z
	.strictObject({
		id: kebabId,
		kind: z.enum(TOOL_KINDS),
		section: text,
		name: text,
		url: httpsUrl,
		operator: z.strictObject({ name: text, url: httpsUrl.optional() }),
		summary: localized,
		best_for: localized.optional(),
		targets: z.array(text).optional(),
		mode: text.optional(),
		inputs: z.array(text).optional(),
		frameworks: z.array(text).optional(),
		output: localized.optional(),
		api: z.strictObject({ available: z.boolean(), url: httpsUrl.optional() }).optional(),
		source_code: httpsUrl.optional(),
		self_hostable: z.boolean().optional(),
		license: text.optional(),
		status: text,
		status_note: localized.optional(),
		last_verified: isoDate,
		references: z.array(z.strictObject({ title: text, url: httpsUrl })).optional(),
		metrics: metricsSchema.optional()
	})
	.superRefine((tool, ctx) => {
		if (tool.kind === 'tool') {
			for (const key of TOOL_ONLY_FIELDS) {
				if (tool[key] === undefined) {
					ctx.addIssue({
						code: 'custom',
						path: [key],
						message: `Required when kind is "tool"`
					});
				}
			}
		}

		// A guide is learning material: it has no target, mode, input or output, so it never matches
		// those filters or wizard questions.
		if (tool.kind === 'guide') {
			for (const key of TOOL_ONLY_FIELDS) {
				if (tool[key] !== undefined) {
					ctx.addIssue({
						code: 'custom',
						path: [key],
						message: `Not allowed when kind is "guide"`
					});
				}
			}
		}

		// Specs 7.2: a status other than available must carry its evidence.
		const needsNote = tool.status === 'limited' || tool.status === 'unverified';
		const discontinued = tool.status === 'discontinued';
		if ((needsNote || discontinued) && tool.status_note === undefined) {
			ctx.addIssue({
				code: 'custom',
				path: ['status_note'],
				message: `Required when status is "${tool.status}"`
			});
		}
		if (discontinued && (tool.references === undefined || tool.references.length === 0)) {
			ctx.addIssue({
				code: 'custom',
				path: ['references'],
				message: 'At least one reference is required when status is "discontinued"'
			});
		}
	});
export type Tool = z.infer<typeof toolSchema>;

/* levels/levels.yaml and levels/<domain>/domain.yaml */

export const EFFORTS = ['low', 'medium', 'high'] as const;
export type Effort = (typeof EFFORTS)[number];

export const LEVEL_FILE_KINDS = [
	'data',
	'readme',
	'metadata',
	'dictionary',
	'license',
	'identifier',
	'other'
] as const;
export type LevelFileKind = (typeof LEVEL_FILE_KINDS)[number];

/** File extensions allowed for the dataset files of a stage. */
export const LEVEL_FILE_EXTENSIONS = ['csv', 'json', 'md', 'txt', 'yaml', 'xml'] as const;

/** Largest dataset file, in bytes. Files are shown in the page, so they stay small. */
export const MAX_LEVEL_FILE_BYTES = 8192;

/** A file name inside a stage folder: no folders, no leading dot. */
const levelFilePath = z
	.string()
	.regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, { message: 'must be a file name without folders' });

/**
 * The generic stages shared by every domain. The percentages are illustrative references, never
 * scores: they are written by the page ("approx."), not in any text of the content.
 */
export const levelsSchema = z.strictObject({
	effort: z.strictObject({ low: localized, medium: localized, high: localized }),
	stages: z
		.array(
			z.strictObject({
				percent: z.number().int().min(0).max(100),
				name: localized,
				summary: localized
			})
		)
		.min(2)
});
export type LevelsYaml = z.infer<typeof levelsSchema>;

const levelFileSchema = z.strictObject({
	path: levelFilePath,
	kind: z.enum(LEVEL_FILE_KINDS),
	caption: localized,
	/** Path of the file this one replaces in the previous stage (a rename). */
	replaces: levelFilePath.optional()
});

const levelChangeSchema = z.strictObject({
	text: localized,
	effort: z.enum(EFFORTS),
	work: localized,
	tools: z.array(text).min(1).optional(),
	/** Files touched by the change, from this stage or the previous one. */
	files: z.array(levelFilePath).min(1).optional()
});

export const domainSchema = z.strictObject({
	id: kebabId,
	name: localized,
	description: localized,
	based_on: z.strictObject({ text: localized, url: httpsUrl.optional() }).optional(),
	stages: z.record(
		z.string(),
		z.strictObject({
			files: z.array(levelFileSchema).min(1),
			changes: z.array(levelChangeSchema).optional()
		})
	)
});
export type DomainYaml = z.infer<typeof domainSchema>;
