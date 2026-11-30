import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './base';
import {
	LOCALES,
	loadLevelDomains,
	loadLevelEffort,
	loadLevelFile,
	loadLevelStages,
	loadSite,
	loadTools,
	type Locale
} from './content';
import { expectNoA11yViolations, expectNoSkippedHeadingLevels, expectRealPage } from './helpers';

// FAIR levels page (/levels): illustrative maturity levels of synthetic example datasets. The
// percentages are references, never scores: each one is shown with "approx." (en) or "aprox."
// (es), and fictional identifiers always carry a visible fake badge.

const site = loadSite();
const stages = loadLevelStages();
const domains = loadLevelDomains();
const effort = loadLevelEffort();
const tools = loadTools();

test.skip(site.features.levels === false, 'features.levels is disabled in site.yaml');

const BANNER = {
	en: 'Illustrative levels for a workshop. FAIR has no official 0-100 scale; the percentages are references and can change.',
	es: null
} as const;
const APPROX = { en: 'approx.', es: 'aprox.' } as const;
const BADGE = {
	en: 'Fake identifier (workshop example)',
	es: 'Identificador ficticio (ejemplo del taller)'
};
const STATUS = {
	en: {
		added: 'Added',
		removed: 'Removed',
		changed: 'Changed',
		renamed: 'Renamed',
		unchanged: 'Unchanged'
	},
	es: {
		added: 'Agregado',
		removed: 'Eliminado',
		changed: 'Modificado',
		renamed: 'Renombrado',
		unchanged: 'Sin cambios'
	}
} as const;

const tid = (page: Page, id: string): Locator => page.locator(`[data-testid=${id}]`);
const url = (locale: Locale, query = '') => `/${locale}/levels${query === '' ? '' : `?${query}`}`;

async function open(page: Page, locale: Locale, query = '') {
	await page.goto(url(locale, query));
	await expect(tid(page, 'levels-controls')).toBeVisible();
}

const domainRadio = (page: Page, id: string) =>
	page.locator(`input[type=radio][name=domain][value=${id}]`);
const stageRadio = (page: Page, id: string) =>
	page.locator(`input[type=radio][name=stage][value=${id}]`);
const selectA = (page: Page) => page.locator('select[name=a]');
const selectB = (page: Page) => page.locator('select[name=b]');

