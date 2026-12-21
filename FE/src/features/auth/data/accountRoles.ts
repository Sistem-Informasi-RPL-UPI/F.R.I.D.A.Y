import {
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { BadgeTone } from '../../../shared/ui';
import type { UserRole } from '../api/authApi';

export type ManagedAccountRole =
  'student' | 'organization' | 'sarpras' | 'akademik' | 'super_admin';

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
    role: 'akademik',
    label: 'Akademik',
    shortLabel: 'Akademik',
    badgeTone: 'info',
    Icon: BookOpen,
    description:
      'Mengelola layanan akademik dan memeriksa dokumen Ormawa. Akses barang hanya baca.',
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

export function getAccountRoleMeta(role: UserRole): AccountRoleOption {
  return (
    ACCOUNT_ROLE_OPTIONS.find((item) => item.role === role) ??
    ACCOUNT_ROLE_OPTIONS[0]!
  );
}
