<script lang="ts">
	import { resolve } from '$app/paths';
	import { localized } from '$lib/i18n';
	import * as m from '$lib/paraglide/messages';

	// Two task cards under the title: finding tools (the guided finder) and seeing the FAIR levels.
	// Each card is one heading whose link is stretched over the card, so the whole card is the
	// target and a screen reader announces one link. The jump link goes to the list on the page.
	let {
		wizard,
		levels,
		count
	}: {
		/** The guided finder is on (features.wizard). */
		wizard: boolean;
		/** The levels page is on (features.levels, with content). */
		levels: boolean;
		/** Number of resources in the list. */
		count: number;
	} = $props();

	const card =
		'relative rounded-2xl bg-zinc-50 p-5 ring-1 ring-zinc-200 hover:bg-zinc-100 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue-600';
	const link =
		'underline decoration-zinc-400 underline-offset-4 after:absolute after:inset-0 hover:decoration-zinc-900 focus-visible:outline-none';
</script>

<div data-testid="home-start" class="mx-auto max-w-4xl pb-6 print:hidden">
	<ul class="grid grid-cols-1 gap-4 md:grid-cols-2">
		{#if wizard}
			<li data-testid="home-card-assess" class={card}>
				<h2 class="font-heading text-lg font-semibold text-zinc-900">
					<a href={localized(resolve('/wizard'))} data-testid="start-assess-link" class={link}>
						{m.home_start_assess_title()}<span aria-hidden="true"> &rarr;</span>
					</a>
				</h2>
				<p class="mt-1 text-sm text-zinc-700">{m.home_start_assess_text()}</p>
			</li>
		{/if}
		{#if levels}
			<li data-testid="home-card-levels" class={card}>
				<h2 class="font-heading text-lg font-semibold text-zinc-900">
					<a href={localized(resolve('/levels'))} data-testid="levels-link" class={link}>
						{m.home_start_levels_title()}<span aria-hidden="true"> &rarr;</span>
					</a>
				</h2>
				<p class="mt-1 text-sm text-zinc-700">{m.home_start_levels_text()}</p>
			</li>
		{/if}
	</ul>
	<p class="mt-4 text-sm">
		<a
			href="#resources"
			data-testid="browse-link"
			class="text-blue-700 underline decoration-blue-700/40 underline-offset-2 hover:text-blue-900"
		>
			{m.home_start_browse({ count })}
		</a>
	</p>
</div>
