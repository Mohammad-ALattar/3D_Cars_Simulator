/** Dashboard dates: the shop's local time is unknown, so dates are shown in UTC, labelled. */
const DATE_TIME = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export const formatDateTime = (d: Date) => `${DATE_TIME.format(d)} UTC`;