test.describe('levels page', () => {
	test('the content has three domains and six stages', () => {
		expect(domains.map((domain) => domain.id)).toEqual(['biodiversity', 'environment', 'health']);
		expect(stages.map((stage) => stage.percent)).toEqual([0, 10, 30, 50, 80, 100]);
	});

	for (const locale of LOCALES) {
		test.describe(`/${locale}`, () => {
			test('renders the banner, one heading and the controls', async ({ page }) => {
				await open(page, locale);
				await expectRealPage(page, url(locale));
				await expectNoSkippedHeadingLevels(page);
				const banner = tid(page, 'levels-banner');
				await expect(banner).toBeVisible();
				if (locale === 'en') await expect(banner).toHaveText(BANNER.en);
				await expect(banner).toContainText(/0-100/);
			});

			test('has a radio per domain and per stage', async ({ page }) => {
				await open(page, locale);
				await expect(page.locator('input[type=radio][name=domain]')).toHaveCount(domains.length);
				await expect(page.locator('input[type=radio][name=stage]')).toHaveCount(stages.length);
			});

			test('shows every percentage with approx. or aprox.', async ({ page }) => {
				await open(page, locale);
				const labels = page.locator('[data-testid=level-percent]');
				expect(await labels.count()).toBeGreaterThanOrEqual(stages.length);
				for (const text of await labels.allTextContents()) {
					expect(text.toLowerCase()).toContain(APPROX[locale]);
					expect(text).toMatch(/\d+%/);
				}
				// No percentage anywhere in the main text without the approx. wording on the same line.
				const body = await page.locator('main').innerText();
				for (const line of body.split('\n')) {
					if (/\d+\s?%/.test(line)) expect(line.toLowerCase(), line).toContain(APPROX[locale]);
				}
			});

			test('never uses the words score or compliance', async ({ page }) => {
				await open(page, locale);
				const text = (await page.locator('main').innerText()).toLowerCase();
				for (const word of ['score', 'compliance', 'puntaje', 'puntuación', 'cumplimiento']) {
					expect(text).not.toContain(word);
				}
			});

			test('selecting a stage shows its name, files and progress', async ({ page }) => {
				await open(page, locale);
				const stage = stages[3];
				await stageRadio(page, stage.id).check();
				await expect(tid(page, 'levels-stage-name')).toContainText(stage.name[locale]);
				await expect(tid(page, 'levels-progress')).toHaveAttribute(
					'data-percent',
					String(stage.percent)
				);
				await expect(tid(page, 'levels-progress')).toContainText(APPROX[locale]);
				const domain = domains[0];
				await expect(page.locator('[data-testid=level-file]')).toHaveCount(
					domain.stages[stage.id].files.length
				);
			});

			test('shows the text of a dataset file, escaped, in a preformatted block', async ({
				page
			}) => {
				await open(page, locale);
				const domain = domains[0];
				const first = domain.stages.p00.files[0];
				await stageRadio(page, 'p00').check();
				const file = page.locator('[data-testid=level-file]').first();
				await file.locator('summary').click();
				const text = loadLevelFile(domain.id, 'p00', first.path);
				await expect(file.locator('pre')).toHaveText(text.replace(/\n$/, ''), {
					useInnerText: true
				});
				await expect(file.locator('[data-testid=file-kind]')).not.toBeEmpty();
				await expect(file).toContainText(first.caption[locale]);
			});

			test('switching the domain shows the files of that domain', async ({ page }) => {
				await open(page, locale);
				await stageRadio(page, 'p50').check();
				for (const domain of domains) {
					await domainRadio(page, domain.id).check();
					await expect(tid(page, 'levels-domain-name')).toContainText(domain.name[locale]);
					await expect(page.locator('[data-testid=level-file]')).toHaveCount(
						domain.stages.p50.files.length
					);
				}
			});

			test('lists the changes of a stage with an effort tag, the work and the related tools', async ({
				page
			}) => {
				await open(page, locale);
				const domain = domains[0];
				const stage = stages[3];
				await stageRadio(page, stage.id).check();
				const changes = domain.stages[stage.id].changes!;
				const rows = page.locator('[data-testid=level-change]');
				await expect(rows).toHaveCount(changes.length);
				for (const [index, change] of changes.entries()) {
					const row = rows.nth(index);
					await expect(row).toContainText(change.text[locale]);
					await expect(row.locator('[data-testid=effort-tag]')).toHaveText(
						effort[change.effort][locale]
					);
					await expect(row).toContainText(change.work[locale]);
					for (const id of change.tools ?? []) {
						const link = row.locator(`a[data-tool-id=${id}]`);
						await expect(link).toHaveAttribute('href', new RegExp(`/${locale}/tools/${id}$`));
						await expect(link).toContainText(tools.find((tool) => tool.id === id)!.name);
					}
				}
			});

			test('a stage with a fictional identifier carries the fake badge, and no link to it', async ({
				page
			}) => {
				await open(page, locale);
				await stageRadio(page, 'p80').check();
				const badges = page.locator('[data-testid=fake-identifier-badge]');
				expect(await badges.count()).toBeGreaterThan(0);
				for (const text of await badges.allTextContents()) expect(text).toContain(BADGE[locale]);
				await expect(page.locator('main a[href*="doi.org"]')).toHaveCount(0);
				await expect(page.locator('main a[href*="orcid.org"]')).toHaveCount(0);
			});

			test('a stage without identifiers shows no fake badge', async ({ page }) => {
				await open(page, locale);
				await stageRadio(page, 'p10').check();
				await expect(page.locator('[data-testid=fake-identifier-badge]')).toHaveCount(0);
			});

			test('the summary strip gives the effort counts before and after the midpoint', async ({
				page
			}) => {
				await open(page, locale);
				const strip = tid(page, 'levels-summary');
				await expect(strip).toBeVisible();
				await expect(strip).toContainText(APPROX[locale]);
				await expect(strip.locator('[data-testid=effort-up-to]')).toBeVisible();
				await expect(strip.locator('[data-testid=effort-after]')).toBeVisible();
			});
		});
	}
});

