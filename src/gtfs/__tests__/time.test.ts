import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  formatLocalDate,
  parseLocalDate,
  toGtfsDate,
  toTime,
} from '../time.js';

describe('Date converter', () => {
  it('should convert a valid date to GTFS format', () => {
    assert.equal(toGtfsDate(new Date('2007-01-10T12:00:00+00:00')), 20070110);
  });
});

describe('Time converter', () => {
  it('should convert a valid service time to numerical format', () => {
    assert.equal(toTime('10:23:00'), 623);
  });
  it('should convert a valid service time after midnight to numerical format', () => {
    assert.equal(toTime('25:13:00'), 1513);
  });
  it('should throw when trying to convert an invalid time', () => {
    assert.throws(() => toTime('2513:31'));
  });
});

describe('Local calendar dates', () => {
  it('preserves calendar dates across timezone and daylight-saving boundaries', () => {
    for (const value of [
      '2024-02-29',
      '2024-03-31',
      '2024-11-03',
      '2024-12-31',
      '2025-01-01',
      '0099-01-02',
    ]) {
      assert.equal(formatLocalDate(parseLocalDate(value)), value);
    }
    assert.equal(toGtfsDate(parseLocalDate('2024-02-29')), 20240229);
    assert.equal(parseLocalDate('2024-11-03').getDay(), 0);
    assert.equal(parseLocalDate('2024-11-04').getDay(), 1);
  });

  it('rejects malformed and impossible dates', () => {
    for (const value of [
      '2023-02-29',
      '2024-02-30',
      '2024-13-01',
      '2024-00-01',
      '2024-01-00',
      '2024-1-01',
      'invalid',
    ]) {
      assert.throws(() => parseLocalDate(value));
    }
  });

  it('formats the local calendar day near midnight', () => {
    const date = new Date(2024, 0, 1, 0, 1);
    assert.equal(formatLocalDate(date), '2024-01-01');
  });
});
