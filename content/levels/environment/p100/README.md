# River water temperature and conductivity, April 2021

Synthetic example for a FAIR workshop. The values are invented.

## How to cite

Example, A. (2021). River water temperature and conductivity, April 2021 [Dataset], version 1.0.0. Example Data Group.
DOI: 10.5072/fairlevels.environment.2021 (fake DOI, does not resolve)

## What is in this folder

- `river_water_temperature_2021-04.csv`: one row per station and day. A quality flag column was added.
- `stations.csv`: the station codes with name, coordinates and elevation.
- `dictionary.csv`: meaning, unit code, vocabulary term, valid range and missing value code of every column.
- `metadata.json`: the full description of the dataset, with the checksum of every file.
- `datapackage.json`: the table schema (field types, constraints and the link between the two tables).
- `provenance.yaml`: how the data were collected, processed and checked.
- `LICENSE.txt`: the licence statement.

## Version

1.0.0. Changes between versions are listed in `metadata.json`.

## Vocabularies and standards

Columns are linked to terms of an example vocabulary (prefix EXV, at vocab.example.org) and units are given as UCUM codes. See `dictionary.csv`.
The table structure is described in `datapackage.json` (a table schema with field types and constraints). Dates follow ISO 8601 and units follow UCUM.

## Provenance

Instruments, processing steps and quality control are described in `provenance.yaml`.

## Access

The files and the metadata can be retrieved over HTTPS at https://data.example.org/api/environment/river-water-2021 (an example
address, not a real one). No login is needed. The metadata is also served as JSON.

## Licence

CC-BY-4.0. See `LICENSE.txt`.

## Contact

Example Data Group, monitoring@example.org
