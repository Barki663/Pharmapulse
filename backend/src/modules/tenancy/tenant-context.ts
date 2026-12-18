/**
 * Tenant context is derived from a verified access-token membership claim.
 * Never accept a tenant/company id from request body or an untrusted header.
 */
export interface AuthenticatedPrincipal {
  sub: string;
  platformRole?: 'SUPER_ADMIN' | 'SUPPORT_STAFF';
  companyId?: string;
  membershipRole?: 'COMPANY_ADMIN' | 'RSM' | 'ASM' | 'MR';
  permissions?: string[];
}

export function requireCompanyContext(principal: AuthenticatedPrincipal): string {
  if (!principal.companyId || !principal.membershipRole) {
    throw new Error('A verified company membership is required');
  }
  return principal.companyId;
}

export function canAccessCompany(
  principal: AuthenticatedPrincipal,
  requestedCompanyId: string,
): boolean {
  if (principal.platformRole === 'SUPER_ADMIN') return true;
  return principal.companyId === requestedCompanyId;
}
