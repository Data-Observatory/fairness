import { expect, type Page } from '@playwright/test';
import { test } from './base';
import {
	LOCALES,
	loadLevelDomains,
	loadLevelStages,
	loadSite,
	loadTools,
	type Locale
} from './content';
import { cards, expectNoA11yViolations, expectNoSkippedHeadingLevels } from './helpers';

// Home "start here" cards and the links between the home, the tool pages, the levels page and the
// guided finder. The cards name goals (find tools, see the levels), never audiences.

const site = loadSite();
const tools = loadTools();
const domains = loadLevelDomains();
const stages = loadLevelStages();
const wizardOn = site.features.wizard;
const levelsOn = site.features.levels !== false;

const TEXT = {
	en: {
		assess: 'Find tools to assess my data or software',
		assessText: 'Answer a few questions to narrow the list.',
		levels: 'See what FAIR looks like, step by step',
		levelsText: 'One example dataset at six levels, with the changes and effort at each step.',
		browse: (n: number) => `Browse all ${n} resources`
	},
	es: {
		assess: 'Encontrar herramientas para evaluar mis datos o mi software',
		assessText: 'Responda unas preguntas para acotar la lista.',
		levels: 'Ver cómo es FAIR, paso a paso',
		levelsText:
			'Un conjunto de datos de ejemplo en seis niveles, con los cambios y el esfuerzo de cada paso.',
		browse: (n: number) => `Ver los ${n} recursos`
	}
} as const;

const unique = <T>(items: T[]): T[] => [...new Set(items)];
const toolIdsOf = (domain: (typeof domains)[number], stageIds: string[]): string[] =>
	unique(
		stageIds.flatMap((id) => (domain.stages[id]?.changes ?? []).flatMap((c) => c.tools ?? []))
	);
const stageId = (percent: number) => `p${String(percent).padStart(2, '0')}`;

const noHorizontalScroll = (page: Page) =>
	page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		innerWidth: window.innerWidth
	}));

