# FAIR Resources Finder: Static Site Specification

Status: v1 implemented and deployed (see sections 18 and 19 for open items and deviations). Decisions confirmed by the owner on 2026-10-25.

Deviations from this draft in the implementation: filter and grouping logic lives in `src/lib/core/view.ts` and `home-state.ts` (there is no `filter.ts`); every page head also emits canonical and hreflang links built by `src/lib/core/seo.ts` from the domain in `content/site.yaml`; `scripts/validate.mjs` and `scripts/check-base-path.mjs` were added; `status_note` may accompany any status (see 5 and 7); deployment is authorized as described in sections 2 and 15.

A small static website, published by Data Observatory, that lists external resources used to evaluate how FAIR (Findable, Accessible, Interoperable, Reusable) a dataset is, usually from its metadata alone, and redirects visitors to them. Style, stack and quality bar follow the reference repository `Data-Observatory/repository-crisis-scorecards-assesment` (live at https://rcs.dataobservatory.net/), referred to below as "the reference".

---

## 1. Goals

- Help a visitor find the right FAIR assessment resource for what they have in hand (a DOI, a landing page URL, a metadata file, an ontology, nothing yet).
- Describe each resource factually: what it checks, what input it needs, what it returns, who runs it, when it was last verified.
- Redirect to the resource (external link). The site never runs an assessment itself.
- Make nearly everything editable without touching code: tools, filters, sections, "best for" text, caveats, site name, domain, verification policy. All of it lives in YAML files under `content/`.
- Accept community contributions by pull request (one YAML file per tool).
- Look and behave like the reference: same shell, fonts, accent colour, accessibility bar, test discipline.

## 2. Non-Goals (v1)

- No backend, no accounts. Analytics: the Google tag (gtag.js, one measurement id) is the only third-party runtime request. It sets cookies and loads by default, with a notice and an off switch for the visitor (owner decisions 2026-11-02 and 2026-11-03, section 13).
- No assessment logic, scoring, or aggregation of results from third-party tools.
- No ranking of tools and no "recommended" label. "Best for" is a short, neutral description of a use case, not a ranking (see 7.3).
- No prefilled deep links into third-party tools, A static "Which tool fits?" table replaces them. The guided finder of section 5.7 was added later (decided 2026-10-26).
- No ranking or scoring in comparisons. The optional `metrics` block (section 5.4) records citation, GitHub and download numbers as dated facts; they are shown, never used to rank, score, sort or filter. A compare page for tools only (kind `tool`, not frameworks, directories or guides) was added later (owner decision D16, section 6): it shows recorded facts side by side and nothing else.
- The FAIR levels page (section 5.9, owner decision 2026-11-30) is an illustration for workshops, not a scoring tool: it shows illustrative stages of invented datasets, never the score of a real dataset. FAIR has no official 0-100 scale, so the percentages are references that can change, and every one is written with "approx." (or "aprox.").
- No deployment by sub-agents and none before the final milestone. Infrastructure code must pass `cdk synth` with dummy values. Deployment is authorized only to the app account designated by the owner, and is run by the lead session after the `cdk diff` is reviewed (no account ids, ARNs or profile names in tracked files).
- No CMS UI. Content changes are pull requests.

## 3. Decisions (confirmed)

| Topic          | Decision                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design         | "Option D": filterable directory on the reference stack, factual detail pages, static finder table, compare page for tools only (D16)                                     |
| Scope          | Datasets, plus other digital objects (ontologies, software, repositories), plus directories, plus frameworks, each in its own section                                     |
| Languages      | English and Spanish at launch, URL-prefixed `/en`, `/es`, as in the reference                                                                                             |
| Spanish style  | Neutral, formal register (usted), no voseo, no emoji or emoticons, no em dashes. Owner reviews all Spanish text later                                                     |
| Tone           | Factual, no judgment. A small optional "best for" line per tool                                                                                                           |
| Hosting        | S3 + CloudFront via CDK like the reference, reusing its patterns. Default domain `fair.dataobservatory.net`, configurable. Deployed only by the lead session (section 15) |
| Ownership      | Data Observatory maintains. Outsiders may submit tools by pull request                                                                                                    |
| Build approach | Agents implement, tests are written first, an Opus agent reviews                                                                                                          |

## 4. Tech Stack and Project Structure

Same as the reference unless noted: SvelteKit 2, Svelte 5 runes (forced), Tailwind v4, `@sveltejs/adapter-static` (fully prerendered, no server routes), Paraglide JS for UI strings, TypeScript, Vitest (unit), Playwright + `@axe-core/playwright` (e2e and accessibility), ESLint, Prettier (with svelte and tailwind plugins), svelte-check. Node 22 in CI.

Added: `yaml` (parse), `zod` (validate), zod 4 built-in `z.toJSONSchema` (generate editor schema), `lychee`-free link checker written in Node (`scripts/check-links.mjs`, no new service).

Rule carried over from the reference: all logic lives in a framework-free TypeScript tree with no Svelte imports, unit-testable without a DOM.

```
content/                     all editable content, YAML only (section 5)
  site.yaml
  taxonomy.yaml
  sections.yaml
  finder.yaml
  caveats.yaml
  wizard.yaml
  changelog.yaml
  tools/<tool-id>.yaml
  tool.schema.json           generated, for editor validation (do not edit by hand)
messages/en.json, es.json    UI chrome strings (Paraglide), not content
src/lib/core/                framework-free logic
  schema.ts                  zod schemas for every content file
  content.ts                 loads + parses + validates + cross-checks content
  filter.ts                  filter and group logic
  style-lint.ts              content style rules (section 9)
  freshness.ts               last_verified staleness
  changelog.ts               changelog view (grouped by date) and the last updated date
src/lib/components/          thin Svelte components
src/routes/                  thin views, prerendered
scripts/                     check-links.mjs, generate-schema.mjs, remove-unlocalized-pages.mjs
infra/                       CDK, adapted from the reference (synth only)
e2e/                         Playwright specs
.github/workflows/ci.yml, links.yml
CONTRIBUTING.md, plan.md, specs.md, CLAUDE.md, README.md
LICENSE (MIT, code), LICENSE-CONTENT.md (CC-BY-4.0, content)
```

Content is loaded with `import.meta.glob('/content/**/*.yaml', { query: '?raw', eager: true })` so it works identically under Vite, Vitest and prerender. Validation runs at build and in tests: an invalid content file fails the build with the file path and field.

Locale handling, root redirect by `navigator.language`, `reroute` hook, `localized()` helper, `remove-unlocalized-pages.mjs` and `BASE_PATH` support are copied from the reference and adapted to this site's routes. Note: the reference's `project.inlang/settings.json` loads plugins from jsdelivr at compile time, so `npm run paraglide:compile` needs network access.

## 5. Content Model (YAML)

Every human-readable string is a localized map `{ en: "...", es: "..." }`. The validator requires both locales on every localized field (an optional field may be omitted entirely, but not half-filled). Adding a third locale later means adding it to `site.yaml` `locales` and to the Paraglide project; the validator then demands it everywhere.

### 5.1 `content/site.yaml`

```yaml
name: { en: FAIR Resources Finder, es: Buscador de recursos FAIR }
tagline: { en: ..., es: ... }
domain: fair.dataobservatory.net # used by infra default and canonical URLs
repository: https://github.com/Data-Observatory/<repo> # placeholder until created
contributeUrl: https://github.com/Data-Observatory/<repo>/blob/main/CONTRIBUTING.md
contactEmail: ... # optional
locales: [en, es]
defaultLocale: en
features:
  bestFor: true # show "best for" lines (cards and detail pages)
  finderTable: true
  statusFilter: true
  wizard: true # nav item and home link of the guided finder (the route stays prerendered)
  compare: true # links to /compare from the home page and from tool pages; false: the page says it is not available
verification:
  staleAfterDays: 180 # tools older than this show a neutral "not re-verified recently" note
style:
  forbiddenTerms: # judgment words, matched case-insensitively per locale, outside best_for
    en: [best, better, worst, superior, inferior, excellent, poor, recommended, leading, ideal]
    es: [mejor, peor, superior, inferior, excelente, deficiente, recomendado, líder, ideal]
  voseoWords:
    [vos, tenés, podés, querés, sabés, sos, hacé, mirá, abrí, elegí, seleccioná, usá, fijate]
  informalWords: [tú, tienes, puedes, puedas, quieres, necesitas] # es only
  forbiddenCharacters: [em_dash, en_dash] # the names `em_dash` and `en_dash` (not the characters themselves), mapped to U+2014 and U+2013 by the style lint
```

The rules apply to every text field, including `best_for`. See 9.

### 5.2 `content/taxonomy.yaml`

Defines the enumerations used for filters and tool fields. Each value has an id and localized label, optional localized description. Adding a value here makes it available in tool files and filters with no code change.

```yaml
filters:                      # order and visibility of filter groups on the home page
  - target
  - mode
  - input
  - framework
  - status
target:        # what the resource assesses
  - { id: dataset, label: {en: Dataset, es: Conjunto de datos} }
  - { id: ontology, ... }  - { id: software, ... }  - { id: repository, ... }
  - { id: any_digital_object, ... }  - { id: person_knowledge, ... }
mode:          # automated | manual | hybrid
input:         # doi | landing_page_url | metadata_url | metadata_file | ontology_uri | none
framework:     # fairsfair_metrics | fair_maturity_indicators | wilkinson_maturity_indicators | rda_fdmm | custom | other
status:        # available | limited | discontinued | unverified
```

Seed values for each group are listed in `plan.md` M2; the exact ids are fixed by the tests written there.

### 5.3 `content/sections.yaml`

Ordered list of home page sections. Each tool belongs to exactly one section through its `section` field.

```yaml
- id: datasets
  title: { en: Dataset assessment tools, es: ... }
  intro: { en: ..., es: ... }
  collapsed: false
- id: other-objects # ontologies, software, repositories
  collapsed: true
- id: frameworks # metric sets and maturity models, not runnable tools
  collapsed: false
- id: directories # other catalogues of FAIR tools
  collapsed: false
- id: guides # learning material about FAIR and data management, not assessment tools
  collapsed: true
```

### 5.4 `content/tools/<tool-id>.yaml`

File name equals `id`. Fields:

| Field           | Required  | Notes                                                                                                                              |
| --------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | yes       | kebab-case, equals file name                                                                                                       |
| `kind`          | yes       | `tool`, `framework`, `directory`, `guide`                                                                                          |
| `section`       | yes       | id from `sections.yaml`                                                                                                            |
| `name`          | yes       | plain string (product names are not translated)                                                                                    |
| `url`           | yes       | `https://` link opened by the "Open" button                                                                                        |
| `operator`      | yes       | `{ name, url? }`                                                                                                                   |
| `summary`       | yes       | localized, 1 to 2 sentences, factual                                                                                               |
| `best_for`      | no        | localized, one sentence, neutral use case. Shown only if `features.bestFor`                                                        |
| `targets`       | tool: yes | list of `target` ids                                                                                                               |
| `mode`          | tool: yes | `mode` id                                                                                                                          |
| `inputs`        | tool: yes | list of `input` ids                                                                                                                |
| `frameworks`    | no        | list of `framework` ids the resource implements                                                                                    |
| `output`        | tool: yes | localized: what the visitor gets back (score, report, JSON, ...)                                                                   |
| `api`           | no        | `{ available: bool, url? }`                                                                                                        |
| `source_code`   | no        | URL                                                                                                                                |
| `self_hostable` | no        | bool                                                                                                                               |
| `license`       | no        | SPDX id or free text                                                                                                               |
| `status`        | yes       | `status` id                                                                                                                        |
| `status_note`   | no        | localized, factual evidence for the status shown, allowed on any status (for example "Backend host did not respond on 2026-10-25") |
| `last_verified` | yes       | ISO date the maintainer last opened the resource and confirmed the entries                                                         |
| `references`    | no        | list of `{ title, url }` (papers, docs)                                                                                            |
| `metrics`       | no        | recorded numbers, see below: `{ checked, citations?, github?, downloads? }`                                                        |

`kind: framework` and `kind: directory` may omit `targets`, `mode`, `inputs`, `output`. `kind: guide` (learning material such as handbooks and training resources, section `guides`) has none of them: the schema rejects them on a guide, so a guide never matches a target, mode or input filter or a wizard answer on those questions. It matches the status filter and its other optional fields work as on any entry.

Cross-links and report link on the detail page (no extra fields): an entry of `kind: tool` lists the entries of `kind: framework` that share a `frameworks` id with it ("Implements"), and an entry of `kind: framework` lists the tools that share one ("Implemented by"). The ids `custom` and `other` never link entries. Each list appears only when it is not empty, in the home order (sections, then content order), and links to `/tools/<id>`. The report link is a plain external link to `<repository>/issues/new?template=report-tool.yml` with `title`, `tool` (the entry id) and `url` (the entry URL) prefilled; opening it sends nothing by itself and the site has no backend. The issue form is `.github/ISSUE_TEMPLATE/report-tool.yml` (fields `tool`, `url`, `problem`, `details`; label `tool-report`). The logic is in `src/lib/core/framework-links.ts` and `src/lib/core/report-link.ts`.

#### Metrics

`metrics` records numbers about an entry as plain facts. It is optional, on any `kind`, and an entry with no number to record has no `metrics` block. Fields:

- `checked` (required): ISO date on which the numbers were read. Not in the future. The refresh job and GitHub date values with the UTC day, so every date in the `metrics` block counts as in the future only when it is after both the local day and the UTC day of the machine that validates.
- `citations`: a list (at least one) of `{ label, doi, count }`. `label` is a short plain text such as "Patterns, 2021", `doi` a bare DOI (`10.1016/j.patter.2021.100370`, no `https://doi.org/` prefix), `count` a whole number of citations of that work from OpenAlex. Each citation links to `https://doi.org/<doi>`. Verify that the DOI resolves and that the work is the entry's own paper or record before writing it.
- `github`: `{ stars, forks, contributors, last_push, last_release? }` from the GitHub API, where `last_push` is an ISO date and `last_release` is `{ tag, date }` of the latest release (left out when the repository has none). Only allowed when `source_code` is a `https://github.com/<owner>/<repo>` URL, which the cross-checks enforce.
- `downloads`: a list (at least one) of `{ source, record?, package?, count, period }`, with `source` `zenodo` or `pypi` and `period` `total` or `last_30_days`. `record` (digits, quoted in the YAML) is the Zenodo record whose `stats.downloads` is shown and is only allowed with `zenodo`; `package` is the PyPI package whose last 30 days are shown and is only allowed with `pypi`. They are optional in the schema but every item in the content has one, because the refresh needs it (a test enforces it).
- At least one of `citations`, `github` and `downloads` is required. Dates are checked against today like `last_verified`.

Rules: these are recorded facts, never ranked, scored, sorted or used as a filter. Lists keep the order of the YAML and entries keep the home order. A number is shown with its source and the date it was checked, so a visitor can see how old it is. Counts from different sources are not comparable with each other (a paper's citations, repository stars and downloads measure different things), and a count of zero is recorded as `0`. The numbers are refreshed by a scheduled job (below), not by hand.

Refresh (owner decision of 2026-11-24): metrics are objective data, like the access status of a website, not content under editorial review, so a scheduled job refreshes them and commits them itself. `npm run metrics` (`scripts/metrics.mjs`, logic in `src/lib/core/metrics-refresh.ts`, `metrics-sources.ts`, `metrics-edit.ts`, `metrics-report.ts` and `metrics-cli.ts`, no Svelte imports) fetches the current numbers: citations from OpenAlex (`cited_by_count` of the DOI), GitHub from the GitHub API (stars, forks, contributors, `pushed_at` and the latest release of the repository in `source_code`), Zenodo downloads from the record in `record`, PyPI downloads from pypistats (`last_month` of the `package`). It is a dry run by default (a table of recorded and current numbers, the failures and a summary; `--all` also lists unchanged values, `--only <tool-id>` limits it to one entry); `--write` applies the changes. Exit code 0 whether or not there are findings. Guards, so that bad data is never written:

- A value whose source fails, answers with an unexpected shape, or is not a whole number of at least 0 keeps its recorded value and is reported. Nothing is ever removed from an entry, and nothing is added except the latest release of a repository that had none.
- A citation count or a `total` download count that fell below half of the recorded value keeps the recorded value and is reported (`guarded-drop`). Stars, forks, contributors and 30-day downloads may go down.
- An archived repository, a repository or DOI that no longer resolves, and an item without its `record` or `package` keep their recorded values and are reported.
- `checked` moves to the run date only when a value changed and nothing failed in that entry, so the date never claims more than what was refreshed. An entry whose numbers did not change is not rewritten, so a second run with the same data changes nothing.
- The edit replaces only the numbers and dates inside the `metrics` block (and inserts a new release block); every other byte of the file stays. The file is parsed again and compared with the expected data before it is written, and all content is validated again before any file is written.

The workflow `.github/workflows/metrics.yml` runs the script with `--write` every Monday at 07:00 UTC (and on demand), then `npm run validate` and `npx vitest run`, and only then commits the changed `content/tools/*.yaml` files as `github-actions[bot]` (message `chore(metrics): refresh citation, GitHub and download numbers (YYYY-MM-DD)`, no attribution trailer) and pushes to `main` (the workflow pushes only when it runs on `main`). Failures and guarded values go into one open issue labeled `metrics-check`, created or updated like the link check; a run with no findings comments and closes it. A push made with `GITHUB_TOKEN` does not trigger CI or the deploy workflow, so refreshed numbers reach the live site at the next deploy. The script writes `metrics-report.md` and `metrics-commit.md` (both git-ignored).

Display: the detail page lists three extra facts, in this order, after "License" and before "Status": "Citations" (`citations`), "GitHub activity" (`github`: stars, forks, contributors, last push, latest release) and "Downloads" (`downloads`), only for the parts recorded. Below the facts, a note (`data-testid="metrics-note"`) names the sources (OpenAlex, GitHub, Zenodo, PyPI), gives the checked date in a `time` element and says the numbers are recorded facts, not a ranking or a rating. The comparison adds the same three rows ("Not recorded" for a tool without the part) and, when at least one row is present, a note under the table (`data-testid="compare-metrics-note"`) that says the numbers are recorded facts and that a higher or lower number does not measure how well a tool assesses FAIRness. Numbers are formatted per locale with a thousands separator. The logic is in `src/lib/core/metrics.ts` (no Svelte imports); the labels are in `src/lib/core/labels.ts` and the two notes in `messages/{en,es}.json` (`detail_metrics_note`, `compare_metrics_note`).

### 5.5 `content/finder.yaml` ("Which tool fits?")

A static table, no logic. One row per input a visitor may have.

```yaml
rows:
  - input: doi # taxonomy input id
    note: { en: ..., es: ... } # optional
    tools: [f-uji, fair-enough, fair-champion]
```

Cross-check: every tool id must exist; rows may only list tools whose `inputs` include the row's input (tests enforce this). Row order is display order.

### 5.6 `content/caveats.yaml`

Short localized paragraphs for the "What automated FAIR checks can and cannot tell you" box on the home page and the About page. Must include: tools implement different metric sets and can return different results for the same resource; a result describes what the tool could detect from public metadata, not the quality of the data; the site does not endorse any tool. Cites the 2024 Data Science Journal paper "The FAIR Assessment Conundrum: Reflections on Tools and Metrics" as a reference (DOI to be verified by the implementing agent before use).

### 5.7 `content/wizard.yaml` ("Guided finder")

Drives the `/wizard` page. Questions, help texts and the two levels are content, not code.

```yaml
questions:
  - id: target # taxonomy group (target, mode, input, framework, status), or api, self_hostable
    question: { en: ..., es: ... }
    help: { en: ..., es: ... } # optional
    option: { en: ..., es: ... } # only for api and self_hostable: the label of their single "yes" option
levels:
  simple: [target, input] # question ids, in display order
  advanced: [target, input, mode, framework, api, self_hostable]
```

Cross-checks (tests enforce them): every id in `levels` has a question; no duplicate ids in a level or in `questions`; `simple` is a subset of `advanced`; `api` and `self_hostable` questions carry `option`, taxonomy questions do not; ids are known.

Matching: OR within a question, AND across questions, as the home filters. A tool with no recorded value for a question never matches an answer to it (for `api` and `self_hostable`, only `true` matches). Tools of kind `framework` and `directory` have no targets, inputs or mode, so they match only when no answered question needs those fields. Results keep the home page order (sections order, then tool order) and are never ranked.

### 5.8 `content/changelog.yaml` ("Changelog")

A hand-maintained list of the changes a visitor can see, newest first. It is not derived from git. Owner decisions D5 and D6: the file is written by hand, and it records user-visible content and features only (new or changed entries, new sections or pages, changes to privacy and consent), not code refactors.

```yaml
- date: 2026-11-02 # YYYY-MM-DD
  text: { en: ..., es: ... }
  tools: [fair-cookbook, rdmkit] # optional: ids of the entries the change refers to
```

Cross-checks (tests enforce them): the date is a valid ISO date and not in the future; entries are listed newest first (several entries may share a date, and keep their file order on the page); every tool id exists and is not repeated within an entry; both locales are present; the style lint of section 9 applies to the text. The file must have at least one entry. The date of the newest entry is the "Last updated" date shown in the footer.

### 5.9 `content/levels/` ("FAIR levels")

A workshop illustration, owner decision 2026-11-30: the same small dataset shown at six illustrative FAIR maturity levels, to show that a first level of FAIR can need little work and that the last steps need much more. The percentages (0, 10, 30, 50, 80, 100) are references, not scores of any real dataset: FAIR is not measured on an official 0-100 scale. The page writes every percentage with "approx." (en) or "aprox." (es), and no text of the content contains a percentage, a "score" or "compliance" wording (tests enforce it).

Layout (adding a domain needs files and one YAML file, no code; `content/levels/_template/README.md` explains it step by step):

```
content/levels/
  levels.yaml          generic stages and effort labels
  _template/           copyable domain (ignored by the loader; a test checks it is a valid domain)
  <domain-id>/
    domain.yaml        name, description, optional based_on, and per stage: files[] and changes[]
    p00/ p10/ p30/ p50/ p80/ p100/    the real files of each stage
```

`levels.yaml`: `effort` (`low`, `medium`, `high`, each localized) and `stages[]` (`percent` 0 to 100, `name`, `summary`, localized), in increasing order of `percent`. The folder name of a stage is `p` plus the percent padded to two digits. Every domain must have exactly these stages.

`domain.yaml`:

| Field                    | Required           | Notes                                                                                                                                                                                                    |
| ------------------------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                     | yes                | kebab-case, equal to the folder name                                                                                                                                                                     |
| `name`, `description`    | yes                | localized                                                                                                                                                                                                |
| `based_on`               | no                 | `{ text: localized, url?: https }`: the kind of real data the example is modelled on. A URL must be opened and confirmed first, otherwise omitted                                                        |
| `stages.<pNN>.files[]`   | yes                | `path` (file name, no folders), `kind` (`data`, `readme`, `metadata`, `dictionary`, `license`, `identifier`, `other`), `caption` (localized), optional `replaces` (path in the previous stage: a rename) |
| `stages.<pNN>.changes[]` | from the 2nd stage | `text`, `work` (localized), `effort` (`low`, `medium`, `high`), optional `tools` (ids of `content/tools`) and `files` (paths in this or the previous stage). The first stage has none                    |

A stage folder holds the whole package at that level (a file that does not change is copied again). Allowed file types: `csv`, `json`, `md`, `txt`, `yaml`, `xml`, at most 8 KB each, shown as text and never run. A README-only stage is valid. A renamed file keeps its identity across stages (through `replaces`), so a comparison of any two stages shows it as renamed.

Fictional identifiers: all data in the files is invented and must say so.

1. A DOI uses the DataCite test prefix `10.5072`, which never resolves. A real DOI fails the validation.
2. An ORCID-like id has the form `0000-0000-0000-000X`.
3. A DOI or ORCID-like id needs the word "fake" in the same line or within three lines of it (for example `(fake DOI, does not resolve)`, or a JSON field `"identifier_note": "FAKE DOI for the workshop, does not resolve"`).
4. URLs and e-mail addresses use `example.org`, `example.com`, or a `.invalid` or `.test` host.
5. The page shows the badge "Fake identifier (workshop example)" on every file that holds a DOI or ORCID-like id, and never turns an identifier into a link.

`features.levels` in `site.yaml` (optional, on unless `false`) shows or hides the navigation item, the home card, the links from the tool pages and from the guided finder. The page also needs the `content/levels` folder.

## 6. Pages and Navigation

Pill nav as in the reference. Items: Home, Guided finder (only when `features.wizard` is true), FAIR levels (unless `features.levels` is false and when `content/levels` exists), About. Locale switch EN / ES. Skip-to-content link. Footer with a "Last updated" line (the date of the newest changelog entry, linking to `/changelog`), licenses, repository link, contribute link, privacy statement.

| Route (prefixed by `/en` or `/es`) | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                | Hero (name, tagline). Caveat box. Filter bar. Sections in `sections.yaml` order, each a grid of tool cards (name, summary, chips for mode / targets / status, "best for" line if enabled, "Open" external button, "Details" link). Collapsed sections use native `<details>`. "Which tool fits?" table. Under the title, before the caveat box: two task cards (owner decision 2026-12-03), "Find tools to assess my data or software" (to `/wizard`, when `features.wizard` is true) and "See what FAIR looks like, step by step" (to `/levels`, when the levels page is on), then a link "Browse all N resources" (N is the number of listed resources) that jumps to the list. Each card is one `h2` whose link is stretched over the card (one link per card, not an anchor around the card), hidden when printing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `/tools/[id]`                      | Prerendered for every tool. Name, summary, best for, definition list of all factual fields (operator, targets, mode, inputs, frameworks, output, API, source code, self-hostable, license, status and note, last verified with staleness note), references, "Open" button, back link, the lists "Implements" and "Implemented by" (when not empty) and a "Report a broken or changed tool" link (see 5.4). When a step of the levels examples mentions the tool, a section "Used in the FAIR levels examples" links to each such step (derived from `changes[].tools`; nothing is shown for other tools).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/wizard`                          | Guided finder, prerendered. Level switch (Simple, Advanced). Simple: one question per step (single choice, "No preference" always available), then results. Advanced: every question on one page (multiple choice), results update live. Options with no matching tool are disabled. Results are tool cards in home order plus the caveat box. State in the query string (`level=advanced`, `step=N` or `step=results`, one parameter per question id) so a result can be shared. Without JavaScript the page explains that and links to the finder table on the home page. `features.wizard: false` hides the nav item and the home link (the route stays prerendered). Below the results, one line with a link to `/levels` (when the levels page is on).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/compare`                         | Comparison of 2 or 3 tools (kind `tool` only, owner decision D16), prerendered. A picker of checkboxes, one `fieldset` with a `legend` per section that holds tools; when 3 are checked the other options are disabled and a live region says why. A `table` with a `caption`, one `th scope="col"` per tool (name linking to the detail page, status) and one `th scope="row"` per fact recorded by at least one selected tool, in the order of the detail page. A fact a tool does not record shows "Not recorded". The table appears from 2 selected tools and sits in a keyboard-focusable, labelled, horizontally scrollable region, so the page does not scroll sideways at 375 px. State in the query string `?tools=a,b,c` (ids in selection order, unknown ids ignored, at most 3), read after mount and written with `replaceState` (no history entry per change). Without JavaScript the page explains that and links to the finder table and to the detail pages. Entry points: a link on every tool detail page (`/compare?tools=<id>`) and one link on the home page before the finder section; no navigation item. `features.compare: false` removes both links and the page says it is not available.                                                                                                                                                                                                                                                                                                                                                                     |
| `/levels`                          | FAIR levels (section 5.9), prerendered with the example files. A banner (always visible): "Illustrative levels for a workshop. FAIR has no official 0-100 scale; the percentages are references and can change." A domain picker (radios), a summary of the effort tags before and after the middle level (about 50), a level picker (radios) with a progress bar and the text "Level N of 5, approx. X%", the files of the selected level (each in a `details` with its caption, path, kind and, for a file with a fictional identifier, the badge "Fake identifier (workshop example)"; file text in a keyboard-focusable preformatted region, escaped), the changes of the level with a text effort tag, the work and links to related tools. A comparison of any two levels of the domain (two selects, the lower level always first): per file a text status (Added, Removed, Changed, Renamed, Unchanged) and a line diff with `+` and `-` markers, then the changes and effort between the two levels. State in the query string (`domain`, `stage`, `a`, `b`, only values that differ from the default), read after mount and written with `replaceState`; unknown values are ignored. Without JavaScript the page explains that and lists the six levels. `features.levels: false` removes the nav item and the home link and the page says it is not available. Entry points: the navigation and one link on the home page. At the end, a "Next step" block: a link to the guided finder and the resources named in the steps being shown or compared, as links to their pages. |
| `/changelog`                       | Entries of `content/changelog.yaml` grouped by date (one `h2` per date, newest first), each with its text and links to the entries it refers to. Prerendered in both locales. Not in the navigation: it is reached from the footer line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/about`                           | What FAIR assessment is (short), caveats, how entries are verified, how to suggest a tool (link to CONTRIBUTING), licenses, citation of this site, attribution to the reference project style (neutral).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Home entry points (owner decision 2026-12-03, after a review of UX guidance): the cards name goals, not audiences (NN/g advises task-based labels over audience categories), use the normal page style instead of a banner (banner blindness), come before the caveat box and the filters so they are in the first screen on a phone, and keep learning (`/levels`) apart from doing (`/wizard`, the list) with links between them at the point of need (tool page, end of the levels page, finder results). Two cards were chosen instead of three because the list is on the same page; a "browse" link replaces the third card. Whether two cards work better than three is not shown by any source and was not tested with visitors.

Filters are client-side progressive enhancement: with JavaScript disabled, all tools are visible and the page remains fully usable. Filter state is mirrored in the URL query string (`?mode=automated&target=dataset`) so a filtered view can be shared; it is read on the client only (pages stay prerendered). Within one filter group the selection is OR, across groups AND. An empty result shows a neutral message and a "clear filters" control.

External links: `rel="noopener noreferrer"`, `target="_blank"`, with a visually hidden "(opens in a new tab)" text and an external-link icon. The whole external destination is shown as visible host text on the detail page.

## 7. Content Rules

1. All site content is factual and neutral. No ranking, no "recommended", no superlatives. Enforced partially by the style lint (section 9) and by review.
2. Status values are evidence-based. `unverified` means the maintainer could not confirm it works on `last_verified`. `limited` means partly working, with `status_note` giving the evidence. `status_note` may be added to any status, as evidence for the status shown. `discontinued` only when the operator says so, with the source in `references`.
3. "Best for" is one neutral sentence describing a situation, for example "Assessing a published dataset that has a DOI." It must not compare with other tools. It can be disabled globally with `features.bestFor: false`, or per tool by omitting the field.
4. No emoji, no emoticons, no em dash or en dash anywhere in content or in UI strings. Use commas, colons, parentheses or hyphens.
5. Spanish: neutral Latin American-compatible register, formal (usted) when addressing the reader, imperative in usted form ("Abra", "Seleccione"), never voseo (no "vos", "tenés", "podés", "abrí"), no regionalisms. The owner reviews the Spanish before release.
6. Product names, acronyms and proper nouns stay untranslated.

## 8. Seed Content (verified by the implementing agent before inclusion)

The agent must confirm each URL responds and read the tool's own page before writing any field. Facts below come from research on 2026-10-25 and are starting points, not truth. Anything unconfirmed gets `status: unverified` and a `status_note`, or is left out.

Datasets section: F-UJI (https://www.f-uji.net/), FAIR enough (https://fair-enough.semanticscience.org/), FAIR Champion (https://tools.ostrails.eu/champion), FAIR-Checker (https://fair-checker.france-bioinformatique.fr/), FAIR Evaluator (front-end https://fairsharing.github.io/FAIR-Evaluator-FrontEnd/ , backend host did not respond, `limited` or `unverified`), FAIRshake (https://fairshake.cloud/), ARDC FAIR Data Self-Assessment Tool (https://ardc.edu.au/resource/fair-data-self-assessment-tool/), FAIR-Aware (https://fairaware.dans.knaw.nl , assesses the person's knowledge, target `person_knowledge`).

Other objects section: FAIR EVA (source https://github.com/EOSC-synergy/FAIR_eva , example instance https://fair.csic.es is repository-specific), O'FAIRe (https://github.com/agroportal/fairness , ontologies), FOOPS! (https://w3id.org/foops , ontologies, liveness unconfirmed).

Frameworks section: FAIRsFAIR Data Object Assessment Metrics, RDA FAIR Data Maturity Model, FAIR-IMPACT metrics. The agent finds and verifies canonical URLs or DOIs.

Directories section: FAIRassist (https://fairassist.org/), FAIR-IMPACT FAIR Implementation Catalogue (https://catalogue.fair-impact.eu/), FAIR-IMPACT assessment tools page (https://fair-impact.eu/fair-assessment-tools).

Not listed: SATIFYD (reported discontinued by the operator; unverified by us). May be mentioned in `references` of a related entry only if verified.

## 9. Validation and Style Lint

`content.ts` returns a typed, validated content object or throws with file and path. Checks:

1. Schema (zod) for every file, strict (unknown keys fail).
2. Localized fields have every locale in `site.yaml` `locales`.
3. `id` equals file name; ids unique; `section`, taxonomy references, finder tool ids all resolve.
4. Finder rows only list tools that accept that input. Changelog dates are not in the future and are in descending order, and changelog tool ids resolve (section 5.8).
5. URLs are `https://`; DOIs are normalized to `https://doi.org/...`.
6. `last_verified` and the dates of `metrics` (`checked`, `github.last_push`, `github.last_release.date`) are valid past or present ISO dates; `metrics.github` needs a `source_code` on github.com; every `metrics.citations[].doi` is a bare DOI; `metrics.downloads[].record` and `package` are only allowed with the source they belong to (`zenodo` and `pypi`).
7. Style lint (`style-lint.ts`), run over every string in content and in `messages/*.json`: no character in `forbiddenCharacters`; no emoji (Unicode Extended_Pictographic) and no ASCII emoticons (`:)`, `:-)`, `;)`, `:D`, `:(`); no forbidden term from `style.forbiddenTerms` for that locale (whole word match); Spanish text has no voseo and no informal second person. Voseo: `\bvos\b` plus a whole-word list in `site.yaml` (`style.voseoWords`, seeded with tenés, podés, querés, sabés, sos, hacé, mirá, abrí, elegí, seleccioná, usá, fijate). Informal tuteo: `style.informalWords` (tú, tienes, puedes, puedas, quieres, necesitas; imperative forms such as abre or selecciona are not listed because they equal the third person and would flag neutral descriptions) also fails the build, because the register must be formal (usted).

8. FAIR levels (section 5.9): `levels.yaml` and every `domain.yaml` pass their schemas (strict); stage percents increase and every domain has every stage and no other; every listed file exists, every file in a stage folder is listed, extensions are allowed, files are at most 8 KB, `json` parses, no file is empty; `replaces`, `changes[].files` and `changes[].tools` resolve; the first stage has no changes and every later stage has at least one; the fictional identifier rules of section 5.9 hold for every file. The style lint applies to the wording of both YAML files, not to the text of the dataset files.

Style lint failures fail the build and CI. The lists are in `site.yaml`, so maintainers can adjust them in one place.

JSON Schema for editors is generated by `npm run schema` into `content/tool.schema.json` and each YAML file carries `# yaml-language-server: $schema=../tool.schema.json` at the top.

## 10. Freshness and Link Checking

- `freshness.ts`: `isStale(tool, today, staleAfterDays)`. UI shows "Last verified: 2026-10-25" and, when stale, a neutral line "Not re-verified in the last N days."
- `scripts/check-links.mjs`: reads content, requests every `url`, `operator.url`, `api.url`, `source_code` and `references[].url` (HEAD, falling back to GET, 15 s timeout, 2 retries, polite concurrency 4, identifying User-Agent). Output: Markdown report to stdout and `link-report.md`, exit code 0 always. Reports non-2xx, redirects to a different host, TLS failures, timeouts, and stale tools. A 200 does not prove the backend works, so the report says: "A 200 response does not confirm the tool works. Confirm by hand and update `last_verified`."
- `.github/workflows/links.yml`: weekly cron and manual trigger; if the report has findings, create or update a single GitHub issue labelled `link-check`. Never fails the build.

## 11. Visual and Interaction Design

Follow the reference tokens: white background, `text-zinc-800`, `blue-600` accent, `rounded-full` pill nav with `ring-1 ring-zinc-200`, Inter (body, 300 to 600) and Space Grotesk (headings, 500 to 700), both self-hosted variable woff2 copied from the reference `src/lib/assets/fonts/`. No external requests at runtime (no CDN fonts, no embeds). The only exception is the Google tag, which loads by default and can be turned off by the visitor (section 13).

- Cards: `rounded-2xl`, `ring-1 ring-zinc-200`, hover `shadow-sm`. Chips: small rounded-full with zinc background; status chip uses text plus icon, never colour alone.
- Status colours (always with text label): available zinc/blue, limited amber, unverified zinc, discontinued red-tinted.
- Responsive: single column below 640 px, two columns at `md`, three at `xl`. Filter bar collapses into a `<details>` on small screens.
- Print styles as in the reference (cards in one column, nav hidden).
- Footer: a first link "Last updated: YYYY-MM-DD" (Spanish "Última actualización") to the changelog, on every page.
- `prefers-reduced-motion` honoured. Dark mode is out of scope (the reference has none).

## 12. Accessibility

WCAG 2.2 AA target. Semantic landmarks, skip link, visible focus ring, filter controls as real checkboxes in `fieldset`/`legend`, live region announcing result counts ("12 resources shown"), a comparison table with a caption, column and row headers, inside a labelled region that can be focused and scrolled by keyboard, external-link text, adequate contrast (checked by axe), no information by colour alone, `lang` attribute per locale document. Playwright runs axe on every page in both locales and fails on any violation (as in the reference).

## 13. Privacy Statement and Consent

Wording (en): "Google Analytics is on by default. It sets cookies and sends usage data to Google to measure visits. You can turn it off at any time with the analytics settings control, and your choice is stored in this browser. Links lead to third-party tools, which have their own privacy policies." The Spanish version is written by the agent in formal register and reviewed by the owner. The reference's "nothing leaves your browser" sentence is not reused because it stops being relevant once a visitor follows a link.

Behavior (owner decision 2026-11-03, replacing the opt-in model of D7 from 2026-11-02): the audience is in South America, so analytics are on by default, a notice tells the visitor, and the visitor can turn analytics off at any time. Legal review of this choice is the owner's responsibility.

- The Google tag (id in `static/consent-loader.js`) loads on every page view unless a current `denied` choice is stored. The bare root page (`/`, which only redirects to `/en` or `/es`) does not load it, so the redirect does not count a second page view. Without JavaScript nothing loads.
- `src/app.html` has no inline script. It references the synchronous script `static/consent-loader.js`, which sets the `js` class, defines `dataLayer` and `gtag`, sets Consent Mode `analytics_storage` to `granted` by default (`denied` after a stored denied choice; advertising types are always `denied`), and requests `gtag.js`. It exposes `window.fairConsent` (`grant`, `deny`, `isLoaded`). The tag is configured with `cookie_domain` set to the exact host, so it does not share the `_ga` client id with the parent domain (`dataobservatory.net` runs its own property).
- Turn off analytics (`deny`) stores a `denied` choice, sets `window['ga-disable-<id>']` (the Google switch that stops all collection) in the page view, sets Consent Mode to `denied` and deletes `_ga`, `_gid`, `_gat*` and `_ga_X6BJF4NQ71` only for the host (without a domain attribute and with `domain=<exact host>`), and on parent domains deletes only `_ga_X6BJF4NQ71`, the cookie of this property. Keep analytics on (`grant`) stores a `granted` choice and lifts the switch.
- The choice is stored in `localStorage` under `fair-consent` as `{"v":1,"choice":"granted"|"denied","date":"YYYY-MM-DD"}` (`src/lib/core/consent.ts`). A choice older than 365 days, another version or an unreadable value counts as no choice: the notice shows again and the tag loads. Blocked storage gives no error: the notice shows on every page and a choice lasts for the page view.
- The notice (`ConsentBanner.svelte`) is client-only (the prerendered HTML and the page without JavaScript have no notice and no tag). It shows while no current choice is stored, sits in the normal document flow right after the skip link, with two buttons of equal weight (Keep analytics on, Turn off analytics), no focus trap and no autofocus. Focus moves to the main content after a choice only when it was inside the notice.
- An "Analytics settings" button in the footer and in the privacy section of the About page shows the notice again. It keeps the stored choice until the visitor picks a button and does not reload the page.
- Notice and button texts are UI strings in `messages/{en,es}.json`.

## 14. Licensing

Code: MIT. Content (YAML, texts): CC-BY-4.0, as in the reference (`LICENSE`, `LICENSE-CONTENT.md`). Third-party product names belong to their owners. About page states this.

## 15. Deployment

`infra/` adapted from the reference: S3 + CloudFront (OAC), ACM certificate in us-east-1, CloudFront Function URI rewrite, default domain `fair.dataobservatory.net` overridable by `-c domainName=...`, stack `FairSiteStack`. The reference's account IDs, role ARNs and profile names must not be copied: use placeholders (`<ACCOUNT_ID>`) and document the cross-account DNS step as in the reference. Requirement: `cd infra && npm ci && npx cdk synth` succeeds with a dummy account and region. Deployment is authorized only to the app account designated by the owner (kept outside tracked files), and is run by the lead session after the `cdk diff` is reviewed, never by a sub-agent. DNS records for the final domain are created only as authorized by the owner. No deploy workflow in v1 (a deploy workflow is a later task). `BASE_PATH` supported for the app build.

## 16. Testing Strategy (tests first)

Order is mandatory (also in `CLAUDE.md`): for every milestone in `plan.md`, tests are written first, run, and shown failing for the right reason; only then is the implementation written; tests are not weakened to pass.

Unit (Vitest, no DOM):

- schema: valid fixtures pass, each missing or extra field fails with a useful path; localized field missing `es` fails.
- content cross-checks (section 9, items 2 to 6) with fixture directories.
- style lint: each rule has a failing and a passing fixture, including em dash, en dash, emoji, emoticon, voseo examples, forbidden terms per locale.
- filter logic: OR within group, AND across groups, empty groups, URL query round trip.
- finder: row/tool input consistency.
- freshness: boundary at `staleAfterDays`.
- real content test: the actual `content/` directory loads, passes all checks, every tool has both locales, and every seed tool URL is `https://`.

Component/e2e (Playwright, run against `vite preview` of the static build):

- home renders all sections in both locales; collapsed section toggles.
- filters change visible cards, update the URL, announce counts; JS-disabled run shows all tools.
- detail page exists for every tool id, has the external link with the right href and `rel`.
- locale switch keeps the path; root redirect by browser language.
- compare page: picker, 2 and 3 tools, the 4th option disabled, query string round trip and reload, unknown ids ignored, locale switch keeps the query, no-JavaScript block and no table, no horizontal page scroll at 375 px, entry links on the home page and on tool pages.
- axe scan on `/en`, `/es`, `/about`, `/wizard`, `/compare` (with and without a selection), one detail page, each locale: zero violations.
- no network request leaves the origin (assert via request listener).
- `features.bestFor: false` hides "best for" (build-time fixture or unit-level rendering test).

Static checks in CI: `svelte-check`, `eslint`, `prettier --check`, `vitest run`, `npm run build`, Playwright, and `cdk synth`.

## 17. Contributing

`CONTRIBUTING.md` explains: copy `content/tools/_template.yaml`, fill it, run `npm run validate` (schema, cross-checks, style lint, link check for the new file), open a PR. A PR template lists the checklist (URL opened by hand, `last_verified` set, both languages present, neutral wording, no emoji or dashes). Outsiders may provide English only and mark Spanish as `TODO`; CI treats a `TODO` in `es` as a failure for merge to main, so maintainers translate in the PR before merging. In practice a `TODO` in `es` makes `npm run validate` fail (and therefore the build), so an English-only PR needs a maintainer to supply the Spanish text before it can merge.

## 18. Open Items (owner)

- Repository: `https://github.com/Data-Observatory/fairness` (public). The site links to it from the footer, About page and contribution links.
- Spanish review of all text. Wording chosen by the implementation that deserves a look: "Autoalojable" (self-hostable), "Caso de uso" (label of the `best_for` line), "Ficha técnica" (detail facts title), "Entrada" (finder input column).
- Guided wizard: decided 2026-10-26 (route `/wizard`, nav item, link from the home finder section, simple and advanced levels, section 5.7).
- Weekly link-check workflow: has run once on GitHub and passed.
- Re-verification: entries carry `last_verified` and are flagged after `verification.staleAfterDays` (180). A maintainer re-checks them; the weekly link check reports broken links.
- Hardening backlog (no known blocker): CloudFront and S3 access logging, and removing `'unsafe-inline'` from `script-src` in the CloudFront header after a deploy check (see section 19).
- Deploy workflow (GitHub Actions): `.github/workflows/deploy.yml` exists with two jobs (`diff`, then `deploy` behind the `production` environment) but is inert until the owner sets `DEPLOY_ENABLED` and completes the setup in `infra/README.md`. Deploys are manual for now.

## 19. Deviations from the original plan and deferred items

Deviations (decided during implementation):

- The on-page label of `best_for` is "Use case" (Spanish "Caso de uso"), not "Best for", because the style lint forbids the word "best" in UI text. To use the literal label, remove "best" from `style.forbiddenTerms` in `content/site.yaml` and change the message `card_use_case` in `messages/`.
- Guides: the owner decided (D4) to list learning resources in a collapsed section `guides` ("Guides and training") with entries of `kind: guide`, although the site describes assessment resources. The section intro states that these are learning material, not assessment tools. A guide is hidden while a target, mode or input filter is active, is not compared, and appears in wizard results only when no answered question needs those fields.
- Locales are hardcoded to `en` and `es` in the schemas for v1 (a third locale needs a schema change).
- `zod-to-json-schema` was replaced by zod 4's built-in `z.toJSONSchema`; the validate and schema scripts use `node --experimental-strip-types` (Node 22.6 or later).
- Unknown filter ids in the URL query are ignored. Sections with matching tools open automatically while a filter is active, and all sections open for printing.
- Pages are prerendered with server loads (`+*.server.ts`), so the content loader (yaml, zod) is not in any client bundle.
- `/en/` maps to `/en.html` in the CloudFront Function because the build has no per-directory index files.
- A `portal_record` input type was added to the taxonomy for tools that work on records already registered in their own portal (O'FAIRe).
- Script CSP: `kit.csp` (hash mode, `vite.config.ts`) adds a `<meta http-equiv="content-security-policy">` to every prerendered page with `script-src 'self' https://www.googletagmanager.com 'sha256-...'`, `object-src 'none'` and `base-uri 'self'`. The hash is of the bootstrap script, which has per-page data, so it cannot live in a static header. The meta carries no `style-src` (style attributes and `static/404.html` need inline styles) and cannot carry `frame-ancestors`, which stays in the CloudFront header. Browsers enforce the header and the meta together, so scripts must pass both. `static/404.html` is not processed by SvelteKit and has no script. The CloudFront header still lists `'unsafe-inline'` in `script-src`: it may be removed in a separate step, after the owner deploys this change and checks the live pages (no violation in the console, tag loads on page view). `e2e/csp.e2e.ts` covers the meta and the tag loading under the policy.
- The no-JavaScript box of `/wizard` is a normal block in the prerendered HTML, not a `<noscript>` element. The synchronous script `static/consent-loader.js` (referenced from `src/app.html`) adds the class `js` to the root element and `src/routes/layout.css` hides the box under it, so visitors with JavaScript never see it before hydration. Without JavaScript the box stays visible. When `features.finderTable` is false the box links to the plain home page and does not mention the table.
- Switching the wizard from advanced to simple keeps, for each simple question, the first value in alphabetical order of the option ids (the answers are stored sorted), not the first in display order.
- The compare page ships the data of every tool to the browser (one view with a column per comparable tool) and selects the columns on the client, so the content loader stays out of the client bundle. The selection helpers are in `src/lib/core/compare-state.ts`, which has no runtime imports; `compare.ts` re-exports them. The no-JavaScript block of `/compare` uses the same `js` class mechanism as `/wizard`. The bare duplicates of the route (`compare.html`, `compare/`) are removed after the build like the other pages.
- The home finder section carries `id="finder"`, the target of the link in the no-JavaScript box of `/wizard`.
- The simple level of the wizard updates the query string with `replaceState`, so no history entry is added per step: the browser Back button leaves the page, while the Back button on the page steps to the previous question.
- WebKit runs in CI or with `PW_WEBKIT=1`; it is off locally because some machines lack its system libraries.

Deferred (not implemented, no known blocker):

- Filter group and fact labels live in `src/lib/core/labels.ts`, not in Paraglide messages.
- Filter options with zero matching tools can still be selected.
- License names (MIT, CC-BY-4.0) and the link to the Repository Crisis Scorecards project are in messages, not in `site.yaml`.
- CloudFront and S3 access logging exist as an option, off by default (`-c accessLogs=true`, see `infra/README.md`); the privacy statement must be updated before it is turned on.
- The two verification runs of external tools described in the git history left public records on third-party services (FAIR Evaluator evaluation "Availability check 2026-10-25", plus one DOI assessment each on F-UJI and FAIR Champion).
