# LANDGUARD dataset documentation

Academic assessment extract of the existing LANDGUARD demonstration data. These files were exported from the JSON already used by the frontend. The application, its pages, and its UI were not changed.

## Dataset purpose

The tables support description and analysis of the demo landslide-risk snapshot used by LANDGUARD (SIH26001, MDoNER). They are not an official landslide inventory and they are not observations from IMD, GSI, NDMA, NASA, or any field survey.

Two tables are included:

| File | Source | Records |
|---|---|---|
| `landslide_risk_dataset.csv` | `src/data/zones.json` | 120 data rows |
| `historical_landslide_records.csv` | `src/data/history.json` | 366 data rows |

`src/data/meta.json` records the same counts (`zones`: 120, `history`: 366) and the snapshot time `2026-07-14T06:00:00+05:30`. `src/data/districts.json` (40 districts) is the geographic seed used by the generator. It is not exported here because it is not a risk or event table.

## How the files were produced

`scripts/generate_demo_data.py` builds the JSON with a fixed random seed (`random.Random(26001)`). This export only transcribes that JSON into CSV. It does not rerun the generator and does not fill blanks.

- Every zone object has the same 19 fields. The CSV column `location` is the JSON field `name`. Every other risk-table column keeps the JSON field name.
- Every history object has the same 15 fields. Those names are unchanged.
- JSON `null` is an empty CSV cell. JSON booleans are `true` or `false`.
- Text that contains a comma is quoted. No value was imputed.

## `landslide_risk_dataset.csv`

120 grid cells: three cells around each of 40 district headquarters in eight states. The first cell of each district uses the headquarters coordinate from the generator. The other two cells are offset by a random amount within about ±0.07 degrees. Environmental fields on every row are synthetic draws, then passed through the scoring function below.

| Column | Meaning | Unit / coding |
|---|---|---|
| `grid_id` | Cell identifier (`STATE-DISTRICT-index`) | Text |
| `location` | Place label (JSON `name`) | Text |
| `latitude` | Cell latitude | Decimal degrees, WGS84-style |
| `longitude` | Cell longitude | Decimal degrees, WGS84-style |
| `state` | State name | Text |
| `district` | District name | Text |
| `rainfall_24h_mm` | Synthetic 24-hour rainfall used as a model input | Millimetres |
| `rainfall_7d_mm` | Synthetic 7-day rainfall used as a model input | Millimetres |
| `soil_moisture` | Synthetic moisture index. The app and the scorer treat 100 as saturated | Percent |
| `elevation_m` | Synthetic elevation near the district seed elevation | Metres |
| `slope_degrees` | Synthetic slope near the district seed slope | Degrees |
| `land_cover` | Cover class used by the scorer | One of: Dense forest, Open forest, Grassland, Agriculture / jhum, Built-up, Barren / rocky |
| `distance_to_road_km` | Synthetic distance to a road | Kilometres |
| `population_density` | Synthetic density. The map labels this figure as people per km². It is not a census count | People/km² as displayed by the app |
| `historical_landslide_count` | Synthetic integer input to the scorer. It is not a count of rows in the history file | Count (generated) |
| `landslide_occurred` | Generator flag. Set only when the score is at least 60 and a random draw succeeds. Not an observed failure | `true` / `false` |
| `risk_score` | Output of the weighted index | Integer index, 0–100 scale |
| `risk_level` | Band of `risk_score` | Low, Moderate, High, Critical |
| `last_updated` | Demo snapshot timestamp, identical on every row | ISO 8601 with offset `+05:30` |

State counts in this file: Arunachal Pradesh 18, Sikkim 15, Meghalaya 15, Assam 15, Nagaland 15, Manipur 15, Mizoram 15, Tripura 12. All eight Northeastern states used by the app are present.

Observed `risk_score` values in this export run from 22 to 85. Level counts: Low 11, Moderate 56, High 40, Critical 13. Every level matches the thresholds in `src/lib/risk.ts`.

