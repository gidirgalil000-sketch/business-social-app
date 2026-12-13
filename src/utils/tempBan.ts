import type { UserProfile } from '../types/app';

export const DEFAULT_TEMP_BAN_REASON =
  'مخالفة قواعد الدردشة الخاصة أو الغرف الصوتية';

export function isUserTempChatBanned(
  user: Pick<UserProfile, 'chatBanUntilMs'> | null | undefined,
  nowMs: number = Date.now(),
  isAdmin: boolean = false
): boolean {
  if (isAdmin || !user) return false;
  return (
    typeof user.chatBanUntilMs === 'number' &&
    Number.isFinite(user.chatBanUntilMs) &&
    user.chatBanUntilMs > nowMs
  );
}

export function formatRemainingHoursMinutes(
  untilMs: number,
  nowMs: number = Date.now()
): { hours: number; minutes: number; totalMinutes: number; label: string } {
  const diffMs = Math.max(0, untilMs - nowMs);
  if (diffMs <= 0) {
    return {
      hours: 0,
      minutes: 0,
      totalMinutes: 0,
      label: '0 ساعة و 0 دقيقة',
    };
  }
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return {
    hours,
    minutes,
    totalMinutes,
    label: `${hours} ساعة و ${minutes} دقيقة`,
  };
}
