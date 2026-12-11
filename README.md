# Minotor

![GitHub Workflow Status](https://github.com/aubryio/minotor/actions/workflows/minotor.yml/badge.svg?branch=main)

[Examples](#examples) · [Features](#features) · [Get started](#get-started) · [AI assistants](#ai-assistants) · [Development](#development) · [Debugging](#debugging) · [Support](#support-and-contact)

A lightweight and easy to use public transit router primarily targeting client-side usage for research, data visualization, dynamic web and mobile apps.

Unlike most transit planners out there, **minotor** can store all the transit data for a given day in memory on the client, allowing for fast runtime queries using only local data.
This is particularly useful for highly dynamic applications or complex visualizations for research purposes where the user needs to query the data in real-time.
Privacy-conscious applications where the user does not want to share their location data with a server can also benefit from this model.

The transit router and the stops index of **minotor** can run in the browser, on React Native or in a Node.js environment.
Transit data (GTFS) parsing runs on Node.js, and the resulting data is serialized as a protobuf binary that can be loaded by the router.

Minotor's routing algorithm is mostly based on RAPTOR. See [Round-Based Public Transit Routing, D. Delling et al. 2012](https://www.microsoft.com/en-us/research/wp-content/uploads/2012/01/raptor_alenex.pdf).

## Examples

### In-browser transit router

An example client-side transit router running in the browser with a web worker.

[Demo](https://www.minotor.dev/#router) | [Code](https://github.com/aubryio/minotor.dev/tree/main/app/examples/planner)

### Isochrone maps

An example implementation of dynamic isochrone maps using minotor in the browser.

[Demo](https://www.minotor.dev/#isochrones) | [Code](https://github.com/aubryio/minotor.dev/tree/main/app/examples/isochrones)

A more complete isochrone map showcase can be found on [isochrone.ch](https://isochrone.ch).

## Features

- GTFS feed parsing (standard and extended)
- Virtual transfer generation — add missing walking transfers between nearby stops
- Geographic and textual stop search
- **Point queries** — earliest-arrival journey from an origin to a destination at a given time
- **Range queries** — all Pareto-optimal journeys within a departure-time window
- Isochrone computation — earliest arrival times / fastest routes to every reachable stop

### Tested GTFS feeds

| Feed                                                                                       | Profile               | Parsing time | Timetable size for a day (compressed) |
| ------------------------------------------------------------------------------------------ | --------------------- | ------------ | ------------------------------------- |
| [Swiss GTFS feed](https://data.opentransportdata.swiss/en/dataset/timetable-2026-gtfs2020) | `extendedGtfsProfile` | ~2 minutes   | 20 MB (5 MB)                          |
| [Danish Rejseplanen GTFS feed](https://labs.rejseplanen.dk/)                               | `extendedGtfsProfile` | ~1 minute    | 7 MB (1.8 MB)                         |

## Get started

### Installation

`npm i minotor`

Download a GTFS feed from your transit provider and choose a service date it covers.

### TypeScript API

#### GTFS feed parsing (Node.js only)

```ts
import { GtfsParser, extendedGtfsProfile } from 'minotor/parser';

const parser = new GtfsParser('gtfs-feed.zip', extendedGtfsProfile);
const timetable = await parser.parseTimetable(new Date());
const stopsIndex = await parser.parseStops();
```

Parsing can take a few minutes for large feeds. Times and durations use whole minutes; departure and arrival times are measured from midnight on the timetable's service day.

##### Virtual transfers

Add missing walking connections between nearby stops with `StraightLineTransferGenerator`, which estimates walking time from straight-line distance:

```ts
import {
  GtfsParser,
  StraightLineTransferGenerator,
  extendedGtfsProfile,
} from 'minotor/parser';

const parser = new GtfsParser(
  'gtfs-feed.zip',
  extendedGtfsProfile,
  new StraightLineTransferGenerator({ maxDistanceMeters: 500 }),
);

const timetable = await parser.parseTimetable(new Date());
```

See [`src/transfers/README.md`](src/transfers/README.md) for the tuning options and how to plug in a custom generator (e.g. an external pedestrian routing engine).

#### Save and load data

Serialize both objects to save or serve as binary files. Load matching assets generated together with the same Minotor version:

```ts
import { StopsIndex, Timetable } from 'minotor';

const timetableData = timetable.serialize();
const stopsData = stopsIndex.serialize();

// After reading or fetching the binary files as Uint8Array:
const loadedTimetable = Timetable.fromData(timetableData);
const loadedStopsIndex = StopsIndex.fromData(stopsData);
```

Routing and stop search can then run locally in the browser, React Native or Node.js.

#### Stop search (browser or Node.js)

```ts
// Text search (supports partial names and accents)
const results = stopsIndex.findStopsByName('Fribourg');

// Lookup by source ID from the GTFS feed
const platform = stopsIndex.findStopBySourceStopId('8504100:0:2');

// Nearest stops within 500 m
const nearby = stopsIndex.findStopsByLocation(46.803, 7.151, 5, 0.5);
```

#### Point query (browser or Node.js)

Find the earliest-arrival journey departing at a specific time:

```ts
import { Query, Router } from 'minotor';

const router = new Router(timetable, stopsIndex);

const [origin] = stopsIndex.findStopsByName('Fribourg/Freiburg');
const [destination] = stopsIndex.findStopsByName('Moléson-sur-Gruyères');
if (!origin || !destination) {
  throw new Error('Origin or destination not found in this feed');
}

const result = router.route(
  new Query.Builder()
    .from(origin.id)
    .to(destination.id)
    .departureTime(8 * 60 + 30) // 08:30 in minutes from midnight
    .maxTransfers(3)
    .build(),
);

const route = result.bestRoute(); // Route | undefined

// Inspect arrival without reconstructing a route; undefined if unreachable.
const arrival = result.arrivalAt(destination.id);
```

#### Range query (browser or Node.js)

Using the router and stops above, compare journeys within an inclusive departure window. A journey is dominated if another departs no earlier and arrives no later, with at least one strict improvement; this does not list every scheduled departure.

```ts
import { RangeQuery } from 'minotor';

const rangeResult = router.rangeRoute(
  new RangeQuery.Builder()
    .from(origin.id)
    .to(destination.id)
    .departureTime(8 * 60) // window start: 08:00
    .lastDepartureTime(10 * 60) // window end:   10:00
    .rangeOptions({ optimizeBeyondLatestDeparture: false })
    .maxTransfers(3)
    .build(),
);

console.log(rangeResult.size); // number of Pareto-optimal journeys

// Iterate runs latest-departure-first
for (const { departureTime, result } of rangeResult) {
  const route = result.bestRoute();
}

// Or pick a specific journey
const earliest = rangeResult.bestRoute(); // earliest arrival
const latest = rangeResult.latestDepartureRoute(); // latest possible departure
const fastest = rangeResult.fastestRoute(); // shortest travel duration
const all = rangeResult.routes(); // lazy iterator, earliest-departure-first
```

The route-selection methods return `undefined` if no journey is found. Setting `optimizeBeyondLatestDeparture: false` keeps the window strict; the default allows later departures to suppress dominated journeys within it.

#### Query options

These builder methods apply to both query types unless marked range only. Times are minutes from service-day midnight; durations are minutes.

| Method                                            | Default            | Purpose                                                                        |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------ |
| `from(stop)`                                      | Required           | Origin's internal stop ID                                                      |
| `to(stops)`                                       | Empty set          | Destination ID or set of IDs; omit for network reachability                    |
| `departureTime(time)`                             | Required           | Departure time or inclusive window start                                       |
| `lastDepartureTime(time)`                         | Required for range | Inclusive window end (range only)                                              |
| `maxTransfers(count)`                             | `5`                | Maximum number of vehicle changes                                              |
| `minTransferTime(duration)`                       | `2`                | Fallback transfer time when unspecified by the feed                            |
| `maxDuration(duration)`                           | Unlimited          | Total duration, including walking and waiting                                  |
| `maxInitialWaitingTime(duration)`                 | Unlimited          | Wait at first boarding; overridden by range queries                            |
| `transportModes(modes)`                           | All modes          | Set of allowed `RouteTypes` values                                             |
| `rangeOptions({ optimizeBeyondLatestDeparture })` | `true`             | Allow departures beyond the window to suppress dominated journeys (range only) |

#### Reachability

Omit `.to()` to explore the whole network: destination queries can prune results for other stops.

```ts
const networkResult = router.rangeRoute(
  new RangeQuery.Builder()
    .from(origin.id)
    .departureTime(8 * 60)
    .lastDepartureTime(10 * 60)
    .maxDuration(60)
    .rangeOptions({ optimizeBeyondLatestDeparture: false })
    .build(),
);

const arrivals = [...networkResult.arrivals()]; // stop, arrival, legNumber
const durations = [...networkResult.shortestDurations()]; // also includes duration
const routeToDestination = networkResult.bestRoute(destination.id);
```

For a fixed departure, use `Query` and `router.route()` without `lastDepartureTime` or `rangeOptions`, then read `arrivals()`. Without destinations, route selection needs an explicit target. See the [full guide](https://www.minotor.dev/#reachability) for more examples.

### AI assistants

[minotor-mcp](https://github.com/aubryio/minotor-mcp) brings Minotor's local journey planning and reachability analysis to AI assistants. See its [quick start](https://github.com/aubryio/minotor-mcp#quick-start) for installation and client setup.

## Development

### Requirements

[Node.js](https://nodejs.org) 24.15 or later, npm 11.5.2 or later, and `protoc`:

Ubuntu: `apt install -y protobuf-compiler` |
Fedora: `dnf install -y protobuf-compiler` |
macOS: `brew install protobuf`

### Debugging

#### CLI usage

The CLI is intended for debugging; use the TypeScript API for application integrations. Install it with `npm i -g minotor`.

Parse a service day and load the resulting files in the REPL:

```sh
minotor parse-gtfs gtfs-feed.zip -d 2026-11-23 -t timetable.bin -s stops.bin -p extended
minotor repl -t timetable.bin -s stops.bin
```

Choose a date covered by your feed. `--date` uses a local calendar date in `YYYY-MM-DD` format and defaults to today. Add `--virtual-transfers-radius 1000` to connect nearby stops within 1 km.

Search stops:

`minotor> .find moleson`

Query a route:

`minotor> .route from fribourg to moleson at 08:00`

Run `minotor parse-gtfs -h` and `minotor repl -h` for all available options.

The REPL (`minotor repl`) exposes several inspection tools.

#### Inspect a stop

`minotor> .inspect stop <id|sourceId|name>`

#### Inspect a route

`minotor> .inspect route <id>`

#### Plot the routing graph

Requires [Graphviz](https://graphviz.org):

Ubuntu: `apt install -y graphviz` |
Fedora: `dnf install -y graphviz` |
macOS: `brew install graphviz`

```
minotor> .plot from <station> to <station> at <HH:mm> [with <N> transfers] [to <graph.dot>]
dot -Ksfdp -Tsvg graph.dot -o graph.svg
```

### Scripts

| Script          | Description                                   |
| --------------- | --------------------------------------------- |
| `build`         | Compile to `dist/`                            |
| `clean`         | Remove `dist/`, `build/` and `coverage/`      |
| `test`          | Run unit tests                                |
| `test:coverage` | Unit tests with coverage                      |
| `e2e`           | End-to-end tests against real Swiss GTFS data |
| `perf`          | Performance benchmark (not in CI)             |
| `lint`          | ESLint with auto-fix                          |
| `format`        | Prettier with auto-fix                        |
| `spell:check`   | Spell checker                                 |

Releases are automatically published to npm on merge to `main` (stable) or `beta` (pre-release).

## Support and contact

For bug reports and feature requests, use [GitHub issues](https://github.com/aubryio/minotor/issues). For custom development, consulting or integrations, [get in touch](https://aubry.io/).

If you find Minotor useful, you can [support its development on Ko-fi](https://ko-fi.com/4ubry).
