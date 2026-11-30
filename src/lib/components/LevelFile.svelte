<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { kindLabel } from '$lib/levels-labels';
	import type { FileView } from '$lib/core/levels-view';

	let { file }: { file: FileView } = $props();
</script>

<details data-testid="level-file" class="rounded-xl bg-zinc-50 ring-1 ring-zinc-200">
	<summary class="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm">
		<span class="font-medium text-zinc-900">{file.caption}</span>
		<span class="font-mono text-xs break-all text-zinc-700">{file.path}</span>
		<span data-testid="file-kind" class="text-xs text-zinc-700">{kindLabel(file.kind)}</span>
		{#if file.hasIdentifier}
			<span
				data-testid="fake-identifier-badge"
				class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950 ring-1 ring-amber-700"
			>
				{m.levels_fake_badge()}
			</span>
		{/if}
	</summary>
	<div class="px-4 pb-4">
		{#if file.hasIdentifier}
			<p class="mb-2 text-xs text-zinc-800">{m.levels_fake_badge_note()}</p>
		{/if}
		<!-- A scrollable region must be reachable by keyboard so its content can be scrolled without a pointer. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			role="region"
			tabindex="0"
			aria-label={file.path}
			class="max-h-96 overflow-auto rounded-lg bg-white p-3 ring-1 ring-zinc-200"
		>
			<pre
				class="font-mono text-xs leading-relaxed whitespace-pre text-zinc-900">{file.content}</pre>
		</div>
	</div>
</details>
