import { Time, timeFromHMS } from '../timetable/time.js';

export type GtfsDate = number;
export type GtfsTime = string;

export const toGtfsDate = (date: Date): GtfsDate => {
  return (
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  );
};

/**
 * Converts a time string in the format 'HH:mm:ss' to a Time object
 * (number of seconds since midnight).
 *
 * This method splits the input time string into hours, minutes, and seconds,
 * and then calculates the total number of seconds.
 *
 * @param time - A string representing the time in 'HH:mm:ss' format.
 * @returns The GTFS time as the number of seconds since midnight.
 * @throws An error if the input time string is not in the correct format.
 */
export const toTime = (time: GtfsTime): Time => {
  const splits = time.split(':');
  if (!splits[0] || !splits[1] || !splits[2]) {
    throw new Error(`Invalid time ${time}.`);
  }
  return timeFromHMS(
    parseInt(splits[0]),
    parseInt(splits[1]),
    parseInt(splits[2]),
  );
};

/** Formats a local calendar date for CLI input. */
export const formatLocalDate = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

/** Parses a calendar date without interpreting it as UTC. */
export const parseLocalDate = (value: string): Date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Expected a valid date in YYYY-MM-DD format.');
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year as number, (month as number) - 1, day);
  date.setHours(0, 0, 0, 0);
  if (formatLocalDate(date) !== value) {
    throw new Error('Expected a valid date in YYYY-MM-DD format.');
  }
  return date;
};
