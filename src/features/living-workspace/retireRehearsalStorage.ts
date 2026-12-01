/** Delete only the retired review key. Its human-entered contents are never read. */
export function retireRehearsalStorage(): void {
  try {
    window.sessionStorage.removeItem('securepay-gate3-human-journeys-preview-v1');
  } catch { /* The review works without browser storage permissions. */ }
}
