import { describe, expect, it } from 'vitest';
import { diffCounts, diffLines, diffStages, type DiffFile } from './levels-diff';

const file = (
	key: string,
	path: string,
	content: string,
	extra: Partial<DiffFile> = {}
): DiffFile => ({
	key,
	path,
	kind: 'data',
	caption: path,
	content,
	...extra
});

describe('diffLines', () => {
	it('marks identical text as unchanged lines', () => {
		expect(diffLines('a\nb', 'a\nb')).toEqual([
			{ type: 'same', text: 'a' },
			{ type: 'same', text: 'b' }
		]);
	});

	it('marks an inserted line as added', () => {
		expect(diffLines('a\nc', 'a\nb\nc')).toEqual([
			{ type: 'same', text: 'a' },
			{ type: 'add', text: 'b' },
			{ type: 'same', text: 'c' }
		]);
	});

	it('marks a deleted line as removed', () => {
		expect(diffLines('a\nb\nc', 'a\nc')).toEqual([
			{ type: 'same', text: 'a' },
			{ type: 'remove', text: 'b' },
			{ type: 'same', text: 'c' }
		]);
	});

	it('shows a changed line as a removal followed by an addition', () => {
		expect(diffLines('a\nb', 'a\nB')).toEqual([
			{ type: 'same', text: 'a' },
			{ type: 'remove', text: 'b' },
			{ type: 'add', text: 'B' }
		]);
	});

	it('treats a trailing newline as part of the last line, not as an extra line', () => {
		expect(diffLines('a\n', 'a\n')).toEqual([{ type: 'same', text: 'a' }]);
	});

	it('gives only additions for an empty before and only removals for an empty after', () => {
		expect(diffLines('', 'a\nb')).toEqual([
			{ type: 'add', text: 'a' },
			{ type: 'add', text: 'b' }
		]);
		expect(diffLines('a', '')).toEqual([{ type: 'remove', text: 'a' }]);
	});

	it('does not run out of time on larger inputs', () => {
		const before = Array.from({ length: 800 }, (_, i) => `line ${i}`).join('\n');
		const after = Array.from({ length: 800 }, (_, i) => `row ${i}`).join('\n');
		const lines = diffLines(before, after);
		expect(lines.filter((l) => l.type === 'remove')).toHaveLength(800);
		expect(lines.filter((l) => l.type === 'add')).toHaveLength(800);
	});
});

describe('diffStages', () => {
	it('reports an unchanged file without lines', () => {
		const [result] = diffStages([file('k1', 'a.csv', 'x')], [file('k1', 'a.csv', 'x')]);
		expect(result).toMatchObject({ path: 'a.csv', status: 'unchanged' });
		expect(result.lines).toBeUndefined();
	});

	it('reports a changed file with its line diff', () => {
		const [result] = diffStages([file('k1', 'a.csv', 'x\ny')], [file('k1', 'a.csv', 'x\nz')]);
		expect(result.status).toBe('changed');
		expect(result.lines).toEqual([
			{ type: 'same', text: 'x' },
			{ type: 'remove', text: 'y' },
			{ type: 'add', text: 'z' }
		]);
	});

	it('reports a file only in the later stage as added, with every line added', () => {
		const [result] = diffStages([], [file('k1', 'README.md', 'one\ntwo')]);
		expect(result.status).toBe('added');
		expect(result.lines).toEqual([
			{ type: 'add', text: 'one' },
			{ type: 'add', text: 'two' }
		]);
	});

	it('reports a file only in the earlier stage as removed, after the files of the later stage', () => {
		const result = diffStages([file('k1', 'old.csv', 'x')], [file('k2', 'new.md', 'y')]);
		expect(result.map((item) => [item.path, item.status])).toEqual([
			['new.md', 'added'],
			['old.csv', 'removed']
		]);
	});

	it('matches files by key, so a renamed file is renamed, not removed and added', () => {
		const [result] = diffStages(
			[file('k1', 'data.csv', 'a,b\n1,2')],
			[file('k1', 'river.csv', 'a,b\n1,2')]
		);
		expect(result).toMatchObject({
			path: 'river.csv',
			status: 'renamed',
			previousPath: 'data.csv'
		});
	});

	it('shows the line diff of a renamed file whose content also changed', () => {
		const [result] = diffStages([file('k1', 'data.csv', 'a')], [file('k1', 'river.csv', 'b')]);
		expect(result.status).toBe('renamed');
		expect(result.lines).toEqual([
			{ type: 'remove', text: 'a' },
			{ type: 'add', text: 'b' }
		]);
	});

	it('keeps the order of the later stage', () => {
		const result = diffStages(
			[file('k1', 'a', '1')],
			[file('k2', 'b', '2'), file('k1', 'a', '1'), file('k3', 'c', '3')]
		);
		expect(result.map((item) => item.path)).toEqual(['b', 'a', 'c']);
	});

	it('takes caption and kind from the later stage, or from the earlier one for a removed file', () => {
		const result = diffStages(
			[file('k1', 'old', 'x', { caption: 'Old caption', kind: 'readme' })],
			[file('k2', 'new', 'y', { caption: 'New caption', kind: 'metadata' })]
		);
		expect(result[0]).toMatchObject({ caption: 'New caption', kind: 'metadata' });
		expect(result[1]).toMatchObject({ caption: 'Old caption', kind: 'readme' });
	});
});

describe('diffCounts', () => {
	it('counts files per status, with zero for statuses that do not occur', () => {
		const result = diffStages(
			[file('k1', 'a', '1'), file('k2', 'b', '2'), file('k3', 'gone', '3')],
			[file('k1', 'a', '1'), file('k2', 'b', '22'), file('k4', 'new', '4')]
		);
		expect(diffCounts(result)).toEqual({
			added: 1,
			removed: 1,
			changed: 1,
			renamed: 0,
			unchanged: 1
		});
	});
});
