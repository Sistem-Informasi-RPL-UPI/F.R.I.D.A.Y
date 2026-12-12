import type { AuthUser } from '../../auth';

export interface ResolvedOrgProfileIdentity {
  organizationName: string;
  organizationCode: string;
  faculty: string | null;
  picName: string;
  picPhone: string;
  contactEmail: string;
  logoUrl: string | null;
  isCompleteForBooking: boolean;
}

export function resolveOrgProfileIdentity(
  user: AuthUser,
): ResolvedOrgProfileIdentity {
  const organizationName = user.organization?.name?.trim() || user.name.trim();
  const organizationCode =
    user.organization?.code?.trim() || user.nim_nip?.trim() || 'ORMAWA';
  const picName = user.name.trim();
  const picPhone =
    user.phone?.trim() || user.organization?.contact_phone?.trim() || '';
  const contactEmail =
    user.organization?.contact_email?.trim() || user.email.trim();
  const logoUrl = user.organization?.logo_url ?? user.avatar_url ?? null;

  return {
    organizationName,
    organizationCode,
    faculty: user.organization?.faculty?.trim() || null,
    picName,
    picPhone,
    contactEmail,
    logoUrl,
    isCompleteForBooking: Boolean(
      organizationName && picName && picPhone.length >= 8,
    ),
  };
}