test.describe('home: start cards', () => {
	test.skip(!wizardOn || !levelsOn, 'needs features.wizard and features.levels');

	for (const locale of LOCALES) {
		const t = TEXT[locale];

		test.describe(`/${locale}`, () => {
			test.beforeEach(async ({ page }) => {
				await page.goto(`/${locale}`);
			});

			test('shows the two cards with their text and links', async ({ page }) => {
				const assess = page.locator('[data-testid=home-card-assess]');
				const levels = page.locator('[data-testid=home-card-levels]');
				await expect(assess.getByRole('heading', { level: 2, name: t.assess })).toBeVisible();
				await expect(assess).toContainText(t.assessText);
				await expect(levels.getByRole('heading', { level: 2, name: t.levels })).toBeVisible();
				await expect(levels).toContainText(t.levelsText);
				await expect(assess.locator('[data-testid=start-assess-link]')).toHaveAttribute(
					'href',
					`/${locale}/wizard`
				);
				await expect(levels.locator('[data-testid=levels-link]')).toHaveAttribute(
					'href',
					`/${locale}/levels`
				);
				// One link per card: the card is not wrapped in an anchor.
				await expect(assess.locator('a')).toHaveCount(1);
				await expect(levels.locator('a')).toHaveCount(1);
			});

			test('the cards come before the caveat box and the filters in the page', async ({ page }) => {
				const order = await page.evaluate(() => {
					const start = document.querySelector('[data-testid=home-start]');
					const caveats = document.querySelector('[data-testid=caveats]');
					const filters = document.querySelector('[data-testid=filter-bar]');
					const h1 = document.querySelector('h1');
					const before = (a: Element | null, b: Element | null) =>
						a !== null &&
						b !== null &&
						Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
					return {
						afterH1: before(h1, start),
						beforeCaveats: before(start, caveats),
						beforeFilters: before(start, filters)
					};
				});
				expect(order).toEqual({ afterH1: true, beforeCaveats: true, beforeFilters: true });
			});

			test('the jump link names the number of resources and goes to the list', async ({ page }) => {
				const link = page.locator('[data-testid=browse-link]');
				await expect(link).toHaveText(t.browse(tools.length));
				await expect(cards(page)).toHaveCount(tools.length);
				await link.click();
				await expect(page).toHaveURL(/#resources$/);
				const list = page.locator('#resources');
				await expect(list).toHaveCount(1);
				await expect(list.locator('[data-testid=tool-card]')).toHaveCount(tools.length);
				await expect(list.locator('section[data-section-id]').first()).toBeInViewport();
			});

			test('the whole card is the click target', async ({ page }) => {
				for (const [card, path] of [
					['levels', 'levels'],
					['assess', 'wizard']
				] as const) {
					await page.goto(`/${locale}`);
					const box = await page.locator(`[data-testid=home-card-${card}]`).boundingBox();
					expect(box).not.toBeNull();
					// A point inside the card that is not on the link text: the bottom right corner area.
					await page.mouse.click(box!.x + box!.width - 12, box!.y + box!.height - 12);
					await expect(page).toHaveURL(new RegExp(`/${locale}/${path}$`));
				}
			});

			test('the cards are links of at least 44px, with a visible focus', async ({ page }) => {
				for (const id of ['start-assess-link', 'levels-link']) {
					const link = page.locator(`[data-testid=${id}]`);
					const box = await page
						.locator(`[data-testid=home-card-${id === 'levels-link' ? 'levels' : 'assess'}]`)
						.boundingBox();
					expect(box!.height).toBeGreaterThanOrEqual(44);
					await link.focus();
					const outline = await page
						.locator(`[data-testid=home-card-${id === 'levels-link' ? 'levels' : 'assess'}]`)
						.evaluate((node) => {
							const style = getComputedStyle(node);
							return `${style.outlineStyle} ${style.boxShadow}`;
						});
					expect(outline).not.toMatch(/^none none$/);
				}
			});

			test('has no horizontal scroll at 320px wide', async ({ page }) => {
				await page.setViewportSize({ width: 320, height: 800 });
				await page.goto(`/${locale}`);
				const { scrollWidth, innerWidth } = await noHorizontalScroll(page);
				expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
				const cardBox = await page.locator('[data-testid=home-card-levels]').boundingBox();
				expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(innerWidth);
			});

			test('stacks the cards on a phone and puts them side by side on a desktop', async ({
				page
			}) => {
				await page.setViewportSize({ width: 375, height: 812 });
				await page.goto(`/${locale}`);
				const a = await page.locator('[data-testid=home-card-assess]').boundingBox();
				const b = await page.locator('[data-testid=home-card-levels]').boundingBox();
				expect(b!.y).toBeGreaterThan(a!.y + a!.height - 1);
				await page.setViewportSize({ width: 1280, height: 900 });
				const a2 = await page.locator('[data-testid=home-card-assess]').boundingBox();
				const b2 = await page.locator('[data-testid=home-card-levels]').boundingBox();
				expect(Math.abs(a2!.y - b2!.y)).toBeLessThan(2);
				expect(b2!.x).toBeGreaterThan(a2!.x + a2!.width - 1);
			});

			test('is hidden when printing', async ({ page }) => {
				await page.emulateMedia({ media: 'print' });
				await expect(page.locator('[data-testid=home-start]')).toBeHidden();
			});

			test('keeps one h1, never skips a heading level and has no accessibility violations', async ({
				page
			}) => {
				await expectNoSkippedHeadingLevels(page);
				await expectNoA11yViolations(page);
			});
		});
	}
});

test.describe('tool page: used in the levels examples', () => {
	test.skip(!levelsOn, 'needs features.levels');

	const used = unique(domains.flatMap((d) => toolIdsOf(d, Object.keys(d.stages))));
	const toolId = used[0];
	const unusedTool = tools.find((tool) => !used.includes(tool.id))!;

	test('the fixture data has a used and an unused tool', () => {
		expect(toolId).toBeTruthy();
		expect(unusedTool).toBeTruthy();
	});

	for (const locale of LOCALES) {
		test(`/${locale}/tools/<used tool> lists the steps and links to them`, async ({ page }) => {
			await page.goto(`/${locale}/tools/${toolId}`);
			const section = page.locator('[data-testid=tool-levels]');
			await expect(section).toBeVisible();
			const expected = domains.flatMap((domain) =>
				Object.keys(domain.stages).flatMap((stage) =>
					(domain.stages[stage].changes ?? []).filter((c) => (c.tools ?? []).includes(toolId))
				)
			).length;
			const links = section.locator('a');
			await expect(links).toHaveCount(expected);
			// A level is never named by its percentage alone.
			await expect(section).toContainText(locale === 'en' ? 'approx.' : 'aprox.');
			for (const href of await links.evaluateAll((nodes) =>
				nodes.map((node) => node.getAttribute('href'))
			)) {
				expect(href).toMatch(new RegExp(`^/${locale}/levels(\\?.*)?$`));
			}
			await expectNoSkippedHeadingLevels(page);
			await expectNoA11yViolations(page);
		});

		test(`/${locale}/tools/<used tool> link opens the stage of that step`, async ({ page }) => {
			await page.goto(`/${locale}/tools/${toolId}`);
			const firstDomain = domains.find((d) =>
				toolIdsOf(d, Object.keys(d.stages)).includes(toolId)
			)!;
			const firstStage = stages.find((s) =>
				(firstDomain.stages[stageId(s.percent)]?.changes ?? []).some((c) =>
					(c.tools ?? []).includes(toolId)
				)
			)!;
			await page.locator('[data-testid=tool-levels] a').first().click();
			await expect(page).toHaveURL(new RegExp(`/${locale}/levels\\?`));
			await expect(page.locator(`input[name=domain][value=${firstDomain.id}]`)).toBeChecked();
			await expect(
				page.locator(`input[name=stage][value=${stageId(firstStage.percent)}]`)
			).toBeChecked();
		});

		test(`/${locale}/tools/<unused tool> has no levels section`, async ({ page }) => {
			await page.goto(`/${locale}/tools/${unusedTool.id}`);
			await expect(page.locator('h1')).toContainText(unusedTool.name);
			await expect(page.locator('[data-testid=tool-levels]')).toHaveCount(0);
		});
	}
});

test.describe('levels page: next step', () => {
	test.skip(!levelsOn, 'needs features.levels');

	const domain = domains[0];
	const midpoint = stages.find((s) => s.percent === 50)!;
	const idsUpTo = (percent: number) => [
		stageId(0),
		...stages.filter((s) => s.percent > 0 && s.percent <= percent).map((s) => stageId(s.percent))
	];

	for (const locale of LOCALES) {
		test(`/${locale}/levels names the guided finder and the tools of the steps shown`, async ({
			page
		}) => {
			await page.goto(`/${locale}/levels`);
			const next = page.locator('[data-testid=levels-next]');
			await expect(next).toBeVisible();
			await expect(next.locator('[data-testid=levels-next-finder]')).toHaveAttribute(
				'href',
				`/${locale}/wizard`
			);
			const hrefs = async () =>
				(
					await next
						.locator('[data-testid=levels-next-tools] a')
						.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href') ?? ''))
				).sort();
			const expectedFor = (percent: number) =>
				toolIdsOf(domain, idsUpTo(percent))
					.map((id) => `/${locale}/tools/${id}`)
					.sort();
			expect(await hrefs()).toEqual(expectedFor(midpoint.percent));
			await expectNoA11yViolations(page);
			await expectNoSkippedHeadingLevels(page);

			// Comparing a wider range adds the tools of those steps.
			await page.locator('select[name=b]').selectOption(stageId(100));
			expect(await hrefs()).toEqual(expectedFor(100));
		});
	}
});

test.describe('guided finder: link to the levels', () => {
	test.skip(!wizardOn || !levelsOn, 'needs features.wizard and features.levels');

	const sentence: Record<Locale, RegExp> = {
		en: /^To see what moving up a level involves, see the FAIR levels\.$/,
		es: /^Para ver qué implica pasar a un nivel superior, consulte los niveles FAIR\.$/
	};

	for (const locale of LOCALES) {
		for (const query of [
			'target=dataset&input=doi&step=results',
			'level=advanced&target=dataset'
		]) {
			test(`/${locale}/wizard?${query} links to the levels page`, async ({ page }) => {
				await page.goto(`/${locale}/wizard?${query}`);
				const link = page.locator('[data-testid=wizard-levels-link]');
				await expect(link).toHaveAttribute('href', `/${locale}/levels`);
				await expect(link).toHaveText(sentence[locale]);
			});
		}
	}
});
