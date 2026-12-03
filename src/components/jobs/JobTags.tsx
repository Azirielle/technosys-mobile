// The small tags under a job's name: work type, priority (VIP squeeze-in = Urgent job), night shift, holiday or Sunday
// work (counted as holiday hours in the DTR), and the latest office change.
import React from 'react';
import { View } from 'react-native';
import { useT } from '../../lib/i18n';
import type { Job, JobChange } from '../../lib/jobs';
import { StatusText } from '../../ui';
import WorkTag from './WorkTag';
import { changeBadge } from './jobWords';
import { dutyDay, isSunday, useHolidays } from '../../lib/holidays';

export default function JobTags({ job, change, done }: { job: Job; change?: JobChange; done?: boolean }) {
  const t = useT();
  const badge = change ? changeBadge(change, t) : null;
  const holidays = useHolidays();
  const { day, night } = dutyDay(job.start_time, job.end_time);
  const holiday = holidays.get(day);
  const dayName = new Date(`${day}T00:00:00Z`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
      <WorkTag assignmentType={job.assignment_type} />
      {job.is_vip_hook ? <StatusText tone="error" label={t('jobs.vip')} />
        : !!job.priority && <StatusText tone={job.priority === 'high' ? 'pending' : 'info'} label={t(`jobs.priority.${job.priority}`)} />}
      {night && <StatusText tone="info" label={t('jobs.nightShift', { day: dayName })} />}
      {holiday ? <StatusText tone="info" label={t('jobs.holidayWork', { name: holiday })} />
        : isSunday(day) && <StatusText tone="info" label={t('jobs.restDayWork')} />}
      {badge && <StatusText tone={badge.tone} label={badge.label} />}
      {done && <StatusText tone="ok" label={t('jobs.statusDone')} />}
    </View>
  );
}
