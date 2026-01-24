/**
 * Formats a date object to Google Calendar's required format: YYYYMMDDTHHmmssZ
 */
export const formatGoogleCalendarDateTime = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const seconds = String(date.getUTCSeconds()).padStart(2, '0');
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
};

interface CalendarEvent {
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
}

/**
 * Generates a Google Calendar 'Add to Calendar' URL
 */
export const generateGoogleCalendarLink = ({ title, description, startTime, endTime }: CalendarEvent): string => {
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.append('action', 'TEMPLATE');
  url.searchParams.append('text', title);
  url.searchParams.append('dates', `${formatGoogleCalendarDateTime(startTime)}/${formatGoogleCalendarDateTime(endTime)}`);
  if (description) {
    url.searchParams.append('details', description);
  }
  return url.toString();
};

/**
 * Opens the Google Calendar link in a new tab
 */
export const openGoogleCalendar = (event: CalendarEvent) => {
  const url = generateGoogleCalendarLink(event);
  window.open(url, '_blank', 'noopener,noreferrer');
};
