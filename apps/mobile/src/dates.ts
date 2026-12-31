/** The city in a time zone's name: 'America/New_York' is 'New York'. */
export function cityOf(timezone: string): string {
  return (timezone.split('/').pop() ?? timezone).replaceAll('_', ' ');
}
