export type WorkspaceReviewPage = 'store' | 'human-journeys';

/** The named review build may open only the two existing, isolated review routes. */
export function workspaceReviewPage(hostname: string, hash: string, disconnected: boolean): WorkspaceReviewPage | null {
  const previewHost = hostname.endsWith('.vercel.app');
  const offlineLoopback = disconnected && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  if (!previewHost && !offlineLoopback) return null;
  const match = /^#\/preview\/living-workspace\/(store|human-journeys)\/?$/.exec(hash);
  if (match?.[1] === 'store') return 'store';
  if (match?.[1] === 'human-journeys') return 'human-journeys';
  return null;
}
