<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { percentLabel } from '$lib/levels-labels';

	// A position on the illustrative scale: the bar fills with the stage percentage, and the text
	// says the level number and "approx." so the colour and the width are never the only signal.
	let { index, last, percent }: { index: number; last: number; percent: number } = $props();

	const FILLS = [
		'bg-red-700',
		'bg-orange-700',
		'bg-amber-700',
		'bg-lime-800',
		'bg-green-800',
		'bg-emerald-900'
	];
	const fill = $derived(FILLS[Math.min(index, FILLS.length - 1)]);
	const text = $derived(
		m.levels_progress_text({ level: index, last, percentText: percentLabel(percent) })
	);
</script>

<div data-testid="levels-progress" data-percent={percent} class="mt-4">
	<div
		role="progressbar"
		aria-label={m.levels_progress_label()}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={percent}
		aria-valuetext={text}
		class="h-3 w-full overflow-hidden rounded-full bg-zinc-200"
	>
		<div class={['h-full rounded-full', fill]} style:width={`${percent}%`}></div>
	</div>
	<p class="mt-2 text-sm text-zinc-800">{text}</p>
</div>
