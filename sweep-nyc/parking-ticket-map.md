---
layout: page
title: "NYC parking tickets, block by block"
breadcrumb: "Parking ticket map"
parent: "Sweep NYC"
parent_url: /sweep-nyc
description: "An interactive map of New York City parking tickets on 58,000 block sides: street cleaning, meters, hydrants, no standing and double parking, by neighborhood and season."
---

<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl.css">
<style>
  /* This page's column is wider than other articles', so the map has room and the text lines up with it. */
  .article { max-width: 58rem; }
  .tm { position: relative; margin: 1.5rem 0 1.75rem; background: #fff; border: 1px solid rgba(23,32,28,.12); border-radius: 16px; overflow: hidden; font-size: .95rem; line-height: 1.4; }
  /* The choices sit in the key itself, bottom left, as in the app. */
  /* Ticket type is a menu, to keep the key small; the seasons are few enough to show. */
  .tm-controls { display: flex; flex-direction: column; align-items: flex-start; gap: .4rem; margin-bottom: .4rem; }
  .tm-controls select { font: inherit; font-weight: 600; color: #17201c; padding: .2rem .35rem; border-radius: 8px; border: 1px solid rgba(23,32,28,.2); background: #fff; max-width: 100%; }
  .tm-controls > div { display: flex; }
  .tm-controls button { font: inherit; color: #17201c; padding: .2rem .55rem; border-radius: 999px; border: 1px solid rgba(23,32,28,.2); background: #fff; cursor: pointer; white-space: nowrap; }
  /* The seasons are a flat segmented control: a grey track with the chosen one filled. */
  .tm-controls > .tm-season { gap: 2px; padding: 2px; border-radius: 9px; background: rgba(23,32,28,.08); max-width: 100%; }
  .tm-season button { border: 0; border-radius: 7px; background: transparent; color: #5c6862; padding: .15rem .55rem; }
  .tm-season button[aria-pressed="true"] { background: #17201c; color: #fff; font-weight: 600; }
  .tm-season button:disabled { cursor: default; opacity: .45; }
  .tm-season button:disabled[aria-pressed="true"] { background: rgba(23,32,28,.35); }
  .tm-stage { position: relative; height: min(72vh, 680px); min-height: 420px; }
  .tm:fullscreen, .tm.tm-full { border-radius: 0; display: flex; flex-direction: column; }
  .tm:fullscreen .tm-stage, .tm.tm-full .tm-stage { flex: 1; height: auto; min-height: 0; }
  /* Where the browser has no full screen (iPhone), the map fills the window instead. */
  .tm.tm-full { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100vh; height: 100dvh; margin: 0; border: 0; z-index: 99999; }
  .tm.tm-full .tm-legend { bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
  html.tm-locked, html.tm-locked body { overflow: hidden; }
  .tm-map { position: absolute; inset: 0; }
  .tm-status { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1rem; text-align: center; background: rgba(247,248,246,.85); color: #5c6862; z-index: 3; }
  .tm-status[hidden], .tm-panel[hidden] { display: none; }
  .tm-legend { position: absolute; left: 10px; bottom: 10px; z-index: 2; background: rgba(255,255,255,.93); border-radius: 10px; padding: .45rem .6rem; box-shadow: 0 1px 5px rgba(0,0,0,.18); font-size: .8rem; max-width: min(calc(100% - 20px), 27rem); }
  .tm-legend-scale { white-space: nowrap; display: flex; align-items: center; gap: .35rem; margin: .25rem 0 .15rem; color: #5c6862; }
  .tm-legend-scale i { display: inline-block; width: 22px; height: 8px; border-radius: 2px; margin-right: -4px; }
  .tm-legend-scale i.tm-none { margin: 0 0 0 .5rem; width: 14px; }
  .tm-panel { position: absolute; z-index: 4; top: 10px; left: 10px; width: 280px; max-width: calc(100% - 64px); max-height: calc(100% - 20px); overflow-y: auto; background: #fff; border-radius: 14px; padding: .7rem .85rem .75rem; font-size: .88rem; box-shadow: 0 4px 18px rgba(0,0,0,.22); }
  #content .tm-panel h3, .tm-full .tm-panel h3 { font-size: 1.05rem; margin: 0 2rem .1rem 0; }
  #content .tm-panel h4, .tm-full .tm-panel h4 { font-size: .92rem; margin: .6rem 0 .3rem; }
  #content .tm-panel p, .tm-full .tm-panel p { margin: 0 0 .3rem; }
  #content .tm-panel p:last-child, .tm-full .tm-panel p:last-child { margin-bottom: 0; }
  .tm-where, .tm-note { color: #5c6862; font-size: .82rem; }
  .tm-rule span { display: inline-block; background: #b3261e; color: #fff; font-size: .72rem; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; padding: .1rem .4rem; border-radius: 5px; margin-right: .25rem; }
  .tm-summary { font-weight: 600; }
  .tm-year { color: #5c6862; display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
  .tm-more { font: inherit; font-size: .82rem; font-weight: 600; color: #fff; background: #0f7a4f; flex: 0 0 auto; border: 0; border-radius: 999px; padding: .15rem .6rem; cursor: pointer; }
  /* Each part of the panel is its own rounded box. */
  .tm-box { background: rgba(23,32,28,.055); border-radius: 10px; padding: .5rem .6rem; margin-top: .45rem; }
  #content .tm-box h4, .tm-full .tm-box h4 { margin: 0 0 .35rem; font-size: .72rem; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #5c6862; }
  .tm-box .tm-note { color: #17201c; font-size: .88rem; }
  .tm-summary i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: .4rem; }
  .tm-close { position: absolute; top: .45rem; right: .5rem; width: 32px; height: 32px; border: 0; border-radius: 50%; background: rgba(23,32,28,.07); font-size: 1.3rem; line-height: 1; color: #17201c; cursor: pointer; }
  .tm-bars { display: grid; grid-template-columns: auto 1fr auto; gap: .15rem .5rem; align-items: center; font-size: .82rem; }
  .tm-bar { display: contents; }
  .tm-bar.tm-dim > * { opacity: .4; }
  .tm-bar-track { height: 9px; }
  .tm-bar-track span { display: block; height: 100%; border-radius: 4px; }
  .tm-bar-value { text-align: right; font-variant-numeric: tabular-nums; }
  .tm-seasons { display: grid; grid-template-columns: repeat(4, 1fr); gap: .4rem; margin: 0; text-align: center; font-size: .78rem; line-height: 1.25; }
  .tm-seasons > div { display: flex; flex-direction: column; }
  .tm-seasons > div.tm-dim { opacity: .4; }
  .tm-seasons b { font-variant-numeric: tabular-nums; }
  .tm-seasons span { color: #5c6862; }
  .tm-column { height: 30px; display: flex; align-items: flex-end; margin-bottom: .15rem; }
  .tm-column span { display: block; width: 100%; border-radius: 3px 3px 0 0; }
  @media (max-width: 575.98px) {
    .tm { margin-left: -8px; margin-right: -8px; }
    .tm-stage { height: 70vh; }
    .tm .maplibregl-ctrl-top-left { max-width: calc(100% - 60px); }
  }
  #content td a[data-area], #content p a[data-area] { cursor: pointer; }
</style>

Every parking ticket New York City writes is public record. We matched the tickets written from <span class="tm-period">July 2025 to November 2026</span> to the curb they were written on, for the 58,000 block sides that have a street cleaning sign. This is the map inside [Sweep NYC](/sweep-nyc), our free street cleaning reminder app, put on one page.

Zoomed out, the map is shaded by the average for the blocks around each point. Zoom in, or click the map, to see each side of each block. Click a block for its numbers.

<div class="tm" id="ticket-map" data-src="/sweep-nyc/ticket-map/blocks.json?v=20261228-3">
<div class="tm-stage">
<div class="tm-map" role="application" aria-label="Map of parking tickets per block in New York City"></div>
<div class="tm-legend">
<div class="tm-controls">
<select class="tm-kind" aria-label="Which tickets the map shows"><option value="5">All tickets</option><option value="0">Street cleaning</option></select>
<div class="tm-season" role="group" aria-label="Season"><button type="button" value="0" aria-pressed="true">All year</button><button type="button" value="1" aria-pressed="false">Winter</button><button type="button" value="2" aria-pressed="false">Spring</button><button type="button" value="3" aria-pressed="false">Summer</button><button type="button" value="4" aria-pressed="false">Fall</button></div>
</div>
<div class="tm-legend-scale"><span>Fewer</span><i style="background:#2E9E4F"></i><i style="background:#9BC53D"></i><i style="background:#F5C518"></i><i style="background:#F58B1F"></i><i style="background:#D7261E;margin-right:0"></i><span>More</span><i class="tm-none" style="background:#8b949e"></i><span>No data</span></div>
</div>
<div class="tm-panel" hidden></div>
<div class="tm-status">Loading 58,000 block sides…</div>
</div>
</div>

The neighborhood names below are links: they move the map there.

## Where the tickets are

The blocks on the map get about 80,000 tickets a week between them, a little over 4 million a year. Street cleaning is the biggest share by far.

| Ticket type | Tickets a week | Share |
| --- | --- | --- |
| Street cleaning | 36,700 | 46% |
| Meters | 18,600 | 23% |
| No standing and bus stops | 13,100 | 16% |
| Fire hydrants | 7,300 | 9% |
| Double parking | 4,100 | 5% |

They are not spread evenly. The typical block side gets about one ticket every week and a half. The busiest tenth of block sides get more than half of all the tickets (52%), and the busiest 1% get 15%.

Manhattan is in a league of its own: a block side there gets three to four times the tickets of one in the other boroughs.

| Borough | Tickets a week per block side | Street cleaning | Meters | No standing | Hydrants | Double parking |
| --- | --- | --- | --- | --- | --- | --- |
| Manhattan | 4.6 | 36% | 28% | 21% | 8% | 7% |
| Queens | 1.4 | 44% | 32% | 14% | 8% | 2% |
| The Bronx | 1.3 | 48% | 18% | 13% | 12% | 9% |
| Brooklyn | 1.1 | 56% | 16% | 14% | 10% | 3% |

Staten Island has almost no street cleaning signs, so it is not on the map.

## The most and least ticketed neighborhoods

Tickets a week per block side, all types together, among the 115 neighborhoods with at least 150 block sides on the map:

| Most ticketed | A week | Least ticketed | A week |
| --- | --- | --- | --- |
| <a href="#ticket-map" data-area="Upper East Side-Yorkville">Upper East Side-Yorkville</a> | 8.5 | <a href="#ticket-map" data-area="Rockaway Beach-Arverne-Edgemere">Rockaway Beach-Arverne-Edgemere</a> | 0.25 |
| <a href="#ticket-map" data-area="East Village">East Village</a> | 7.2 | <a href="#ticket-map" data-area="East New York-New Lots">East New York-New Lots</a> | 0.28 |
| <a href="#ticket-map" data-area="Upper East Side-Carnegie Hill">Upper East Side-Carnegie Hill</a> | 6.8 | <a href="#ticket-map" data-area="East New York (North)">East New York (North)</a> | 0.30 |
| <a href="#ticket-map" data-area="Upper West Side (Central)">Upper West Side (Central)</a> | 6.6 | <a href="#ticket-map" data-area="Canarsie">Canarsie</a> | 0.37 |
| <a href="#ticket-map" data-area="West Village">West Village</a> | 5.6 | <a href="#ticket-map" data-area="East Flatbush-Farragut">East Flatbush-Farragut</a> | 0.42 |
| <a href="#ticket-map" data-area="Downtown Brooklyn-DUMBO-Boerum Hill">Downtown Brooklyn-DUMBO-Boerum Hill</a> | 4.2 | <a href="#ticket-map" data-area="Far Rockaway-Bayswater">Far Rockaway-Bayswater</a> | 0.43 |
| <a href="#ticket-map" data-area="Flushing-Willets Point">Flushing-Willets Point</a> | 4.0 | <a href="#ticket-map" data-area="Flatlands">Flatlands</a> | 0.45 |

A block side in Yorkville gets more tickets in two weeks than one in East New York gets in a year.

## Each neighborhood has its own ticket

The mix of tickets changes a lot from one neighborhood to the next. Choose a ticket type in the corner of the map to see each one on its own.

**Street cleaning.** The Upper East and Upper West Sides lead: about 4 street cleaning tickets a week per block side in <a href="#ticket-map" data-area="Upper East Side-Yorkville">Yorkville</a> and 3 on the <a href="#ticket-map" data-area="Upper West Side (Central)">central Upper West Side</a>. Outside Manhattan the standout is <a href="#ticket-map" data-area="Prospect Heights">Prospect Heights</a>, at 2.1 a week, where street cleaning is 79% of all the tickets written. In much of eastern Brooklyn street cleaning is also nearly the only ticket there is, but there are few of them.

**Meters.** Meter tickets cluster on shopping streets. They are 46% of the tickets in <a href="#ticket-map" data-area="Flushing-Willets Point">Flushing</a>, 45% on the <a href="#ticket-map" data-area="Lower East Side">Lower East Side</a> and in <a href="#ticket-map" data-area="Astoria (East)-Woodside (North)">eastern Astoria</a> (Steinway Street), and 39% in <a href="#ticket-map" data-area="Forest Hills">Forest Hills</a> (Austin Street). The block of 37th Avenue between Main and Prince Streets in Flushing gets about 5,600 meter tickets a year.

**No standing and bus stops.** These are 40% of the tickets in <a href="#ticket-map" data-area="Coney Island-Sea Gate">Coney Island</a> and 31% in <a href="#ticket-map" data-area="Downtown Brooklyn-DUMBO-Boerum Hill">Downtown Brooklyn</a>. Per block, the <a href="#ticket-map" data-area="East Village">East Village</a> gets the most.

**Fire hydrants.** Hydrant tickets are the most even across the city, and make up the biggest share in quieter residential areas: 23% in <a href="#ticket-map" data-area="Glendale">Glendale</a> and <a href="#ticket-map" data-area="Bedford Park">Bedford Park</a>, 21% in <a href="#ticket-map" data-area="Bath Beach">Bath Beach</a>.

**Double parking.** This is a Bronx and upper Manhattan ticket. It is 9% of tickets in the Bronx against 2% in Queens and 3% in Brooklyn, and 20% in <a href="#ticket-map" data-area="Inwood">Inwood</a>.

## Winter is half price

Choose a season in the corner of the map to see street cleaning tickets for that season alone.

| Season | Street cleaning tickets a week |
| --- | --- |
| Winter | 21,700 |
| Spring | 40,000 |
| Summer | 42,300 |
| Fall | 37,700 |

The winter in this data (December 2025 to February 2026) had about half the street cleaning tickets of the other seasons. That is mostly because street cleaning itself was called off: between holidays, snow and other suspensions, only 51% of the posted weekday cleaning days went ahead that winter, against 95% in summer.

## Agents come early

Most street cleaning windows are 90 minutes long, and most tickets are written near the start. On the typical block, half of the tickets are written within 27 minutes of the window opening and 90% within 53 minutes.

It varies by neighborhood. In the <a href="#ticket-map" data-area="West Village">West Village</a>, <a href="#ticket-map" data-area="Sunnyside">Sunnyside</a> and <a href="#ticket-map" data-area="Richmond Hill">Richmond Hill</a> half the tickets are written in the first 16 or 17 minutes. In the South Bronx it takes much longer: about 40 minutes in <a href="#ticket-map" data-area="Morrisania">Morrisania</a>, <a href="#ticket-map" data-area="Mott Haven-Port Morris">Mott Haven</a> and <a href="#ticket-map" data-area="Longwood">Longwood</a>, and about an hour in <a href="#ticket-map" data-area="Hunts Point">Hunts Point</a>. Click a block on the map to see its own times.

## How the map is made

- **Sources.** Tickets are from the city's [Parking Violations Issued](https://data.cityofnewyork.us/browse?q=parking+violations+issued) records, signs from the Department of Transportation's parking sign list, and neighborhoods are the city's 2020 Neighborhood Tabulation Areas, all on [NYC Open Data](https://opendata.cityofnewyork.us/).
- **Which blocks.** Only block sides with a street cleaning sign are on the map. Blocks without one, which includes much of Midtown and almost all of Staten Island, are missing, and so are their tickets.
- **Street cleaning tickets** are matched to one side of the block, using the day and time on the sign. The other four types are counted per block and shared equally between its sides.
- **Grey lines** are block sides where the ticket records could not be matched to the block. Grey means no data, not no tickets.
- **Seasons** are only known for street cleaning tickets. The other types are all-year figures.
- **Colors** are five steps from fewer to more tickets. The steps are different for each ticket type, so compare colors within one type, not between types.

The map runs entirely in your browser from one data file. The code that builds the data is in the app's [source code](https://github.com/gxlabs/sweep-nyc-ios).

Sweep NYC shows the same map on your phone, and reminds you to move the car before street cleaning starts. [More about Sweep NYC](/sweep-nyc).

<p class="text-muted small">Unofficial, and not affiliated with the City of New York. Past tickets do not predict whether you will get one. The sign on the street always wins.</p>

<script src="https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl.js"></script>
<script src="/sweep-nyc/ticket-map/map.js?v=12"></script>
