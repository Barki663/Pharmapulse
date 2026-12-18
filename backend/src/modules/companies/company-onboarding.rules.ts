/** Domain rules for onboarding. Persistence and privileged HTTP handlers are added
 * only behind the authentication/authorization layer. */
export type ApplicationDecision = 'APPROVED' | 'REJECTED' | 'NEEDS_INFORMATION';

export function validateTrialWindow(startsAt: Date, endsAt: Date): void {
  if (!(endsAt > startsAt)) throw new Error('Trial end must be after trial start');
}

export function nextSubscriptionStart(
  existingEnd: Date | null,
  paymentApprovedAt: Date,
): Date {
  // Early renewal starts after the current paid period, never immediately.
  return existingEnd && existingEnd > paymentApprovedAt
    ? existingEnd
    : paymentApprovedAt;
}

export function packageEnd(start: Date, months: 3 | 6 | 12): Date {
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  return end;
}
