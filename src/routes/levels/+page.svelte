<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import ExternalLink from '$lib/components/ExternalLink.svelte';
	import LevelChanges from '$lib/components/LevelChanges.svelte';
	import LevelDiff from '$lib/components/LevelDiff.svelte';
	import LevelFile from '$lib/components/LevelFile.svelte';
	import LevelProgress from '$lib/components/LevelProgress.svelte';
	import { urlWithQuery } from '$lib/core/home-state';
	import { toolsInChanges } from '$lib/core/levels-links';
	import {
		changesBetween,
		compareDiff,
		effortCounts,
		effortSplit,
		levelsQuery,
		orderedStages,
		parseLevelsQuery,
		type LevelsSelection
	} from '$lib/core/levels-state';
	import { localized } from '$lib/i18n';
	import { percentLabel } from '$lib/levels-labels';
	import * as m from '$lib/paraglide/messages';
	import { currentQuery } from '$lib/query-state.svelte';

	let { data } = $props();
	const levels = $derived(data.levels);

	// The prerendered page carries the generic list of levels only: the selection is read from the
	// query string after mount, and without JavaScript the explanation below is shown.
	let enhanced = $state(false);
	let selection = $state<LevelsSelection>({ domain: '', stage: '', a: '', b: '' });

	const domain = $derived(levels?.domains.find((item) => item.id === selection.domain));
	const stage = $derived(levels?.stages.find((item) => item.id === selection.stage));
	const stageEntry = $derived(domain?.stages.find((item) => item.id === selection.stage));
	const split = $derived(levels && domain ? effortSplit(domain, levels) : undefined);
	const range = $derived(levels ? orderedStages(levels, selection.a, selection.b) : undefined);
	const same = $derived(selection.a === selection.b);
	const steps = $derived(
		levels && domain && !same ? changesBetween(domain, levels, selection.a, selection.b) : []
	);
	const diffs = $derived(
		levels && domain && !same ? compareDiff(domain, levels, selection.a, selection.b) : []
	);
	const totals = $derived(effortCounts(steps.flatMap((step) => step.changes)));
	// The resources named in the steps on the page: the changes into the stage that is shown and the
	// changes of the steps being compared.
	const nextTools = $derived(
		toolsInChanges([...(stageEntry?.changes ?? []), ...steps.flatMap((step) => step.changes)])
	);
	const stageById = (id: string) => levels?.stages.find((item) => item.id === id);

	onMount(() => {
		if (levels) selection = parseLevelsQuery(window.location.search, levels);
		enhanced = true;
	});

	// Keeps the address in step with the choices (only the values that differ from the default).
	// Called from the change handlers: the router is ready by then, which it is not during mount.
	function choose(patch: Partial<LevelsSelection>) {
		if (!levels) return;
		selection = { ...selection, ...patch };
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- same page, only the query changes
		replaceState(urlWithQuery(page.url, levelsQuery(selection, levels)), page.state);
		currentQuery.search = window.location.search;
	}

	const stageLabel = (index: number, name: string) => m.levels_stage_label({ level: index, name });
</script>

<svelte:head>
	<title>{levels ? m.levels_title() : m.not_found_title()} - {data.site.name}</title>
</svelte:head>