test.describe('levels page: compare any two stages', () => {
	for (const locale of LOCALES) {
		test.describe(`/${locale}`, () => {
			test('starts with the first stage against the approx. 50 stage', async ({ page }) => {
				await open(page, locale);
				await expect(selectA(page)).toHaveValue('p00');
				await expect(selectB(page)).toHaveValue('p50');
				await expect(page.locator('[data-testid=file-diff]').first()).toBeVisible();
			});

			test('offers every stage in both selects, each with its percentage and approx.', async ({
				page
			}) => {
				await open(page, locale);
				for (const select of [selectA(page), selectB(page)]) {
					const options = select.locator('option');
					await expect(options).toHaveCount(stages.length);
					for (const text of await options.allTextContents()) {
						expect(text.toLowerCase()).toContain(APPROX[locale]);
					}
				}
			});

			test('shows every file with a text status, and the added ones as added', async ({ page }) => {
				await open(page, locale);
				await selectA(page).selectOption('p00');
				await selectB(page).selectOption('p100');
				const domain = domains[0];
				const rows = page.locator('[data-testid=file-diff]');
				const statuses = await rows.evaluateAll((nodes) =>
					nodes.map((n) => n.getAttribute('data-status'))
				);
				expect(statuses.length).toBeGreaterThanOrEqual(domain.stages.p100.files.length);
				for (const row of await rows.all()) {
					const status = (await row.getAttribute('data-status')) as keyof (typeof STATUS)['en'];
					await expect(row.locator('[data-testid=diff-status]')).toHaveText(STATUS[locale][status]);
				}
				expect(statuses).toContain('added');
			});

			test('shows line changes with a text marker and not by colour alone', async ({ page }) => {
				await open(page, locale);
				await selectA(page).selectOption('p00');
				await selectB(page).selectOption('p100');
				const added = page.locator('[data-testid=diff-line][data-type=add]').first();
				await expect(added).toBeVisible();
				await expect(added).toContainText('+');
			});

			test('accepts any two stages, in either order', async ({ page }) => {
				await open(page, locale);
				await selectA(page).selectOption('p80');
				await selectB(page).selectOption('p30');
				await expect(tid(page, 'levels-compare-range')).toContainText('30');
				await expect(tid(page, 'levels-compare-range')).toContainText('80');
				await expect(page.locator('[data-testid=compare-change]').first()).toBeVisible();
			});

			test('says so when both stages are the same, and lists no changes', async ({ page }) => {
				await open(page, locale);
				await selectA(page).selectOption('p50');
				await selectB(page).selectOption('p50');
				await expect(tid(page, 'levels-compare-same')).toBeVisible();
				await expect(page.locator('[data-testid=compare-change]')).toHaveCount(0);
			});

			test('lists the changes between the two stages with their effort', async ({ page }) => {
				await open(page, locale);
				await domainRadio(page, domains[0].id).check();
				await selectA(page).selectOption('p00');
				await selectB(page).selectOption('p30');
				const expected = ['p10', 'p30'].flatMap((id) => domains[0].stages[id].changes!);
				const rows = page.locator('[data-testid=compare-change]');
				await expect(rows).toHaveCount(expected.length);
				for (const [index, change] of expected.entries()) {
					await expect(rows.nth(index)).toContainText(change.text[locale]);
					await expect(rows.nth(index).locator('[data-testid=effort-tag]')).toHaveText(
						effort[change.effort][locale]
					);
				}
			});

			test('shows a renamed file as renamed, not as removed and added', async ({ page }) => {
				await open(page, locale);
				await selectA(page).selectOption('p00');
				await selectB(page).selectOption('p10');
				await expect(
					page.locator('[data-testid=file-diff][data-status=renamed]').first()
				).toBeVisible();
				await expect(page.locator('[data-testid=file-diff][data-status=removed]')).toHaveCount(0);
			});
		});
	}
});

