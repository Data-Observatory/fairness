// Differences between two stages of an example dataset. Pure and client-safe (no imports), so the
// page can compute any pair of stages in the browser.

export type DiffFile = {
	/** Identity of the file across stages: a renamed file keeps its key. */
	key: string;
	path: string;
	kind: string;
	caption: string;
	content: string;
};

export type LineChange = { type: 'same' | 'add' | 'remove'; text: string };

export type FileStatus = 'added' | 'removed' | 'changed' | 'renamed' | 'unchanged';

export type FileDiff = {
	path: string;
	status: FileStatus;
	/** Path in the earlier stage, only for a renamed file. */
	previousPath?: string;
	kind: string;
	caption: string;
	/** Line changes for every status but `unchanged`. */
	lines?: LineChange[];
};

// Above this many cell comparisons the line diff is not worth computing: every old line is shown
// as removed and every new line as added.
const MAX_CELLS = 250_000;

function splitLines(text: string): string[] {
	if (text === '') return [];
	const lines = text.split('\n');
	if (lines[lines.length - 1] === '') lines.pop();
	return lines;
}

/** Line diff by longest common subsequence. */
export function diffLines(before: string, after: string): LineChange[] {
	const a = splitLines(before);
	const b = splitLines(after);

	let start = 0;
	while (start < a.length && start < b.length && a[start] === b[start]) start++;
	let endA = a.length;
	let endB = b.length;
	while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
		endA--;
		endB--;
	}

	const head: LineChange[] = a.slice(0, start).map((text) => ({ type: 'same', text }));
	const tail: LineChange[] = a.slice(endA).map((text) => ({ type: 'same', text }));
	const x = a.slice(start, endA);
	const y = b.slice(start, endB);

	const middle: LineChange[] = [];
	if (x.length * y.length > MAX_CELLS) {
		for (const text of x) middle.push({ type: 'remove', text });
		for (const text of y) middle.push({ type: 'add', text });
		return [...head, ...middle, ...tail];
	}

	// lcs[i][j]: length of the longest common subsequence of x[i..] and y[j..].
	const lcs: number[][] = Array.from({ length: x.length + 1 }, () =>
		new Array<number>(y.length + 1).fill(0)
	);
	for (let i = x.length - 1; i >= 0; i--) {
		for (let j = y.length - 1; j >= 0; j--) {
			lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
		}
	}
	let i = 0;
	let j = 0;
	while (i < x.length && j < y.length) {
		if (x[i] === y[j]) {
			middle.push({ type: 'same', text: x[i] });
			i++;
			j++;
		} else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
			middle.push({ type: 'remove', text: x[i++] });
		} else {
			middle.push({ type: 'add', text: y[j++] });
		}
	}
	while (i < x.length) middle.push({ type: 'remove', text: x[i++] });
	while (j < y.length) middle.push({ type: 'add', text: y[j++] });
	return [...head, ...middle, ...tail];
}

/**
 * The files of `to` in their order, each compared with the file of `from` that has the same key,
 * followed by the files of `from` that `to` does not have (removed).
 */
export function diffStages(from: readonly DiffFile[], to: readonly DiffFile[]): FileDiff[] {
	const earlier = new Map(from.map((file) => [file.key, file]));
	const result: FileDiff[] = [];
	for (const file of to) {
		const before = earlier.get(file.key);
		const base = { path: file.path, kind: file.kind, caption: file.caption };
		if (!before) {
			result.push({ ...base, status: 'added', lines: diffLines('', file.content) });
		} else if (before.path !== file.path) {
			result.push({
				...base,
				status: 'renamed',
				previousPath: before.path,
				lines: diffLines(before.content, file.content)
			});
		} else if (before.content !== file.content) {
			result.push({
				...base,
				status: 'changed',
				lines: diffLines(before.content, file.content)
			});
		} else {
			result.push({ ...base, status: 'unchanged' });
		}
	}
	const kept = new Set(to.map((file) => file.key));
	for (const file of from) {
		if (kept.has(file.key)) continue;
		result.push({
			path: file.path,
			kind: file.kind,
			caption: file.caption,
			status: 'removed',
			lines: diffLines(file.content, '')
		});
	}
	return result;
}

export function diffCounts(diffs: readonly FileDiff[]): Record<FileStatus, number> {
	const counts: Record<FileStatus, number> = {
		added: 0,
		removed: 0,
		changed: 0,
		renamed: 0,
		unchanged: 0
	};
	for (const diff of diffs) counts[diff.status]++;
	return counts;
}
