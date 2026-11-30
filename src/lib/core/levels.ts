import {
	LEVEL_FILE_EXTENSIONS,
	MAX_LEVEL_FILE_BYTES,
	type DomainYaml,
	type Effort,
	type LevelFileKind,
	type LevelsYaml,
	type Localized
} from './schema.ts';
import { checkDatasetText } from './levels-identifiers.ts';

// FAIR levels: illustrative maturity levels of small synthetic example datasets. The generic
// stages are in content/levels/levels.yaml. Each domain is a folder with domain.yaml and one
// folder per stage holding the real files of that stage (README, table, metadata, ...).

export const LEVELS_DIR = 'content/levels';
export const LEVELS_FILE = `${LEVELS_DIR}/levels.yaml`;

/** The workshop message is about the steps up to this percentage and the steps after it. */
export const MIDPOINT_PERCENT = 50;

/** `p00`, `p10`, ..., `p100`: the folder name of a stage and its id. */
export const stageIdFor = (percent: number): string => `p${String(percent).padStart(2, '0')}`;

export type LevelStage = {
	id: string;
	/** Position in the list, starting at 0 (the level number). */
	index: number;
	percent: number;
	name: Localized;
	summary: Localized;
};

export type LevelFile = {
	path: string;
	kind: LevelFileKind;
	caption: Localized;
	replaces?: string;
	/** Identity across stages: a renamed file keeps the key of the file it replaces. */
	key: string;
	content: string;
};

export type LevelChange = {
	text: Localized;
	effort: Effort;
	work: Localized;
	tools?: string[];
	files?: string[];
};

export type LevelDomain = {
	id: string;
	name: Localized;
	description: Localized;
	basedOn?: { text: Localized; url?: string };
	stages: { id: string; files: LevelFile[]; changes: LevelChange[] }[];
};

export type Levels = {
	effort: LevelsYaml['effort'];
	stages: LevelStage[];
	/** Sorted by id. */
	domains: LevelDomain[];
};

type AddIssue = (file: string, path: string, message: string) => void;

const isTemplate = (file: string) => file.startsWith(`${LEVELS_DIR}/_template/`);

/** Files under content/levels/ that the loader looks at (the template folder is left out). */
export function levelsFiles(files: Record<string, string>): string[] {
	return Object.keys(files)
		.filter((file) => file.startsWith(`${LEVELS_DIR}/`) && !isTemplate(file))
		.sort();
}

/** Names of the domain folders: `content/levels/<name>/...` (not `_template`). */
export function domainFolders(files: Record<string, string>): string[] {
	const names = new Set<string>();
	for (const file of levelsFiles(files)) {
		const parts = file.split('/');
		if (parts.length >= 4) names.add(parts[2]);
	}
	return [...names].sort();
}

const extensionOf = (path: string) => path.slice(path.lastIndexOf('.') + 1).toLowerCase();
const byteLength = (text: string) => new TextEncoder().encode(text).length;

/** Problems with the text of one dataset file, apart from the identifier rules. */
function checkFileText(path: string, text: string): string[] {
	const problems: string[] = [];
	if (text.trim() === '') return ['The file is empty'];
	const bytes = byteLength(text);
	if (bytes > MAX_LEVEL_FILE_BYTES) {
		problems.push(`The file is ${bytes} bytes; the maximum is ${MAX_LEVEL_FILE_BYTES}`);
	}
	if (extensionOf(path) === 'json') {
		try {
			JSON.parse(text);
		} catch (error) {
			problems.push(`Invalid JSON: ${error instanceof Error ? error.message : error}`);
		}
	}
	return problems;
}

export type DomainInput = { file: string; folder: string; data: DomainYaml | undefined };

/**
 * Cross-checks the levels files and assembles them. `toolIds` is undefined when the tool files did
 * not all load (their own issues explain it), so tool ids are not reported then.
 */