test.describe('levels page: address', () => {
	test('reads domain, stage and the compared stages from the query string', async ({ page }) => {
		await open(page, 'en', 'domain=health&stage=p80&a=p10&b=p100');
		await expect(domainRadio(page, 'health')).toBeChecked();
		await expect(stageRadio(page, 'p80')).toBeChecked();
		await expect(selectA(page)).toHaveValue('p10');
		await expect(selectB(page)).toHaveValue('p100');
	});

	test('ignores values it does not know', async ({ page }) => {
		await open(page, 'en', 'domain=nope&stage=p77&a=x&b=y');
		await expect(domainRadio(page, domains[0].id)).toBeChecked();
		await expect(stageRadio(page, 'p00')).toBeChecked();
		await expect(selectA(page)).toHaveValue('p00');
		await expect(selectB(page)).toHaveValue('p50');
	});

	test('writes the choices to the query string', async ({ page }) => {
		await open(page, 'en');
		await domainRadio(page, 'health').check();
		await stageRadio(page, 'p80').check();
		await selectA(page).selectOption('p10');
		await expect.poll(() => new URL(page.url()).searchParams.get('domain')).toBe('health');
		const params = new URL(page.url()).searchParams;
		expect(params.get('stage')).toBe('p80');
		expect(params.get('a')).toBe('p10');
	});

	test('keeps the choices when the language is switched', async ({ page }) => {
		await open(page, 'en', 'domain=health&stage=p80');
		await page.locator('[data-testid=locale-switch-es]').click();
		await expect(page).toHaveURL(/\/es\/levels\?.*domain=health/);
		await expect(domainRadio(page, 'health')).toBeChecked();
		await expect(stageRadio(page, 'p80')).toBeChecked();
	});
});

test.describe('levels page: navigation', () => {
	for (const locale of LOCALES) {
		test(`/${locale} has a nav link to the levels page`, async ({ page }) => {
			await page.goto(`/${locale}`);
			const link = page.locator(`header nav a[href$="/${locale}/levels"]`);
			await expect(link).toHaveCount(1);
			await link.click();
			await expect(page).toHaveURL(new RegExp(`/${locale}/levels$`));
			await expect(page.locator('header nav a[aria-current=page]')).toHaveCount(1);
		});

		test(`/${locale} home links to the levels page`, async ({ page }) => {
			await page.goto(`/${locale}`);
			await expect(page.locator('[data-testid=levels-link]')).toHaveAttribute(
				'href',
				new RegExp(`/${locale}/levels$`)
			);
		});
	}
});

test.describe('levels page: accessibility', () => {
	for (const query of ['', 'domain=health&stage=p80&a=p10&b=p100', 'stage=p50&a=p50&b=p50']) {
		for (const locale of LOCALES) {
			test(`${url(locale, query)} has no violations`, async ({ page }) => {
				await open(page, locale, query);
				await expectNoA11yViolations(page);
			});
		}
	}

	test('the stage radios can be used from the keyboard', async ({ page }) => {
		await open(page, 'en');
		await stageRadio(page, 'p00').focus();
		await page.keyboard.press('ArrowDown');
		await expect(stageRadio(page, 'p10')).toBeChecked();
	});
});

test.describe('levels page: JavaScript disabled', () => {
	test.use({ javaScriptEnabled: false });

	for (const locale of LOCALES) {
		test(`/${locale} explains the limitation and lists the levels`, async ({ page }) => {
			await page.goto(url(locale));
			await expect(page.locator('h1')).toHaveCount(1);
			await expect(tid(page, 'levels-banner')).toBeVisible();
			await expect(tid(page, 'levels-noscript')).toBeVisible();
			await expect(tid(page, 'levels-controls')).toHaveCount(0);
			const items = tid(page, 'levels-noscript').locator('li');
			await expect(items).toHaveCount(stages.length);
			for (const [index, stage] of stages.entries()) {
				await expect(items.nth(index)).toContainText(stage.name[locale]);
				await expect(items.nth(index)).toContainText(APPROX[locale]);
			}
		});
	}
});

test.describe('levels page: privacy', () => {
	test('requests nothing outside its own origin besides the Google tag hosts', async ({
		page,
		baseURL
	}) => {
		const origin = new URL(baseURL!).origin;
		const foreign: string[] = [];
		page.on('request', (request) => {
			const target = new URL(request.url());
			if (
				target.origin !== origin &&
				!/(googletagmanager|google-analytics|analytics\.google)\.com$/.test(target.hostname)
			) {
				foreign.push(request.url());
			}
		});
		await open(page, 'en');
		await page.waitForLoadState('networkidle');
		expect(foreign).toEqual([]);
	});
});
