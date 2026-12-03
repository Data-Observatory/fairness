import { getContent } from '$lib/core/content';
import { buildWizardView } from '$lib/core/view';
import { getLocale } from '$lib/paraglide/runtime';

// The build date, not `new Date()`: the prerendered HTML and client hydration must agree.
export const load = () => {
	const content = getContent();
	return {
		view: buildWizardView(content, getLocale(), new Date(__BUILD_DATE__)),
		// The link to the FAIR levels follows the feature flag (the route itself stays prerendered).
		levels: content.site.features.levels !== false && content.levels !== undefined
	};
};
