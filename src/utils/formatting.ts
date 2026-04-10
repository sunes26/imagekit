/**
 * Format byte count into a human-readable string.
 * Examples: "2.3 MB", "450 KB", "12 B"
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB'] as const;
  let unitIndex = 0;
  let size = bytes;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  if (unitIndex === 0) return `${Math.round(size)} B`;
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * Format a timestamp into a relative Korean time string.
 * Examples: "방금 전", "3분 전", "1시간 전", "2일 전"
 */
export function formatTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  const diffWeek = Math.floor(diffDay / 7);
  const diffMonth = Math.floor(diffDay / 30);

  if (diffSec < 60) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  if (diffHour < 24) return `${diffHour}시간 전`;
  if (diffDay < 7) return `${diffDay}일 전`;
  if (diffWeek < 4) return `${diffWeek}주 전`;
  return `${diffMonth}개월 전`;
}

/**
 * Format a duration in milliseconds to a Korean approximate string.
 * Examples: "약 1초", "약 3초", "약 1분"
 */
export function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);

  if (sec < 1) return '1초 미만';
  if (sec < 60) return `약 ${sec}초`;

  const min = Math.round(sec / 60);
  return `약 ${min}분`;
}