<div class="mx-auto max-w-5xl px-6 pt-4 pb-8">
	{#if !levels}
		<h1 class="font-heading text-3xl font-semibold tracking-tight text-zinc-900">
			{m.not_found_title()}
		</h1>
		<p class="mt-3 max-w-2xl text-sm text-zinc-700">{m.not_found_body()}</p>
		<p class="mt-4 text-sm">
			<a href={localized(resolve('/'))} class="text-blue-700 underline underline-offset-2">
				{m.not_found_back()}
			</a>
		</p>
	{:else}
		<h1 class="font-heading text-3xl font-semibold tracking-tight text-zinc-900">
			{m.levels_title()}
		</h1>
		<p class="mt-3 max-w-3xl text-sm text-zinc-700">{m.levels_intro()}</p>
		<p
			data-testid="levels-banner"
			class="mt-5 max-w-3xl rounded-2xl bg-amber-50 p-4 text-sm font-medium text-amber-950 ring-1 ring-amber-700"
		>
			{m.levels_banner()}
		</p>
		<p class="mt-3 max-w-3xl text-sm text-zinc-700">{m.levels_synthetic_note()}</p>

		{#if !enhanced}
			<div
				data-testid="levels-noscript"
				class="mt-8 rounded-2xl bg-zinc-50 p-5 text-sm text-zinc-800 ring-1 ring-zinc-200"
			>
				<p class="font-semibold text-zinc-900">{m.levels_noscript_title()}</p>
				<p class="mt-2">{m.levels_noscript_body()}</p>
				<ul class="mt-3 space-y-2">
					{#each levels.stages as item (item.id)}
						<li>
							<span class="font-medium text-zinc-900">{stageLabel(item.index, item.name)}</span>
							({percentLabel(item.percent)}): {item.summary}
						</li>
					{/each}
				</ul>
				<p class="mt-3">
					<ExternalLink
						href={data.contentUrl}
						class="text-blue-700 underline decoration-blue-700/40 underline-offset-2 hover:text-blue-900"
					>
						{m.levels_noscript_link()}
					</ExternalLink>
				</p>
			</div>
		{:else if domain && stage && stageEntry && range && split}
			<div data-testid="levels-controls" class="mt-8">
				<fieldset class="max-w-3xl">
					<legend class="font-heading text-sm font-semibold text-zinc-900">
						{m.levels_domain_legend()}
					</legend>
					<div class="mt-2 flex flex-wrap gap-x-6 gap-y-2">
						{#each levels.domains as item (item.id)}
							<label class="flex items-center gap-2 text-sm text-zinc-900">
								<input
									type="radio"
									name="domain"
									value={item.id}
									checked={selection.domain === item.id}
									onchange={() => choose({ domain: item.id })}
									class="size-4 accent-blue-700"
								/>
								{item.name}
							</label>
						{/each}
					</div>
				</fieldset>
				<p
					data-testid="levels-domain-name"
					class="mt-4 font-heading text-lg font-semibold text-zinc-900"
				>
					{domain.name}
				</p>
				<p class="mt-1 max-w-3xl text-sm text-zinc-700">{domain.description}</p>
				{#if domain.basedOn}
					<p class="mt-1 max-w-3xl text-sm text-zinc-700">
						<span class="font-medium">{m.levels_based_on_label()}:</span>
						{domain.basedOn.text}
					</p>
				{/if}

				<section
					data-testid="levels-summary"
					aria-labelledby="levels-summary-title"
					class="mt-10 max-w-3xl rounded-2xl bg-zinc-50 p-5 ring-1 ring-zinc-200"
				>
					<h2 id="levels-summary-title" class="font-heading text-xl font-semibold text-zinc-900">
						{m.levels_summary_title()}
					</h2>
					<p class="mt-2 text-sm text-zinc-800">
						{m.levels_summary_message({ percent: levels.midpoint })}
					</p>
					<p class="mt-3 text-sm text-zinc-700">
						{m.levels_summary_domain({ domain: domain.name })}
					</p>
					<div class="mt-2 grid gap-4 text-sm sm:grid-cols-2">
						<div data-testid="effort-up-to">
							<p class="font-medium text-zinc-900">
								{m.levels_summary_up_to({ percent: levels.midpoint })}
							</p>
							<ul class="mt-1 text-zinc-800">
								{#each ['low', 'medium', 'high'] as const as effort (effort)}
									<li>
										{m.levels_summary_count({
											label: levels.effortLabels[effort],
											count: split.upTo[effort]
										})}
									</li>
								{/each}
							</ul>
						</div>
						<div data-testid="effort-after">
							<p class="font-medium text-zinc-900">
								{m.levels_summary_after({ percent: levels.midpoint })}
							</p>
							<ul class="mt-1 text-zinc-800">
								{#each ['low', 'medium', 'high'] as const as effort (effort)}
									<li>
										{m.levels_summary_count({
											label: levels.effortLabels[effort],
											count: split.after[effort]
										})}
									</li>
								{/each}
							</ul>
						</div>
					</div>
				</section>

				<section class="mt-10" aria-labelledby="levels-stage-title">
					<h2 id="levels-stage-title" class="sr-only">{m.levels_stage_legend()}</h2>
					<fieldset>
						<legend class="font-heading text-sm font-semibold text-zinc-900">
							{m.levels_stage_legend()}
						</legend>
						<ul class="mt-2 space-y-1">
							{#each levels.stages as item (item.id)}
								<li>
									<label
										class="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1 text-sm text-zinc-900"
									>
										<input
											type="radio"
											name="stage"
											value={item.id}
											checked={selection.stage === item.id}
											onchange={() => choose({ stage: item.id })}
											class="size-4 accent-blue-700"
										/>
										<span class="font-medium">{stageLabel(item.index, item.name)}</span>
										<span data-testid="level-percent" class="text-zinc-700"
											>{percentLabel(item.percent)}</span
										>
									</label>
								</li>
							{/each}
						</ul>
					</fieldset>

					<h3
						data-testid="levels-stage-name"
						class="mt-6 font-heading text-lg font-semibold text-zinc-900"
					>
						{stageLabel(stage.index, stage.name)}
					</h3>
					<LevelProgress
						index={stage.index}
						last={levels.stages.length - 1}
						percent={stage.percent}
					/>
					<p class="mt-3 max-w-3xl text-sm text-zinc-800">{stage.summary}</p>

					<h4 class="mt-6 font-heading text-base font-semibold text-zinc-900">
						{m.levels_files_title()}
					</h4>
					<div class="mt-3 space-y-2">
						{#each stageEntry.files as file (`${stage.id}/${file.path}`)}
							<LevelFile {file} />
						{/each}
					</div>

					<h4 class="mt-6 font-heading text-base font-semibold text-zinc-900">
						{m.levels_changes_title()}
					</h4>
					{#if stageEntry.changes.length === 0}
						<p class="mt-2 text-sm text-zinc-700">{m.levels_changes_none()}</p>
					{:else}
						<LevelChanges changes={stageEntry.changes} testid="level-change" />
					{/if}
				</section>

				<section class="mt-12" aria-labelledby="levels-compare-title">
					<h2 id="levels-compare-title" class="font-heading text-xl font-semibold text-zinc-900">
						{m.levels_compare_title()}
					</h2>
					<p class="mt-2 max-w-3xl text-sm text-zinc-700">{m.levels_compare_intro()}</p>
					<div class="mt-4 flex flex-wrap gap-x-6 gap-y-3">
						{#each [{ name: 'a', label: m.levels_compare_a() }, { name: 'b', label: m.levels_compare_b() }] as field (field.name)}
							<label
								class="flex w-full max-w-full flex-col gap-1 text-sm font-medium text-zinc-900 sm:w-auto"
							>
								{field.label}
								<select
									name={field.name}
									value={selection[field.name as 'a' | 'b']}
									onchange={(event) => choose({ [field.name]: event.currentTarget.value })}
									class="w-full max-w-full rounded-lg bg-white px-3 py-2 text-sm font-normal text-zinc-900 ring-1 ring-zinc-400"
								>
									{#each levels.stages as item (item.id)}
										<option value={item.id}>
											{stageLabel(item.index, item.name)} ({percentLabel(item.percent)})
										</option>
									{/each}
								</select>
							</label>
						{/each}
					</div>

					{#if same}
						<p data-testid="levels-compare-same" role="status" class="mt-6 text-sm text-zinc-800">
							{m.levels_compare_same()}
						</p>
					{:else}
						<h3
							data-testid="levels-compare-range"
							class="mt-8 font-heading text-lg font-semibold text-zinc-900"
						>
							{m.levels_compare_range({
								from: percentLabel(range.from.percent),
								to: percentLabel(range.to.percent)
							})}
						</h3>
						<h4 class="mt-4 font-heading text-base font-semibold text-zinc-900">
							{m.levels_compare_files_title()}
						</h4>
						<LevelDiff {diffs} />

						<h4 class="mt-8 font-heading text-base font-semibold text-zinc-900">
							{m.levels_compare_changes_title()}
						</h4>
						<p class="mt-2 text-sm text-zinc-800">
							{#each ['low', 'medium', 'high'] as const as effort, index (effort)}
								{m.levels_summary_count({
									label: levels.effortLabels[effort],
									count: totals[effort]
								})}{index < 2 ? '; ' : ''}
							{/each}
						</p>
						{#each steps as step (step.stageId)}
							{@const stepStage = stageById(step.stageId)}
							{#if stepStage}
								<h5 class="mt-5 text-sm font-semibold text-zinc-900">
									{stageLabel(stepStage.index, stepStage.name)} ({percentLabel(stepStage.percent)})
								</h5>
								<LevelChanges changes={step.changes} testid="compare-change" />
							{/if}
						{/each}
					{/if}
				</section>
			</div>
		{/if}

		<section
			data-testid="levels-next"
			aria-labelledby="levels-next-title"
			class="mt-12 max-w-3xl print:hidden"
		>
			<h2 id="levels-next-title" class="font-heading text-xl font-semibold text-zinc-900">
				{m.levels_next_title()}
			</h2>
			{#if data.wizard}
				<p class="mt-2 text-sm">
					<a
						href={localized(resolve('/wizard'))}
						data-testid="levels-next-finder"
						class="text-blue-700 underline decoration-blue-700/40 underline-offset-2 hover:text-blue-900"
					>
						{m.levels_next_finder()}
					</a>
				</p>
			{/if}
			{#if nextTools.length > 0}
				<p class="mt-4 text-sm font-medium text-zinc-900">{m.levels_next_tools()}</p>
				<ul data-testid="levels-next-tools" class="mt-2 space-y-1 text-sm">
					{#each nextTools as tool (tool.id)}
						<li>
							<a
								href={localized(resolve('/tools/[id]', { id: tool.id }))}
								class="text-blue-700 underline decoration-blue-700/40 underline-offset-2 hover:text-blue-900"
							>
								{tool.name}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</div>
