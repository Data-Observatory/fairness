import { getContent } from '$lib/core/content';
import { buildLevelsPage } from '$lib/core/levels-view';
import { getLocale } from '$lib/paraglide/runtime';

// The example datasets are read at build time and prerendered with the page. With
// `features.levels: false`, or without content/levels, the page carries no data and says so.
export const load = () => {
	const content = getContent();
	return {
		levels: buildLevelsPage(content, getLocale()),
		// The link to the guided finder follows the feature flag (the route itself stays prerendered).
		wizard: content.site.features.wizard,
		contentUrl: `${content.site.repository}/tree/main/content/levels`
	};
};
