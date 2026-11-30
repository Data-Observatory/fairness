<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { statusLabel } from '$lib/levels-labels';
	import type { FileDiff } from '$lib/core/levels-diff';

	// One block per file with a text status (Added, Removed, Changed, Renamed, Unchanged). Changed
	// lines carry a + or - marker and hidden text, so colour is never the only signal.
	let { diffs }: { diffs: FileDiff[] } = $props();

	const BADGES: Record<string, string> = {
		added: 'bg-emerald-50 text-emerald-950 ring-emerald-700',
		removed: 'bg-rose-50 text-rose-950 ring-rose-700',
		changed: 'bg-amber-50 text-amber-950 ring-amber-700',
		renamed: 'bg-sky-50 text-sky-950 ring-sky-700',
		unchanged: 'bg-zinc-100 text-zinc-900 ring-zinc-500'
	};
	const LINES: Record<string, string> = {
		add: 'bg-emerald-50 text-emerald-950',
		remove: 'bg-rose-50 text-rose-950',
		same: 'text-zinc-700'
	};
	const MARKERS: Record<string, string> = { add: '+', remove: '-', same: ' ' };
</script>

<ul class="mt-3 space-y-3">
	{#each diffs as diff, index (`${diff.path}-${index}`)}
		<li
			data-testid="file-diff"
			data-status={diff.status}
			class="rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200"
		>
			<p class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
				<span
					data-testid="diff-status"
					class={['rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1', BADGES[diff.status]]}
					>{statusLabel(diff.status)}</span
				>
				<span class="font-medium text-zinc-900">{diff.caption}</span>
				<span class="font-mono text-xs break-all text-zinc-700">{diff.path}</span>
				{#if diff.previousPath}
					<span class="text-xs text-zinc-700"
						>{m.levels_diff_renamed_from({ path: diff.previousPath })}</span
					>
				{/if}
			</p>
			{#if diff.lines && diff.status !== 'unchanged'}
				<!-- A scrollable region must be reachable by keyboard so its content can be scrolled without a pointer. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					role="region"
					tabindex="0"
					aria-label={m.levels_diff_lines_label({ path: diff.path })}
					class="mt-3 max-h-80 overflow-auto rounded-lg bg-white p-2 ring-1 ring-zinc-200"
				>
					<pre
						class="font-mono text-xs leading-relaxed">{#each diff.lines as line, lineIndex (lineIndex)}<span
								data-testid="diff-line"
								data-type={line.type}
								class={['block min-w-max px-1', LINES[line.type]]}
								><span aria-hidden="true">{MARKERS[line.type]} </span>{#if line.type === 'add'}<span
										class="sr-only">{m.levels_line_added()}</span
									>{:else if line.type === 'remove'}<span class="sr-only"
										>{m.levels_line_removed()}</span
									>{/if}{line.text}</span
							>{/each}</pre>
				</div>
			{/if}
		</li>
	{/each}
</ul>
