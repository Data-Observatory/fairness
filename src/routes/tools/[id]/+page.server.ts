import { getContent } from '$lib/core/content';
import { toolLevelSteps } from '$lib/core/levels-links';
import { buildLevelsPage } from '$lib/core/levels-view';
import { buildToolView } from '$lib/core/view';
import { getLocale } from '$lib/paraglide/runtime';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => getContent().tools.map((tool) => ({ id: tool.id }));

export const load: PageServerLoad = ({ params }) => {
	const content = getContent();
	const levels = buildLevelsPage(content, getLocale());
	return {
		tool: buildToolView(content, params.id, getLocale(), new Date(__BUILD_DATE__)),
		// The steps of the FAIR levels examples that mention this tool (none when the page is off).
		levelSteps: levels ? toolLevelSteps(levels, params.id) : []
	};
};
