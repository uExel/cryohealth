/** An alert is cleared when its `status` says so. `status` may be missing when an older
 *  API response doesn't send it, in which case the alert is treated as active. */
export function isClearedAlert(status?: string | null): boolean {
  return status === "cleared";
}
