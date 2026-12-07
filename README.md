# Carbon Count

An equal per person slice of the 1.5 degree carbon budget for every country, set against what each country has actually emitted.

**This is an experiment.** The method is simple on purpose, the data is incomplete in places, and some choices are debatable. Treat it as a way to explore, not as an official count or assessment.

A personal exploration using public data. Not a product or position of AI Malaysia or any organisation.

## What it shows

- **Fair shares.** A world map and list. Each country's cumulative CO2 up to the slider year, as a share of its equal per person slice of the whole 1.5 degree budget.
- **Income and carbon.** Cumulative CO2 per person against GDP per person, colour is CO2 per dollar of GDP that year.
- A time slider with play drives both views. Toggles: count from 1850 or 1990, territorial or consumption based emissions, and low, central or high remaining budget.
- Numbers only. No scores, rankings framed as blame, or country highlighted.

## Method

1. **Counted.** Fossil and cement CO2 per country and year (Our World in Data `co2`, `consumption_co2`). Land use is left out. Years with no record count as zero. Emissions before 1850 are left out.
2. **Budget.** Global Carbon Budget 2026 (Friedlingstein et al., ESSD preprint essd-2026-895, CC BY 4.0): remaining budget for a 50% chance of 1.5C is 150 GtCO2 from 1 January 2027, the average of 85 (IGCC update) and 210 (IPCC AR6 update). It covers all CO2, so the fossil share is taken: 38.2 of the projected 43.3 GtCO2 for 2026, that is 88.2%.
3. **Pot.** `pot = world emissions from start year to 2025 (data) + 2026 estimate (2025 x (1 - 0.4%)) + remaining budget x 0.882`. The 2026 change of -0.4% is the report's projection for fossil CO2.
4. **Slice.** `slice = pot x country person years / world person years`, with person years summed from the start year to 2025.
5. **Used.** Cumulative emissions from the start year to the slider year, divided by the slice.
6. **Consumption.** Only exists from 1990 and ends in 2024, for about 120 countries, so choosing it starts the count at 1990.
7. **Known simplifications.** Later births are not in the slices. The budget is uncertain (85 to 210). Equal per person is one way to share a budget. International aviation and shipping belong to no country. The EU row is a group and overlaps its members.

## What is here

- `site/` is what gets served: `index.html`, `style.css`, `app.js`, `calc.js` (the maths, shared with the checks) and `site/data/` (`carbon.json`, `world.json`).
- `scripts/prepare_data.py` downloads the public sources and rebuilds `site/data/`. Plain Python 3, standard library only, no AI involved. It fails the build if a vendor or model name appears in the built files.
- `scripts/check.js` prints headline figures from the built data with the page's own maths. `scripts/check.py` recomputes them independently from the raw CSV using the dataset's own cumulative column. The two should match.
- `CHANGELOG.md` is a dated list of changes, newest first, including when the data was last updated and when it will next be refreshed.
- `deploy/pull-deploy.example.sh` is a generic server side pull script. Replace the placeholders. Do not commit passwords, keys or host specific secrets.

## Disclaimer

This is a personal, experimental project. It is not a product, publication or position of AI Malaysia, the Government of Malaysia or any other organisation.

The data belongs to its original publishers, credited below, and is used under their licences. I do not own the data.

I make no representations or warranties about the accuracy, completeness, timeliness or reliability of the data or of this page. Figures are simplified, projections are estimates, and the choices behind the calculation may be wrong. Showing a number for a country is not a finding about anyone.

This page is for general information and exploration only. It is not legal, policy, investment or professional advice. Do not rely on it for decisions. Check the original sources.

Use of this page is at your own risk. To the extent permitted by law, I accept no liability for any loss arising from its use.

## Licence

The **code** is released under the MIT License. See `LICENSE`.

The **data** stays under each source's own licence:

- Our World in Data CO2 dataset, https://github.com/owid/co2-data, CC BY 4.0. Third party series inside it keep their own licences.
- Global Carbon Budget 2026, Friedlingstein et al., doi:10.5194/essd-2026-895, CC BY 4.0.
- Maddison Project Database 2023, Bolt and van Zanden (2024), Journal of Economic Surveys, doi:10.1111/joes.12618, CC BY 4.0.
- Natural Earth, public domain.

Changes from the sources: yearly sums since the start year, a budget pot, equal per person slices, and a simplified, projected map.
