import {
  Archive,
  GraduationCap,
  ShieldCheck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { BadgeTone } from '../../../shared/ui';
import type { UserRole } from '../api/authApi';

export type ManagedAccountRole =
  'student' | 'organization' | 'sarpras' | 'arsip' | 'super_admin';

export interface AccountRoleOption {
  role: ManagedAccountRole;
  label: string;
  shortLabel: string;
  badgeTone: BadgeTone;
  Icon: LucideIcon;
  description: string;
  requirement: string;
}

export const ACCOUNT_ROLE_OPTIONS: readonly AccountRoleOption[] = [
  {
    role: 'student',
    label: 'PJ Mata Kuliah',
    shortLabel: 'PJ Matkul',
    badgeTone: 'primary',
    Icon: GraduationCap,
    description:
      'Perwakilan mahasiswa penanggung jawab mata kuliah untuk peminjaman ruang dan barang.',
    requirement:
      'Email domain universitas; nama & NIM diisi mandiri saat masuk pertama kali.',
  },
  {
    role: 'organization',
    label: 'Organisasi Mahasiswa (Ormawa)',
    shortLabel: 'Ormawa',
    badgeTone: 'secondary',
    Icon: Users,
    description: 'Akun resmi BEM, himpunan, atau UKM dengan profil organisasi.',
    requirement:
      'Wajib kode & nama organisasi; foto/logo profil diisi pemilik akun.',
  },
  {
    role: 'sarpras',
    label: 'Petugas Sarpras',
    shortLabel: 'Sarpras',
    badgeTone: 'accent',
    Icon: Wrench,
    description:
      'Staf pengelola fasilitas, inventaris barang, dan pemantauan peminjaman.',
    requirement: 'NIP bersifat opsional.',
  },
  {
    role: 'arsip',
    label: 'Bagian Arsip',
    shortLabel: 'Arsip',
    badgeTone: 'info',
    Icon: Archive,
    description:
      'Petugas verifikasi dokumen final kegiatan Ormawa dan pengelola arsip digital.',
    requirement: 'NIP bersifat opsional.',
  },
  {
    role: 'super_admin',
    label: 'Admin Utama',
    shortLabel: 'Admin Utama',
    badgeTone: 'danger',
    Icon: ShieldCheck,
    description:
      'Akses penuh untuk penjadwalan kuliah, data master, dan manajemen akun.',
    requirement: 'NIP bersifat opsional.',
  },
];

const ROLE_ALIAS_MAP: Partial<
  Record<NonNullable<UserRole>, ManagedAccountRole>
> = {
  pj_mata_kuliah: 'student',
  organisasi: 'organization',
  admin: 'super_admin',
};

export function getAccountRoleMeta(role: UserRole): AccountRoleOption {
  const normalized = role ? (ROLE_ALIAS_MAP[role] ?? role) : 'student';
  return (
    ACCOUNT_ROLE_OPTIONS.find((item) => item.role === normalized) ??
    ACCOUNT_ROLE_OPTIONS[0]!
  );
}
