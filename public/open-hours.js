const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const campusTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Pacific/Honolulu', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
});

// Interpret the catalog's regular weekly hours. Variable or partial schedules stay unknown.
export function openingStatus(hours, now = new Date()) {
  if (!hours) return { open: false, label: 'Hours unknown' };
  const periods = [];
  for (const entry of hours.split(' · ')) {
    if (/^Closed /i.test(entry)) continue;
    const match = entry.match(/^(?:(?:Breakfast|Lunch|Brunch|Dinner) )?(Daily|Sun|Mon|Tue|Wed|Thu|Fri|Sat)(?: (to|and) (Sun|Mon|Tue|Wed|Thu|Fri|Sat))? (\d{1,2})(?::(\d{2}))?(?: (am|pm))? to (\d{1,2})(?::(\d{2}))? (am|pm)$/i);
    if (!match) return { open: false, label: 'Check hours' };
    const [, first, connector, last, startHour, startMinute, startPeriod, endHour, endMinute, endPeriod] = match;
    const startMinutes = Number(startMinute ?? 0);
    const endMinutes = Number(endMinute ?? 0);
    if (![startHour, endHour].every(hour => Number(hour) >= 1 && Number(hour) <= 12)
      || startMinutes >= 60 || endMinutes >= 60) return { open: false, label: 'Check hours' };

    const time = (hour, minute, period) => (Number(hour) % 12 + (period.toLowerCase() === 'pm' ? 12 : 0)) * 60 + minute;
    const end = time(endHour, endMinutes, endPeriod);
    let start = time(startHour, startMinutes, startPeriod ?? endPeriod);
    if (!startPeriod && start >= end) start = (start + 720) % 1440;
    if (start >= end) return { open: false, label: 'Check hours' };

    const firstDay = days.findIndex(day => day.toLowerCase() === first.toLowerCase());
    const lastDay = days.findIndex(day => day.toLowerCase() === last?.toLowerCase());
    const weekdays = firstDay === -1 ? days : days.filter((_, index) => {
      if (connector?.toLowerCase() !== 'to') return index === firstDay || index === lastDay;
      return (index - firstDay + 7) % 7 <= (lastDay - firstDay + 7) % 7;
    });
    periods.push({ weekdays, start, end, closing: `${endHour}${endMinute ? `:${endMinute}` : ''} ${endPeriod.toUpperCase()}` });
  }

  if (!periods.length) return { open: false, label: 'Check hours' };
  const parts = Object.fromEntries(campusTime.formatToParts(now).map(({ type, value }) => [type, value]));
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  const current = periods.filter(period => period.weekdays.includes(parts.weekday) && minute >= period.start && minute < period.end)
    .sort((a, b) => b.end - a.end)[0];
  return current
    ? { open: true, label: `Open until ${current.closing}` }
    : { open: false, label: 'Closed' };
}

export function formatHours(hours) {
  if (!hours) return 'Hours unknown';
  return hours.split(' · ').map(entry => entry
    .replace(/\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat) to (Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/g, '$1–$2')
    .replace(/\b(\d{1,2}(?::\d{2})?(?: [ap]m)?) to (\d{1,2}(?::\d{2})? [ap]m)\b/gi, '$1–$2')
    .replace(/\b[ap]m\b/gi, period => period.toUpperCase()),
  ).join(' · ');
}
