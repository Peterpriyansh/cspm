/** Lower-case plural for filter labels: Severity -> severities, Status -> statuses, Region -> regions. */
export function plural(label: string) {
  const w = label.toLowerCase()
  return w.endsWith('y') ? `${w.slice(0, -1)}ies` : w.endsWith('s') ? `${w}es` : `${w}s`
}
