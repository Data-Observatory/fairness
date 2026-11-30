# Bird counts along a walking transect, April 2021

Synthetic example for a FAIR workshop. The values are invented.

## How to cite

Example, C. (2021). Bird counts along a walking transect, April 2021 [Dataset], version 1.0.0. Example Data Group.
DOI: 10.5072/fairlevels.biodiversity.2021 (fake DOI, does not resolve)

## What is in this folder

- `bird_counts_transect_2021-04.csv`: one row per record, with a record identifier and the identifier of the counting event.
- `events.csv`: the counting events with date, protocol and effort.
- `dictionary.csv`: meaning, unit code, vocabulary term, valid range and missing value code of every column.
- `metadata.json`: the full description of the dataset, with the checksum of every file.
- `metadata.xml`: the description in a simplified XML form (not valid EML).
- `provenance.yaml`: how the data were collected, cleaned and standardised.
- `LICENSE.txt`: the licence statement.

## Version

1.0.0. Changes between versions are listed in `metadata.json`.

## Vocabularies and standards

Column names are Darwin Core terms (written as dwc:term), the basis of record uses a value from the Darwin Core list, and species are given by scientific name. See `dictionary.csv`.
The structure follows the idea of Darwin Core: records (occurrences) and counting events are separate tables linked by `eventID`. `metadata.xml` repeats the description in a simplified XML form of the kind used for biodiversity data.

## Provenance

Collection, cleaning and standardisation are described in `provenance.yaml`.

## Access

The files and the metadata can be retrieved over HTTPS at https://data.example.org/api/biodiversity/bird-counts-2021 (an example
address, not a real one). No login is needed. The metadata is also served as JSON.

## Licence

CC-BY-4.0. See `LICENSE.txt`.

## Contact

Example Data Group, birds@example.org
