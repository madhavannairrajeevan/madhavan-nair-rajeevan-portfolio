const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Formats an ISO date, YYYY-MM-DD, Month YYYY, or YYYY string as "DD Month YYYY"
 * (falling back cleanly to "Month YYYY" or "YYYY" when day/month is absent).
 */
export function formatDisplayDate(input?: string | number | null): string {
  if (input === null || input === undefined) return '';
  const raw = String(input).trim();
  if (!raw) return '';

  if (/^\d{4}$/.test(raw)) {
    return raw;
  }

  // Matches YYYY-MM-DD or YYYY-MM-DDTHH:mm...
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthNum = Number(isoMatch[2]);
    const dayNum = Number(isoMatch[3]);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${String(dayNum).padStart(2, '0')} ${MONTHS[monthNum - 1]} ${year}`;
    }
  }

  // Matches YYYY-MM
  const ymMatch = raw.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const monthNum = Number(ymMatch[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return `${MONTHS[monthNum - 1]} ${ymMatch[1]}`;
    }
  }

  // Matches "DD Mon YYYY" or "D Month YYYY"
  const dmyMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dmyMatch) {
    const idx = MONTH_INDEX[dmyMatch[2].toLowerCase()];
    if (idx !== undefined) {
      return `${String(Number(dmyMatch[1])).padStart(2, '0')} ${MONTHS[idx]} ${dmyMatch[3]}`;
    }
  }

  // Matches "Mon YYYY" or "Month YYYY"
  const myMatch = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (myMatch) {
    const idx = MONTH_INDEX[myMatch[1].toLowerCase()];
    if (idx !== undefined) {
      return `${MONTHS[idx]} ${myMatch[2]}`;
    }
  }

  return raw;
}
