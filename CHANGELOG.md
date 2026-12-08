# Changelog

All notable changes to Carbon Count are listed here, newest first.

## Data

Data last updated: 10 November 2026 (Global Carbon Project via Our World in Data, Global Carbon Budget 2026, latest year 2025). This copy was pulled on 5 December 2026. Updated quarterly. Next refresh: 31 December 2026.

Planet view series (CO2 in the air, temperature, sea level): updated by Our World in Data on 11 November 2026 (NOAA GML published 9 October 2026, HadCRUT5 published 23 October 2026). Pulled on 7 December 2026. The sea level record used is a 2022 NOAA Climate.gov record, via Our World in Data, and it ends in 2020, so 2021 to 2025 show no record.

## 8 December 2026: README for sharing

The README now links to the live page at openlab.rezaali.my and shows a screenshot. It has short sections on what the page shows, how to run it yourself and refresh the data, the project structure, data sources and licences, and a pointer to this changelog.

## 8 December 2026: tidier data date note

The data date notes at the top and in Sources now break by sentence, one idea per line, and each date stays on one line. No date or year is left alone at the end of a line. The wording is unchanged apart from splitting the sea level clause into its own short line, "Sea level record ends in 2020."

## 8 December 2026: planet view

A globe sits above the map inside a ring that is the whole 1.5 degree budget pot. The ring fills with world emissions up to the slider year. The label gives the remaining budget from 1 January 2027 (150 GtCO2 on the central estimate, 85 or 210 on the others) and how many years that is at the slider year's rate. The glow follows global temperature, the coastlines widen with sea level, and readouts show CO2 in the air, temperature and sea level, with "No record" for years without data. A note says the open sea level record ends in 2020. New series come from Our World in Data (NOAA, EPA, Met Office Hadley Centre HadCRUT5, NOAA Climate.gov). The data build, sources, licences and the data date note are extended to match.

## 8 December 2026: sharing link points to the public page

The page's sharing link now points to the public copy at openlab.rezaali.my instead of the private test site.

## 7 December 2026: data dates on the page

The page now states when the data was last updated and when it will next be refreshed.

## 6 December 2026: tighter first mobile screen

Stats sit on two columns, empty note space is dropped, and type and padding are tighter, so more of the map is in view.

## 6 December 2026: cache-bust page assets

A query string is added to the stylesheet and script links so cached copies of the page pick up the mobile layout fix.

## 6 December 2026: mobile layout so the map is visible

On narrow screens the year slider sits in the flow above the map instead of sticking over it, the first screen is tighter, and budget figures keep Gt on the same line. Desktop is unchanged.

## 6 December 2026: renamed to Carbon Count

The public name of the 1.5 degree fair-share page is now Carbon Count. The source folder is unchanged.

## 5 December 2026: generic deploy example paths

Host-specific paths in the example deploy script were replaced with generic placeholders.

## 5 December 2026: first version

First version of the page, then titled The Carbon Budget: an equal per person slice of the 1.5 degree carbon budget, set against what each country has actually emitted.
