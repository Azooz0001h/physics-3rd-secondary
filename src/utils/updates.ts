import type { Update } from '../data/updates.ts'

export function sortUpdates(list: Update[]): Update[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date))
}

export function isRecent(dateStr: string, now: Date, days = 14): boolean {
  const day = new Date(dateStr + 'T00:00:00')
  return (now.getTime() - day.getTime()) / 86400000 <= days
}
