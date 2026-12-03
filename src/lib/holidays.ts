// Holidays (kept by HR on the admin): loaded once per app run, for the "Holiday work" / "Rest day work" tag on a job.
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Holidays = Map<string, string>; // 'YYYY-MM-DD' → name

let cache: Promise<Holidays> | null = null;
function loadHolidays(): Promise<Holidays> {
  cache ??= Promise.resolve(supabase.from('holidays').select('holiday_date, name').eq('is_active', true))
    .then(({ data }) => new Map((data ?? []).map((h) => [h.holiday_date, h.name] as [string, string])))
    .catch(() => { cache = null; return new Map<string, string>(); }); // offline: try again next time
  return cache;
}

export function useHolidays(): Holidays {
  const [holidays, setHolidays] = useState<Holidays>(new Map());
  useEffect(() => { let on = true; loadHolidays().then((h) => on && setHolidays(h)); return () => { on = false; }; }, []);
  return holidays;
}

const manilaDate = (iso: string) => new Date(Date.parse(iso) + 8 * 3600000).toISOString().slice(0, 10);

/**
 * The day a shift counts for: a night shift (9 h or more, past midnight) counts for the next day, like the admin's
 * components/jobs/shifts.ts. Returns that day and whether it's a night shift.
 */
export function dutyDay(startIso: string, endIso: string | null): { day: string; night: boolean } {
  const start = manilaDate(startIso);
  if (!endIso) return { day: start, night: false };
  const night = manilaDate(endIso) > start && Date.parse(endIso) - Date.parse(startIso) >= 9 * 3600000;
  return { day: night ? manilaDate(endIso) : start, night };
}

export const isSunday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