## `historical_landslide_records.csv`

366 event rows. 360 are `record_type=illustrative`. Six are `record_type=reference`.

| Column | Meaning | Unit / coding |
|---|---|---|
| `record_id` | Event identifier. `HL-…` illustrative, `REF-…` reference | Text |
| `date` | Event date | `YYYY-MM-DD` |
| `year` | Calendar year of `date` | Year |
| `month` | Calendar month of `date` | 1–12 |
| `state` | State name | Text |
| `district` | District name | Text |
| `latitude` | Event latitude | Decimal degrees |
| `longitude` | Event longitude | Decimal degrees |
| `trigger_rainfall_mm` | Synthetic trigger rainfall on illustrative rows. Empty on all six reference rows, because the JSON value is `null` | Millimetres, or blank |
| `slope_degrees` | Illustrative rows: synthetic slope. Reference rows: the district seed slope from the generator, not a surveyed slope at the event | Degrees |
| `severity` | Severity class | Minor, Moderate, Major, Severe |
| `road_affected` | Whether the generator marked a road as affected | `true` / `false` |
| `record_type` | Classification that must be kept | `illustrative` or `reference` |
| `source_note` | Provenance text from the JSON | Text |
| `description` | Short description from the JSON | Text |

Illustrative `source_note` is `Synthetic demonstration record`. Reference `source_note` is `Summarised from public news reports — verify with GSI / NDMA before operational use`.

State counts: Sikkim 77, Mizoram 59, Arunachal Pradesh 56, Nagaland 55, Manipur 51, Meghalaya 39, Assam 18, Tripura 11. All eight states are present. The imbalance comes from the generator’s sampling weights (steeper, wetter districts are drawn more often). It is not a complete historical catalogue.

The six reference rows, with blank rainfall preserved, are:

| record_id | date | location | description basis |
|---|---|---|---|
| REF-2022-01 | 2022-06-30 | Noney, Manipur | Publicly reported Tupul railway-site landslide |
| REF-2022-02 | 2022-05-15 | Dima Hasao, Assam | Publicly reported pre-monsoon disruption |
| REF-2022-05 | 2022-06-14 | Kamrup Metropolitan, Assam | Publicly reported Guwahati hill landslides |
| REF-2022-06 | 2022-06-17 | East Khasi Hills, Meghalaya | Publicly reported hill-district landslides |
| REF-2024-03 | 2024-05-28 | Aizawl, Mizoram | Publicly reported Cyclone Remal landslides |
| REF-2024-04 | 2024-06-13 | North Sikkim, Sikkim | Publicly reported Mangan-area access cuts |

These six rows summarise published news. They are not copies of a GSI inventory, and the export does not add rainfall, casualties, or volumes that the JSON does not contain.

## Generation method

`scripts/generate_demo_data.py` is the only generator. Relevant steps for these two tables:

1. A fixed list of 40 districts supplies state, district, headquarters name, headquarters latitude and longitude, a seed elevation, a seed slope, a rainfall factor, and a default land cover. Headquarters coordinates are approximate real locations. The script states they are not agency feeds.
2. For each district, three zone cells are created. Rainfall, soil moisture, elevation, slope, land cover, distance to road, population density, and historical count are random functions of the district seeds. They are not station readings.
3. `simulated_score` in that script, which mirrors `simulatedRiskScore` in `src/lib/risk.ts`, writes `risk_score` and `risk_level`.
4. 360 illustrative history rows are random dates from 2015 through 2025, weighted toward the monsoon months, with coordinates jittered about ±0.08 degrees from a district headquarters. The day of the month is drawn from 1 to 28 only, so the 29th, 30th, and 31st never appear on illustrative rows.
5. Six hand-listed reference events are appended. Their rainfall field is `None`.
6. History is sorted by date, newest first. That order is preserved in the CSV.

## Risk scoring methodology

The zone score is a transparent weighted index. It is not a trained or validated model. The same statement is in `src/lib/risk.ts` and in the Python generator.

