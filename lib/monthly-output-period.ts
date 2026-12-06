const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;

export function getEastAfricaPeriod(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month) };
}

export function isMonthlyOutputPeriodOpen(year: number, month: number, now = new Date()) {
  const current = getEastAfricaPeriod(now);
  if (year !== current.year || month !== current.month) return false;

  // Nairobi is UTC+3. The next month starts at 00:00 EAT, which is 21:00 UTC
  // on the last day of the current month.
  const closesAt = Date.UTC(year, month, 1) - EAT_OFFSET_MS;
  return now.getTime() < closesAt;
}

export function eastAfricaMonthDeadline(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1) - EAT_OFFSET_MS).toISOString();
}
