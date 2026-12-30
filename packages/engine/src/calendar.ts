/** Game calendar: week 0 starts Monday 4 January 2027. 52-week years. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const START_YEAR = 2027;
/** Weeks a café, restaurant, hotel or building remembers: a year and a bit. With hundreds of them this is most of a saved game. */
export const PLACE_WEEKS = 60;

export function weekToDate(week: number): string {
  const year = START_YEAR + Math.floor(week / 52);
  const dayOfYear = (week % 52) * 7;
  const d = new Date(Date.UTC(year, 0, 4 + dayOfYear));
  return `${MONTHS[d.getUTCMonth()]} ${year}`;
}

export const quarterOf = (week: number) => Math.floor((week % 52) / 13) + 1;

/** Month index 0..11 for a game week. */
export function monthOf(week: number): number {
  const year = START_YEAR + Math.floor(week / 52);
  const d = new Date(Date.UTC(year, 0, 4 + (week % 52) * 7 + 3));
  return d.getUTCMonth();
}

/** Eating and drinking out grows over the years: about 2% more people on the street each year, up to 2×. */
export const marketGrowth = (week: number) => Math.min(2, Math.pow(1.02, Math.max(0, week) / 52));