Each input is scaled into 0–1, multiplied by a weight, and the products are summed and rounded to an integer on a 0–100 scale.

| Input | Weight | Normalisation |
|---|---|---|
| Rainfall, 24 h | 0.22 | millimetres / 200, clamped to 0–1 |
| Rainfall, 7 day | 0.16 | millimetres / 600, clamped to 0–1 |
| Soil moisture | 0.18 | percent / 100, clamped to 0–1 |
| Slope | 0.22 | degrees / 45, clamped to 0–1 |
| Elevation band | 0.06 | 0.15 below 300 m; linear from 0.15 at 300 m to 0.70 at 1,000 m; linear from 0.70 at 1,000 m toward 1.00 as elevation approaches 2,500 m; 0.85 at 2,500 m and above |
| Land cover | 0.08 | Dense forest 0.20, Open forest 0.45, Grassland 0.50, Agriculture / jhum 0.60, Built-up 0.70, Barren / rocky 0.75 |
| Historical landslide count | 0.08 | count / 10, clamped to 0–1 |

Bands in `levelFor`:

| Score | Level |
|---|---|
| 75–100 | Critical |
| 55–74 | High |
| 35–54 | Moderate |
| 0–34 | Low |

The history file has no risk score. Its `severity` field is assigned by the generator (illustrative rows) or written by hand (reference rows). It is not the output of this formula.

## Synthetic values and approximate geography

| Information | What it is |
|---|---|
| District headquarters coordinates in `districts.json`, and zone cells whose offset is zero | Approximate real headquarters locations typed into the generator |
| Other zone coordinates | Those headquarters plus a synthetic offset |
| Illustrative history coordinates | Headquarters plus a synthetic offset |
| Reference history coordinates | Approximate coordinates typed beside each public-event note |
| Rainfall, soil moisture, elevation, slope, land cover, road distance, population density, historical counts, `landslide_occurred`, illustrative severity, and illustrative road impact | Synthetic demonstration values |
| Risk scores and risk levels | Computed from those synthetic inputs |
| Reference descriptions | Short summaries of publicly reported events, not verified agency records |

Do not describe the rainfall, soil moisture, slope, elevation, or population figures as field observations.

## Limitations

- Demonstration data only. `meta.json` says the telemetry, scores, alerts, and incidents are illustrative and not sourced from IMD, GSI, or NDMA.
- The score has not been calibrated against observed landslides.
- Coverage is 40 districts and 120 cells, not every slope in North-East India.
- One timestamp covers every zone. There is no measured time series in this table.
- Illustrative history dates omit days 29–31.
- Reference rows have no trigger rainfall. That blank is intentional and was left empty.
- Reference slope values are district seed slopes, not measurements at the reported site.
- `historical_landslide_count` on a zone is an input invented by the generator. It does not equal the number of matching rows in the history file.
- `landslide_occurred` is a random flag tied to the score. It is not an event record.
- State totals in the history file are uneven because of sampling weights.
- History rows labelled reference still need verification with GSI or NDMA before any operational or academic claim that the event details are complete.

## Validation performed on this export

Checked against `src/data/zones.json` and `src/data/history.json`:

- Risk CSV: 120 data rows, 19 columns, no empty cells, no duplicate `grid_id`.
- History CSV: 366 data rows, 15 columns, no duplicate `record_id`.
- The only empty values are `trigger_rainfall_mm` on the six `reference` rows.
- Every latitude and longitude parses as a number. Zone latitudes are about 22.82–28.11 and longitudes about 88.23–96.22. History latitudes are about 22.82–28.10 and longitudes about 88.18–96.13.
- `risk_score` is numeric and lies between 22 and 85, inside 0–100.
- `risk_level` matches the 35 / 55 / 75 thresholds for every zone.
- Both tables include Sikkim, Meghalaya, Arunachal Pradesh, Assam, Nagaland, Manipur, Mizoram, and Tripura.