export function buildLevels(input: {
	files: Record<string, string>;
	levels: LevelsYaml | undefined;
	domains: DomainInput[];
	toolIds: Set<string> | undefined;
	add: AddIssue;
}): Levels | undefined {
	const { files, add } = input;

	// Stages: ids come from the percentages, which must increase.
	const stages: LevelStage[] = [];
	if (input.levels) {
		input.levels.stages.forEach((stage, index) => {
			if (index > 0 && stage.percent <= input.levels!.stages[index - 1].percent) {
				add(
					LEVELS_FILE,
					`stages.${index}.percent`,
					'Stages must be listed in increasing order of percent, without repeats'
				);
			}
			stages.push({ ...stage, id: stageIdFor(stage.percent), index });
		});
	}
	const stageIds = new Set(stages.map((stage) => stage.id));

	// Files that are not where the layout puts them.
	for (const file of levelsFiles(files)) {
		const parts = file.split('/');
		const name = parts[parts.length - 1];
		if (parts.length === 3) {
			if (name !== 'levels.yaml')
				add(file, '', 'Unexpected file in content/levels (allowed: levels.yaml)');
		} else if (parts.length === 4) {
			if (name !== 'domain.yaml') {
				add(
					file,
					'',
					'Unexpected file in a domain folder (allowed: domain.yaml and the stage folders)'
				);
			}
		} else if (parts.length > 5) {
			add(file, '', 'Stage folders hold files only, no folders');
		} else if (input.levels && !stageIds.has(parts[3])) {
			add(
				file,
				'',
				`Unknown stage folder "${parts[3]}" (levels.yaml defines ${[...stageIds].join(', ')})`
			);
		}
	}

	const domains: LevelDomain[] = [];
	for (const { file, folder, data } of input.domains) {
		if (!data) continue;
		if (data.id !== folder)
			add(file, 'id', `id "${data.id}" must equal the folder name "${folder}"`);
		if (input.levels) {
			for (const key of Object.keys(data.stages)) {
				if (!stageIds.has(key)) {
					add(
						file,
						`stages.${key}`,
						`Unknown stage "${key}" (levels.yaml defines ${[...stageIds].join(', ')})`
					);
				}
			}
			for (const stage of stages) {
				if (!(stage.id in data.stages))
					add(file, `stages.${stage.id}`, `Missing stage "${stage.id}"`);
			}
		}

		const built: LevelDomain['stages'] = [];
		let previous: { files: LevelFile[] } | undefined;
		for (const stage of stages) {
			const entry = data.stages[stage.id];
			if (!entry) continue;
			const at = (suffix: string) => `stages.${stage.id}.${suffix}`;
			const listed = new Set<string>();
			const stageFiles: LevelFile[] = [];

			entry.files.forEach((item, index) => {
				const pathKey = at(`files.${index}.path`);
				if (listed.has(item.path))
					add(file, pathKey, `Duplicate file "${item.path}" in this stage`);
				listed.add(item.path);
				if (!(LEVEL_FILE_EXTENSIONS as readonly string[]).includes(extensionOf(item.path))) {
					add(
						file,
						pathKey,
						`File type of "${item.path}" is not allowed (allowed: ${LEVEL_FILE_EXTENSIONS.join(', ')})`
					);
				}

				const diskPath = `${LEVELS_DIR}/${folder}/${stage.id}/${item.path}`;
				const text = files[diskPath];
				if (text === undefined) {
					add(file, pathKey, `File "${diskPath}" does not exist`);
				} else {
					for (const message of [...checkFileText(item.path, text), ...checkDatasetText(text)]) {
						add(diskPath, '', message);
					}
				}

				// Identity across stages: a rename keeps the key, a file with the same path keeps it,
				// anything else is new.
				let key = `${stage.id}/${item.path}`;
				if (item.replaces !== undefined) {
					const replaced = previous?.files.find((candidate) => candidate.path === item.replaces);
					if (stage.index === 0) {
						add(file, at(`files.${index}.replaces`), 'The first stage replaces no file');
					} else if (!replaced) {
						add(
							file,
							at(`files.${index}.replaces`),
							`No file "${item.replaces}" in the previous stage`
						);
					} else {
						key = replaced.key;
					}
				} else {
					const same = previous?.files.find((candidate) => candidate.path === item.path);
					if (same) key = same.key;
				}
				stageFiles.push({ ...item, key, content: text ?? '' });
			});

			// A file in the stage folder that domain.yaml does not list.
			const prefix = `${LEVELS_DIR}/${folder}/${stage.id}/`;
			for (const diskPath of levelsFiles(files)) {
				if (diskPath.startsWith(prefix) && !listed.has(diskPath.slice(prefix.length))) {
					add(diskPath, '', 'File is not listed in domain.yaml');
				}
			}

			const changes = entry.changes ?? [];
			if (stage.index === 0 && changes.length > 0) {
				add(file, at('changes'), 'The first stage has no changes: it is the starting point');
			}
			if (stage.index > 0 && changes.length === 0) {
				add(file, at('changes'), 'Every stage after the first needs at least one change');
			}
			const known = new Set([...stageFiles, ...(previous?.files ?? [])].map((item) => item.path));
			changes.forEach((change, index) => {
				change.tools?.forEach((id, toolIndex) => {
					if (input.toolIds && !input.toolIds.has(id)) {
						add(file, at(`changes.${index}.tools.${toolIndex}`), `Unknown tool id "${id}"`);
					}
				});
				change.files?.forEach((path, fileIndex) => {
					if (!known.has(path)) {
						add(
							file,
							at(`changes.${index}.files.${fileIndex}`),
							`File "${path}" is in neither this stage nor the previous one`
						);
					}
				});
			});

			const done = { id: stage.id, files: stageFiles, changes };
			built.push(done);
			previous = done;
		}
		domains.push({
			id: data.id,
			name: data.name,
			description: data.description,
			...(data.based_on ? { basedOn: data.based_on } : {}),
			stages: built
		});
	}

	if (!input.levels) return undefined;
	return {
		effort: input.levels.effort,
		stages,
		domains: domains.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
	};
}
