import * as m from '$lib/paraglide/messages';
import type { FileStatus } from '$lib/core/levels-diff';
import type { LevelFileKind } from '$lib/core/schema';

// Message lookups for the FAIR levels page. Each message is called by name so unused messages stay
// detectable.

export function kindLabel(kind: LevelFileKind): string {
	switch (kind) {
		case 'data':
			return m.levels_file_kind_data();
		case 'readme':
			return m.levels_file_kind_readme();
		case 'metadata':
			return m.levels_file_kind_metadata();
		case 'dictionary':
			return m.levels_file_kind_dictionary();
		case 'license':
			return m.levels_file_kind_license();
		case 'identifier':
			return m.levels_file_kind_identifier();
		default:
			return m.levels_file_kind_other();
	}
}

export function statusLabel(status: FileStatus): string {
	switch (status) {
		case 'added':
			return m.levels_diff_added();
		case 'removed':
			return m.levels_diff_removed();
		case 'changed':
			return m.levels_diff_changed();
		case 'renamed':
			return m.levels_diff_renamed();
		default:
			return m.levels_diff_unchanged();
	}
}

/** "approx. 50%": a percentage is never shown without its approximate wording. */
export const percentLabel = (percent: number): string => m.levels_percent({ percent });
