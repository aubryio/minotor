import assert from 'node:assert';
import { Readable } from 'node:stream';
import { describe, it } from 'node:test';

import { RouteTypes } from '../../timetable/timetable.js';
import { extendedGtfsProfile } from '../profiles/extended.js';
import { parseRoutes } from '../routes.js';

describe('GTFS routes parser', () => {
  it('retains local trains and S-trains in a mixed Danish feed', async () => {
    const stream = Readable.from([
      'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type\n' +
        '24488_2,316,910,,,2\n' +
        '16448_109,318,A,,,109\n' +
        '16452_109,318,E,,,109\n' +
        'unsupported,318,Unknown,,,9999\n',
    ]);

    const routes = await parseRoutes(stream, extendedGtfsProfile);

    assert.deepStrictEqual(
      [...routes],
      [
        ['24488_2', { name: '910', type: RouteTypes.RAIL }],
        ['16448_109', { name: 'A', type: RouteTypes.RAIL }],
        ['16452_109', { name: 'E', type: RouteTypes.RAIL }],
      ],
    );
  });

  describe('parsing a well formed stream', () => {
    it('should find valid routes present in the source', async () => {
      const mockedStream = new Readable();
      mockedStream.push(
        'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type\n',
      );
      mockedStream.push('"routeA","agencyA","B1","BUS 1","A bus","3"\n');
      mockedStream.push('"routeB","agencyB","T1","TRAM 1","A tram","0"\n');
      mockedStream.push(null);

      const routes = await parseRoutes(mockedStream);
      assert.deepEqual(
        routes,
        new Map([
          [
            'routeA',
            {
              type: RouteTypes.BUS,
              name: 'B1',
            },
          ],
          [
            'routeB',
            {
              type: RouteTypes.TRAM,
              name: 'T1',
            },
          ],
        ]),
      );
    });
    it('should ignore routes with invalid route type', async () => {
      const mockedStream = new Readable();
      mockedStream.push(
        'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type\n',
      );
      mockedStream.push('"routeA","agencyA","B1","BUS 1","A bus","3"\n');
      mockedStream.push('"routeB","agencyB","T1","TRAM 1","A tram","8"\n');
      mockedStream.push(null);

      const routes = await parseRoutes(mockedStream);
      assert.deepEqual(
        routes,
        new Map([
          [
            'routeA',
            {
              type: RouteTypes.BUS,
              name: 'B1',
            },
          ],
        ]),
      );
    });
  });
});
