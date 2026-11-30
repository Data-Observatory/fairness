# How to add a domain to the FAIR levels page

The FAIR levels page shows one small, invented dataset at six illustrative levels. Each
domain (for example environment, health, biodiversity) is a folder in `content/levels/`.
Adding a domain needs files and one YAML file. It needs no code change.

The percentages (0, 10, 30, 50, 80, 100) are illustrative references for a workshop. They
are not FAIR scores and FAIR has no official 0-100 scale. The page writes them with
"approx.", so do not write a percentage in any text of the content.

## Steps

1. Copy this folder: `cp -r content/levels/_template content/levels/<domain-id>`.
   The folder name is the domain id (kebab-case, for example `soil-moisture`).
2. In `domain.yaml`, set `id` to the folder name and write `name`, `description` and
   `based_on` in English and Spanish. `based_on` says what kind of real data the example is
   modelled on. Do not name a real record, place or person.
3. Replace the files in the six stage folders `p00`, `p10`, `p30`, `p50`, `p80` and `p100`
   with the files of your dataset at that level. Each stage folder holds the whole package at
   that level, so a file that does not change is copied again.
4. List every file in `domain.yaml` under its stage: `path`, `kind` and a `caption` in both
   languages. Use `replaces: <old path>` when a file is a renamed copy of a file of the
   previous stage, so a comparison shows it as renamed.
5. List the changes of each stage after the first: what changed, the `effort` (`low`,
   `medium` or `high`), the `work` it takes, and optionally the `tools` (ids of files in
   `content/tools`) and the `files` it touches.
6. Run `npm run validate`. It reports every problem with its file and line.

## What a stage can hold

Any mix of `csv`, `json`, `md`, `txt`, `yaml` and `xml` files, up to 8 KB each. A README on
its own is a valid stage: it is less than structured metadata, but better than nothing. The
usual progression is a bare table, a descriptive name and a short note, a README, structured
metadata with a data dictionary and a licence, persistent identifiers and controlled
vocabularies, and finally schemas, checksums, provenance and documented access.

`kind` is one of `data`, `readme`, `metadata`, `dictionary`, `license`, `identifier`, `other`.

## Fictional identifiers

Everything in a dataset file is fictional and must say so.

- DOIs use the DataCite test prefix `10.5072`, which never resolves to a real record. Write
  the word "fake" within three lines of every DOI, for example `(fake DOI, does not resolve)`
  or a JSON field `"identifier_note": "FAKE DOI for the workshop, does not resolve"`.
- ORCID-like ids use the form `0000-0000-0000-000X` and carry the same marker.
- URLs and e-mail addresses use `example.org`, `example.com`, or a `.invalid` or `.test` host.
- Names of people are invented. Do not use a real person, a real record or a real DOI.
- The page shows a "Fake identifier (workshop example)" badge on every file that holds an
  identifier, and never turns an identifier into a link.

Terms of real vocabularies can be written as short codes such as `LOINC:8480-6` or
`dwc:scientificName` (not as URLs) when you are sure they are correct.

## The workshop message

The page counts the effort tags of the changes up to the 50 level and after it. The message
is that the first steps are mostly low effort and the later ones mostly medium or high.
The tags in your domain should reflect the real work. A unit test checks the counts of the
real content.

## Checks

`npm run validate` checks: every listed file exists, no file is left unlisted, only the
allowed file types, no file over 8 KB, valid JSON, no empty file, all six stages present in
order, English and Spanish text everywhere, tool ids that exist, the rules for fictional
identifiers above, and the style rules (neutral wording, no dashes, no judgment words).
