# Blood pressure readings at two community clinics, April 2021

Synthetic example for a FAIR workshop. The values are invented.

## How to cite

Example, B. (2021). Blood pressure readings at two community clinics, April 2021 [Dataset], version 1.0.0. Example Data Group.
DOI: 10.5072/fairlevels.health.2021 (fake DOI, does not resolve)

## What is in this folder

- `clinic_blood_pressure_2021-04.csv`: one row per visit. A quality flag column was added.
- `clinics.csv`: the clinic codes with name and region.
- `dictionary.csv`: meaning, unit code, vocabulary term, valid range and missing value code of every column.
- `metadata.json`: the full description of the dataset, with the checksum of every file.
- `datapackage.json`: the table schema (field types, constraints and the link between the two tables).
- `provenance.yaml`: how the data were collected, de-identified, cleaned and checked.
- `LICENSE.txt`: the licence statement.

## Version

1.0.0. Changes between versions are listed in `metadata.json`.

## Vocabularies and standards

Blood pressure columns use LOINC codes (written as LOINC:code) and units are UCUM codes. The other columns use an example vocabulary (prefix EXV, at vocab.example.org). See `dictionary.csv`.
The table structure is described in `datapackage.json` (a table schema with field types and constraints). Dates follow ISO 8601 and units follow UCUM.

## Provenance

Collection, de-identification, cleaning and quality control are described in `provenance.yaml`.

## Access

The files and the metadata can be retrieved over HTTPS at https://data.example.org/api/health/clinic-blood-pressure-2021 (an example
address, not a real one). No login is needed. The metadata is also served as JSON.

For real health data, access would be granted on request after a review of the planned use, and each grant would be logged. Here the data are open because they are synthetic.

## Licence

CC-BY-4.0. See `LICENSE.txt`.

## Contact

Example Data Group, clinic-data@example.org
