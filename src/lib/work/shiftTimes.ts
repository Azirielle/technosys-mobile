// shiftTimes: which day's shift of a job to show and when it starts and ends. A shift whose end time is at or before
// its start time ends the next morning (night shift rule, 3 Dec 2026; same as the admin's components/jobs/shifts.ts),
// so last night's shift still shows after midnight until it ends.
type Times = { start_date: string; end_date: string; start_time: string; end_time: string };

const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const at = (d: string, t: string) => Date.parse(`${d}T${t.slice(0, 8)}+08:00`);

export const crossesMidnight = (j: Times) => j.end_time.slice(0, 5) <= j.start_time.slice(0, 5);

export function shiftTimes(j: Times, today: string, nowMs = Date.now()) {
  const crosses = crossesMidnight(j), prev = addDay(today, -1);
  let day = j.start_date <= today && today <= j.end_date ? today : j.start_date;
  if (crosses && j.start_date <= prev && prev <= j.end_date && nowMs < at(today, j.end_time)) day = prev; // still on last night's shift
  return {
    day,
    start_time: new Date(at(day, j.start_time)).toISOString(),
    end_time: new Date(at(crosses ? addDay(day, 1) : day, j.end_time)).toISOString(),
    lastDay: crosses ? addDay(j.end_date, 1) : j.end_date, // the job is still "live" on this day
  };
}
