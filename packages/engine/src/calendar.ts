/** Game calendar: week 0 starts Monday 4 January 2027. 52-week years. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const START_YEAR = 2027;

export function weekToDate(week: number): string {
  const year = START_YEAR + Math.floor(week / 52);
  const dayOfYear = (week % 52) * 7;
  const d = new Date(Date.UTC(year, 0, 4 + dayOfYear));
  return `${MONTHS[d.getUTCMonth()]} ${year}`;
}

export const quarterOf = (week: number) => Math.floor((week % 52) / 13) + 1;
