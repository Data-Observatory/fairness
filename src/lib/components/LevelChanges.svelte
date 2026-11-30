<script lang="ts">
	import { resolve } from '$app/paths';
	import { localized } from '$lib/i18n';
	import * as m from '$lib/paraglide/messages';
	import type { ChangeView } from '$lib/core/levels-view';

	// The changes of one step: what changed, the effort tag (a text label), the work and the
	// related resources of the finder.
	let { changes, testid }: { changes: ChangeView[]; testid: string } = $props();

	const TAGS: Record<string, string> = {
		low: 'bg-emerald-50 text-emerald-950 ring-emerald-700',
		medium: 'bg-amber-50 text-amber-950 ring-amber-700',
		high: 'bg-rose-50 text-rose-950 ring-rose-700'
	};
</script>

<ul class="mt-3 space-y-3">
	{#each changes as change (change.text)}
		<li data-testid={testid} class="rounded-xl bg-white p-4 text-sm ring-1 ring-zinc-200">
			<p class="flex flex-wrap items-start gap-x-3 gap-y-1">
				<span
					data-testid="effort-tag"
					data-effort={change.effort}
					class={[
						'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
						TAGS[change.effort]
					]}>{change.effortLabel}</span
				>
				<span class="min-w-0 flex-1 font-medium text-zinc-900">{change.text}</span>
			</p>
			<p class="mt-2 text-zinc-800">
				<span class="font-medium">{m.levels_change_work()}</span>
				{change.work}
			</p>
			{#if change.tools.length > 0}
				<p class="mt-2 text-zinc-800">
					<span class="font-medium">{m.levels_change_tools()}</span>
					{#each change.tools as tool, index (tool.id)}
						<a
							href={localized(resolve('/tools/[id]', { id: tool.id }))}
							data-tool-id={tool.id}
							class="text-blue-700 underline underline-offset-2 hover:text-blue-800">{tool.name}</a
						>{index < change.tools.length - 1 ? ', ' : ''}
					{/each}
				</p>
			{/if}
		</li>
	{/each}
</ul>
