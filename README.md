# Carbon Count

**Live page: [openlab.rezaali.my/carbon-count](https://openlab.rezaali.my/carbon-count/)**

[![Carbon Count: planet view above the world map, 2025](docs/screenshot.png)](https://openlab.rezaali.my/carbon-count/)

An equal per person slice of the 1.5 degree carbon budget for every country, set against what each country has actually emitted.

**This is an experiment.** The method is simple on purpose, the data is incomplete in places, and some choices are debatable. Treat it as a way to explore, not as an official count or assessment.

A personal exploration using public data. Not a product or position of AI Malaysia or any organisation.

## What it shows

- **Equal per person budget.** The whole 1.5 degree carbon budget, everything emitted since the start year plus what is left, is split into equal slices, one for every person.
- **Country use.** A world map and list show each country's cumulative CO2 up to the slider year, as a share of its slice.
- **Planet view.** A globe sits above the map inside a ring that is the whole budget. The ring fills clockwise with world emissions up to the slider year. The label gives the budget left from 1 January 2027 (150 GtCO2 on the central estimate, 85 or 210 on the others) and how many years that is at 2025's rate. The glow around the globe follows global temperature, the coastlines widen with sea level, and readouts for CO2 in the air, temperature and sea level move with the slider. Years without data say "No record".
- **Income and carbon.** Cumulative CO2 per person against GDP per person. Colour is CO2 per dollar of GDP that year.
- A time slider with play drives all the views. Toggles: count from 1850 or 1990, territorial or consumption based emissions, and low, central or high remaining budget.
- Numbers only. No scores, rankings framed as blame, or country highlighted.

## Method

1. **Counted.** Fossil and cement CO2 per country and year (Our World in Data `co2`, `consumption_co2`). Land use is left out. Years with no record count as zero. Emissions before 1850 are left out.
2. **Budget.** Global Carbon Budget 2026 (Friedlingstein et al., ESSD preprint essd-2026-895, CC BY 4.0): remaining budget for a 50% chance of 1.5C is 150 GtCO2 from 1 January 2027, the average of 85 (IGCC update) and 210 (IPCC AR6 update). It covers all CO2, so the fossil share is taken: 38.2 of the projected 43.3 GtCO2 for 2026, that is 88.2%.
3. **Pot.** `pot = world emissions from start year to 2025 (data) + 2026 estimate (2025 x (1 - 0.4%)) + remaining budget x 0.882`. The 2026 change of -0.4% is the report's projection for fossil CO2.
4. **Slice.** `slice = pot x country person years / world person years`, with person years summed from the start year to 2025.
5. **Used.** Cumulative emissions from the start year to the slider year, divided by the slice.
6. **Consumption.** Only exists from 1990 and ends in 2024, for about 120 countries, so choosing it starts the count at 1990.
7. **Planet view.** Ring: pot and world emissions as above, for the chosen start year and budget estimate. The label gives the remaining budget from 1 January 2027 for the chosen estimate (150, 85 or 210 GtCO2), and it does not change with the slider. Years = the fossil share of that budget (0.882) divided by world fossil and cement emissions in 2025, for example 150 x 0.882 / 38.9 is about 3.4 years. The bright bracket at the end of the ring is that budget as a share of the pot, and the gap before it is the 2026 estimate until 2026 is counted. Temperature is HadCRUT5 as published by Our World in Data against 1861 to 1890, re-based here to the 1850 to 1900 mean of the same series (a shift of 0.007 C). Sea level is the global mean against its 1993 to 2008 average, quarterly values averaged by year (at least 3 quarters), 1880 to 2020. The open sea level record (NOAA Climate.gov, via Our World in Data) ends in 2020, so 2021 to 2025 show no record. CO2 in the air is a yearly average in ppm, ice cores then air monitoring from 1958, with gaps in early years. The coastline widening is drawn far larger than the real change.
8. **Known simplifications.** Later births are not in the slices. The budget is uncertain (85 to 210). Equal per person is one way to share a budget. International aviation and shipping belong to no country. The EU row is a group and overlaps its members.

## Run it yourself

The page is plain HTML, CSS and JavaScript with no build step. Serve the `site/` folder with any static server, for example:

```
cd site
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `site/index.html` directly from disk does not work, because the page loads its data files.

**Refresh the data.** `scripts/prepare_data.py` downloads the public sources and rebuilds `site/data/`. It uses plain Python 3, standard library only. The raw downloads are kept in `data/raw/`, which is not committed.

```
python3 scripts/prepare_data.py --download
```

Without `--download` it rebuilds from the files already in `data/raw/`. It records the sources, licences and pull dates of the planet view series in `data/raw/planet-sources.json`, and it fails if a vendor or model name appears in the built files.

**Check the figures.** `scripts/check.js` prints headline figures from the built data with the page's own maths. `scripts/check.py` recomputes them independently from the raw CSV using the dataset's own cumulative column, and checks the planet view series against the raw downloads. The two should match. Run `prepare_data.py --download` first so the raw files exist.

```
node scripts/check.js
python3 scripts/check.py
```

## Project structure

```
site/                  what gets served
  index.html
  style.css
  app.js               page behaviour
  calc.js              budget maths, shared with the checks
  data/                carbon.json, world.json, planet.json, LICENSE.txt
  fonts/
scripts/
  prepare_data.py      downloads the sources and builds site/data/
  check.js             headline figures from the built data
  check.py             independent check from the raw CSV
docs/screenshot.png    screenshot used in this README
deploy/                generic example of a server side pull script
CHANGELOG.md           dated list of changes, newest first
LICENSE                MIT licence for the code
```

## Disclaimer

This is a personal, experimental project. It is not a product, publication or position of AI Malaysia, the Government of Malaysia or any other organisation.

The data belongs to its original publishers, credited below, and is used under their licences. I do not own the data.

I make no representations or warranties about the accuracy, completeness, timeliness or reliability of the data or of this page. Figures are simplified, projections are estimates, and the choices behind the calculation may be wrong. Showing a number for a country is not a finding about anyone.

This page is for general information and exploration only. It is not legal, policy, investment or professional advice. Do not rely on it for decisions. Check the original sources.

Use of this page is at your own risk. To the extent permitted by law, I accept no liability for any loss arising from its use.

## Data sources and licences

The **code** is released under the MIT License. See [`LICENSE`](LICENSE).

The **data** stays under each source's own licence:

- Our World in Data CO2 dataset, https://github.com/owid/co2-data, CC BY 4.0. Third party series inside it keep their own licences.
- Global Carbon Budget 2026, Friedlingstein et al., doi:10.5194/essd-2026-895, CC BY 4.0.
- Maddison Project Database 2023, Bolt and van Zanden (2024), Journal of Economic Surveys, doi:10.1111/joes.12618, CC BY 4.0.
- Atmospheric CO2 concentration, Our World in Data (https://ourworldindata.org/grapher/co2-long-term-concentration, updated 11 November 2026): from 1958 NOAA Global Monitoring Laboratory, Trends in Atmospheric Carbon Dioxide (published 9 October 2026), CC BY 4.0; before that the United States Environmental Protection Agency, Climate Change Indicators: Atmospheric Concentrations of Greenhouse Gases (2022), public domain.
- Global temperature anomaly, Our World in Data (https://ourworldindata.org/grapher/temperature-anomaly, updated 11 November 2026), from the Met Office Hadley Centre HadCRUT5 (HadCRUT.5.1.0.0, published 23 October 2026), Open Government Licence v3. Contains public sector information licensed under the Open Government Licence v3.0.
- Global mean sea level, Our World in Data (https://ourworldindata.org/grapher/sea-level, updated 11 November 2026), from NOAA Climate.gov, Climate Change: Global Sea Level (published 19 April 2022), the average of Church and White (2011) and the University of Hawaii Sea Level Center series, CC BY 4.0. Ends in 2020.
- Natural Earth, public domain.

Changes from the sources: yearly sums since the start year, a budget pot, equal per person slices, a simplified, projected map and globe, temperature re-based to 1850 to 1900, and quarterly sea level averaged by year.

## Changelog

Dated changes, newest first, including when the data was last updated and when it will next be refreshed: [CHANGELOG.md](CHANGELOG.md).
