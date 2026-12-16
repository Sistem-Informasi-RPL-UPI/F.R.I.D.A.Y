import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { LockKeyhole, LogOut } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Alert,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DatePicker,
  FormField,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Text,
  Textarea,
} from '@/shared/ui';
import {
  isValidIndonesianPhone,
  isValidNim,
  NIM_ERROR_MESSAGE,
  PHONE_ERROR_MESSAGE,
} from '@/shared/lib/validation';
import { ApiError } from '../../../shared/api/client';
import {
  updateProfile,
  type AuthStudyProgram,
  type AuthUser,
  type ProfileCompletionInput,
} from '../api/authApi';
import {
  getAccountRoleMeta,
  type ManagedAccountRole,
} from '../data/accountRoles';
import { ProfilePhotoUpload } from './ProfilePhotoUpload';

const NONE_SELECT_VALUE = '__none__';
const SEMESTER_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export interface ProfileBiodataFormProps {
  user: AuthUser;
  mode: 'complete' | 'edit';
  variant?: 'default' | 'account-settings';
  studyPrograms?: readonly AuthStudyProgram[];
  isLive?: boolean;
  onSaved: (updatedUser: AuthUser) => void;
  onDemoSubmit?: (input: ProfileCompletionInput) => void;
  onLogout?: () => void;
  isLoggingOut?: boolean;
}

interface ProfileBiodataValues {
  name: string;
  nim_nip: string;
  study_program_id: string;
  semester: string;
  gender: string;
  birth_date: string;
  phone: string;
  address: string;
  organization_code: string;
  organization_name: string;
  faculty: string;
  contact_email: string;
  contact_phone: string;
}

const SERVER_FIELD_MAP: Record<string, keyof ProfileBiodataValues> = {
  name: 'name',
  nim_nip: 'nim_nip',
  study_program_id: 'study_program_id',
  semester: 'semester',
  gender: 'gender',
  birth_date: 'birth_date',
  phone: 'phone',
  address: 'address',
  'organization.code': 'organization_code',
  'organization.name': 'organization_name',
  'organization.faculty': 'faculty',
  'organization.contact_email': 'contact_email',
  'organization.contact_phone': 'contact_phone',
};

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getInitialName(user: AuthUser, mode: 'complete' | 'edit'): string {
  if (mode === 'edit') {
    return user.name ?? '';
  }
  const emailPrefix = user.email.split('@')[0]?.trim().toLowerCase() ?? '';
  const trimmedName = user.name.trim();
  if (trimmedName === '' || trimmedName.toLowerCase() === emailPrefix) {
    return '';
  }
  return trimmedName;
}

function createBiodataSchema(
  role: ManagedAccountRole,
  requireNim: boolean,
  requireFullStudentBiodata: boolean,
  todayIso: string,
) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .min(2, 'Nama lengkap minimal 2 karakter.')
      .max(255, 'Nama maksimal 255 karakter.'),
    nim_nip: requireNim
      ? z
          .string()
          .trim()
          .min(1, 'NIM wajib diisi untuk akun PJ Mata Kuliah.')
          .max(32, 'NIM maksimal 32 karakter.')
          .refine((val) => !requireFullStudentBiodata || isValidNim(val), {
            message: NIM_ERROR_MESSAGE,
          })
      : z.string().trim().max(32, 'NIM/NIP maksimal 32 karakter.'),
    study_program_id: requireFullStudentBiodata
      ? z.string().refine((val) => val !== '' && val !== NONE_SELECT_VALUE, {
          message: 'Program studi wajib dipilih.',
        })
      : z.string(),
    semester: requireFullStudentBiodata
      ? z.string().refine((val) => val !== '' && val !== NONE_SELECT_VALUE, {
          message: 'Semester wajib dipilih.',
        })
      : z.string(),
    gender: requireFullStudentBiodata
      ? z.string().refine((val) => val === 'L' || val === 'P', {
          message: 'Jenis kelamin wajib dipilih.',
        })
      : z.string(),
    birth_date: requireFullStudentBiodata
      ? z
          .string()
          .trim()
          .min(1, 'Tanggal lahir wajib diisi.')
          .refine((val) => val <= todayIso, {
            message: 'Tanggal lahir tidak boleh melebihi hari ini.',
          })
      : z
          .string()
          .trim()
          .refine((val) => val === '' || val <= todayIso, {
            message: 'Tanggal lahir tidak boleh melebihi hari ini.',
          }),
    phone:
      role === 'organization' || requireFullStudentBiodata
        ? z
            .string()
            .trim()
            .min(1, 'Nomor telepon/WhatsApp wajib diisi.')
            .min(8, 'Nomor telepon/WhatsApp minimal 8 digit.')
            .max(24, 'Nomor telepon maksimal 24 karakter.')
            .refine(isValidIndonesianPhone, {
              message: PHONE_ERROR_MESSAGE,
            })
        : z
            .string()
            .trim()
            .max(24, 'Nomor telepon maksimal 24 karakter.')
            .refine((val) => val === '' || isValidIndonesianPhone(val), {
              message: PHONE_ERROR_MESSAGE,
            }),
    address: requireFullStudentBiodata
      ? z
          .string()
          .trim()
          .min(1, 'Alamat domisili wajib diisi.')
          .max(500, 'Alamat maksimal 500 karakter.')
      : z.string().trim().max(500, 'Alamat maksimal 500 karakter.'),
    organization_code:
      role === 'organization'
        ? z
            .string()
            .trim()
            .min(1, 'Kode organisasi wajib diisi.')
            .max(64, 'Kode organisasi maksimal 64 karakter.')
        : z.string(),
    organization_name:
      role === 'organization'
        ? z
            .string()
            .trim()
            .min(1, 'Nama organisasi wajib diisi.')
            .max(255, 'Nama organisasi maksimal 255 karakter.')
        : z.string(),
    faculty: z.string().trim().max(255, 'Nama fakultas maksimal 255 karakter.'),
    contact_email: z
      .string()
      .trim()
      .max(255, 'Email kontak maksimal 255 karakter.')
      .refine((val) => val === '' || z.email().safeParse(val).success, {
        message: 'Format email kontak tidak valid.',
      }),
    contact_phone: z
      .string()
      .trim()
      .max(24, 'Telepon kontak maksimal 24 karakter.')
      .refine((val) => val === '' || isValidIndonesianPhone(val), {
        message: PHONE_ERROR_MESSAGE,
      }),
  });
}

function buildFormDefaults(
  user: AuthUser,
  mode: 'complete' | 'edit',
): ProfileBiodataValues {
  const studyProgramId =
    user.study_program_id ?? user.study_program?.id ?? null;

  return {
    name: getInitialName(user, mode),
    nim_nip: user.nim_nip ?? '',
    study_program_id:
      studyProgramId !== null ? String(studyProgramId) : NONE_SELECT_VALUE,
    semester:
      user.semester !== null && user.semester !== undefined
        ? String(user.semester)
        : NONE_SELECT_VALUE,
    gender: user.gender ?? '',
    birth_date: user.birth_date ?? '',
    phone: user.phone ?? '',
    address: user.address ?? '',
    organization_code: user.organization?.code ?? '',
    organization_name: user.organization?.name ?? '',
    faculty: user.organization?.faculty ?? '',
    contact_email: user.organization?.contact_email ?? '',
    contact_phone: user.organization?.contact_phone ?? '',
  };
}

export function ProfileBiodataForm({
  user,
  mode,
  variant = 'default',
  studyPrograms = [],
  isLive = true,
  onSaved,
  onDemoSubmit,
  onLogout,
  isLoggingOut = false,
}: ProfileBiodataFormProps) {
  const roleMeta = getAccountRoleMeta(user.role ?? 'student');
  const normalizedRole = roleMeta.role;
  const isLockedAcademicIdentity =
    mode === 'edit' && user.role === 'pj_mata_kuliah';
  const hasApprovedPjAssignment =
    (user.active_pj_assignments?.some((item) => item.status === 'approved') ??
      false) ||
    user.active_pj_assignment?.status === 'approved';
  const isLockedStudentAcademicProfile =
    mode === 'edit' && normalizedRole === 'student' && hasApprovedPjAssignment;
  const requireNim = normalizedRole === 'student' && !isLockedAcademicIdentity;
  const requireFullStudentBiodata =
    mode === 'complete' && normalizedRole === 'student';
  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [orgLogoError, setOrgLogoError] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [orgLogoFile, setOrgLogoFile] = useState<File | null>(null);
  const [removeOrgLogo, setRemoveOrgLogo] = useState(false);

  const schema = useMemo(
    () =>
      createBiodataSchema(
        normalizedRole,
        requireNim,
        requireFullStudentBiodata,
        todayIso,
      ),
    [normalizedRole, requireFullStudentBiodata, requireNim, todayIso],
  );

  const form = useForm<ProfileBiodataValues>({
    resolver: zodResolver(schema),
    defaultValues: buildFormDefaults(user, mode),
  });

  useEffect(() => {
    form.reset(buildFormDefaults(user, mode));
  }, [form, mode, user]);

  const availableStudyPrograms = useMemo(() => {
    const items = [...studyPrograms];
    if (
      user.study_program &&
      !items.some((item) => item.id === user.study_program?.id)
    ) {
      items.unshift(user.study_program);
    }
    return items;
  }, [studyPrograms, user.study_program]);

  const profileMutation = useMutation({
    mutationFn: (payload: ProfileCompletionInput) => updateProfile(payload),
    onSuccess: (updatedUser) => {
      setAvatarFile(null);
      setRemoveAvatar(false);
      setOrgLogoFile(null);
      setRemoveOrgLogo(false);
      setAvatarError(null);
      setOrgLogoError(null);
      form.reset(buildFormDefaults(updatedUser, mode));
      onSaved(updatedUser);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.errors) {
          for (const [field, messages] of Object.entries(error.errors)) {
            if (field === 'avatar' && messages[0]) {
              setAvatarError(messages[0]);
              continue;
            }
            if (field === 'organization_logo' && messages[0]) {
              setOrgLogoError(messages[0]);
              continue;
            }
            const targetField = SERVER_FIELD_MAP[field];
            if (targetField && messages[0]) {
              form.setError(targetField, { message: messages[0] });
            }
          }
        }
        setSubmitError(error.message);
      } else {
        setSubmitError('Biodata profil gagal disimpan. Silakan coba lagi.');
      }
    },
  });

  const isSubmitting = profileMutation.isPending;
  const hasEffectiveAvatar =
    Boolean(avatarFile) || (Boolean(user.avatar_url) && !removeAvatar);
  const hasMediaChanges = Boolean(
    avatarFile || removeAvatar || orgLogoFile || removeOrgLogo,
  );
  const idPrefix = `biodata-${mode}`;
  const isAccountSettings = variant === 'account-settings';

  function handleInvalid(): void {
    setSubmitError(null);
    setOrgLogoError(null);
    if (requireFullStudentBiodata && !hasEffectiveAvatar) {
      setAvatarError('Foto profil wajib diunggah.');
    } else {
      setAvatarError(null);
    }
  }

  function handleSubmit(values: ProfileBiodataValues): void {
    setSubmitError(null);
    setAvatarError(null);
    setOrgLogoError(null);

    if (requireFullStudentBiodata && !hasEffectiveAvatar) {
      setAvatarError('Foto profil wajib diunggah.');
      return;
    }

    const payload: ProfileCompletionInput = {
      phone: values.phone.trim() || null,
      gender:
        values.gender === 'L' || values.gender === 'P' ? values.gender : null,
      birth_date: values.birth_date.trim() || null,
      address: values.address.trim() || null,
    };

    if (!isLockedAcademicIdentity) {
      payload.name = values.name.trim();
    }

    if (normalizedRole === 'student') {
      if (!isLockedAcademicIdentity) {
        const trimmedNim = values.nim_nip.trim();
        if (trimmedNim !== '') {
          payload.nim_nip = trimmedNim;
        }
      }
      if (!isLockedStudentAcademicProfile) {
        payload.study_program_id =
          values.study_program_id !== NONE_SELECT_VALUE
            ? Number(values.study_program_id)
            : null;
        payload.semester =
          values.semester !== NONE_SELECT_VALUE
            ? Number(values.semester)
            : null;
      }
    } else if (normalizedRole !== 'organization') {
      payload.nim_nip = values.nim_nip.trim() || null;
    }

    if (avatarFile) {
      payload.avatar = avatarFile;
    } else if (removeAvatar) {
      payload.remove_avatar = true;
    }

    if (normalizedRole === 'organization') {
      payload.organization = {
        code: values.organization_code.trim(),
        name: values.organization_name.trim(),
        faculty: values.faculty.trim() || null,
        contact_email: values.contact_email.trim() || null,
        contact_phone: values.contact_phone.trim() || null,
      };
      if (orgLogoFile) {
        payload.organization_logo = orgLogoFile;
      } else if (removeOrgLogo) {
        payload.remove_organization_logo = true;
      }
    }

    if (!isLive && onDemoSubmit) {
      onDemoSubmit(payload);
      setAvatarFile(null);
      setRemoveAvatar(false);
      setOrgLogoFile(null);
      setRemoveOrgLogo(false);
      return;
    }

    profileMutation.mutate(payload);
  }

  return (
    <div className="flex flex-col gap-4">
      {mode === 'complete' ? (
        <Card className="border-primary/15 bg-primary-tint/70 p-3.5 shadow-none">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar size="sm">
                  {user.avatar_url ? (
                    <AvatarImage
                      src={user.avatar_url}
                      alt={user.name || user.email}
                      width={32}
                      height={32}
                    />
                  ) : null}
                  <AvatarFallback>
                    {(user.name || user.email).slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <Text
                    size="sm"
                    tone="muted"
                    className="text-[length:var(--text-caption-size)] font-semibold"
                  >
                    Email Akun
                  </Text>
                  <div className="truncate font-mono text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary">
                    {user.email}
                  </div>
                </div>
              </div>
              <Badge tone={roleMeta.badgeTone}>{roleMeta.label}</Badge>
            </div>

            {user.active_pj_assignment ? (
              <>
                <Separator />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary">
                    {user.active_pj_assignment.course_code ? (
                      <span className="font-mono">
                        {user.active_pj_assignment.course_code} ·{' '}
                      </span>
                    ) : null}
                    <span>
                      {user.active_pj_assignment.course_name ?? 'Mata Kuliah'}
                    </span>
                    {user.active_pj_assignment.class_name ? (
                      <span>
                        {' '}
                        · Kelas {user.active_pj_assignment.class_name}
                      </span>
                    ) : null}
                  </div>
                  <Badge tone="success">PJ Aktif</Badge>
                </div>
              </>
            ) : null}
          </div>
        </Card>
      ) : null}

      {submitError ? (
        <Alert tone="danger" role="alert">
          {submitError}
        </Alert>
      ) : null}

      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(handleSubmit, handleInvalid)}
        noValidate
      >
        <ProfilePhotoUpload
          id={`${idPrefix}-avatar`}
          label={requireFullStudentBiodata ? 'Foto Profil *' : 'Foto Profil'}
          currentUrl={user.avatar_url}
          selectedFile={avatarFile}
          removed={removeAvatar}
          fallbackText={user.name || user.email}
          shape="circle"
          compact={isAccountSettings}
          disabled={isSubmitting}
          error={avatarError ?? undefined}
          onFileChange={(file) => {
            setAvatarError(null);
            setAvatarFile(file);
            setRemoveAvatar(false);
          }}
          onRemove={() => {
            setAvatarError(null);
            setAvatarFile(null);
            setRemoveAvatar(true);
          }}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div
            className={
              normalizedRole === 'organization' ? 'sm:col-span-2' : undefined
            }
          >
            <FormField
              id={`${idPrefix}-name`}
              label={
                normalizedRole === 'organization'
                  ? 'Nama Penanggung Jawab *'
                  : 'Nama Lengkap *'
              }
              error={form.formState.errors.name?.message}
            >
              <Input
                id={`${idPrefix}-name`}
                placeholder={
                  normalizedRole === 'organization'
                    ? 'Nama lengkap penanggung jawab akun'
                    : 'Masukkan nama lengkap Anda'
                }
                hasError={Boolean(form.formState.errors.name)}
                disabled={isSubmitting || isLockedAcademicIdentity}
                {...form.register('name')}
              />
            </FormField>
          </div>

          {mode === 'edit' ? (
            <FormField id={`${idPrefix}-email`} label="Email Akun">
              {isAccountSettings ? (
                <div className="relative">
                  <Input
                    id={`${idPrefix}-email`}
                    value={user.email}
                    readOnly
                    className="pr-10"
                  />
                  <LockKeyhole
                    className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                </div>
              ) : (
                <Input id={`${idPrefix}-email`} value={user.email} disabled />
              )}
            </FormField>
          ) : null}

          {normalizedRole === 'student' ? (
            <FormField
              id={`${idPrefix}-nim-nip`}
              label={isLockedAcademicIdentity ? 'NIM' : 'NIM *'}
              error={form.formState.errors.nim_nip?.message}
            >
              <Input
                id={`${idPrefix}-nim-nip`}
                className="font-mono"
                placeholder="Contoh: 2301024"
                hasError={Boolean(form.formState.errors.nim_nip)}
                disabled={isSubmitting || isLockedAcademicIdentity}
                {...form.register('nim_nip')}
              />
            </FormField>
          ) : normalizedRole !== 'organization' ? (
            <FormField
              id={`${idPrefix}-nim-nip`}
              label="NIP (Opsional)"
              error={form.formState.errors.nim_nip?.message}
            >
              <Input
                id={`${idPrefix}-nim-nip`}
                className={isAccountSettings ? undefined : 'font-mono'}
                placeholder="Opsional, isi jika tersedia"
                hasError={Boolean(form.formState.errors.nim_nip)}
                disabled={isSubmitting}
                {...form.register('nim_nip')}
              />
            </FormField>
          ) : null}

          {normalizedRole === 'student' ? (
            <>
              <FormField
                id={`${idPrefix}-study-program`}
                label={
                  requireFullStudentBiodata
                    ? 'Program Studi *'
                    : 'Program Studi'
                }
                hint={
                  isLockedStudentAcademicProfile
                    ? 'Program studi terkunci karena Anda sudah terdaftar sebagai PJ Mata Kuliah aktif.'
                    : undefined
                }
                error={form.formState.errors.study_program_id?.message}
              >
                <Controller
                  control={form.control}
                  name="study_program_id"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value ?? NONE_SELECT_VALUE);
                      }}
                      disabled={isSubmitting || isLockedStudentAcademicProfile}
                    >
                      <SelectTrigger
                        id={`${idPrefix}-study-program`}
                        aria-label="Program Studi"
                      >
                        <SelectValue placeholder="Pilih program studi">
                          {(value: string | null) => {
                            if (!value || value === NONE_SELECT_VALUE) {
                              return 'Belum dipilih';
                            }
                            const matched = availableStudyPrograms.find(
                              (item) => String(item.id) === value,
                            );
                            return matched
                              ? `${matched.name}${matched.degree ? ` (${matched.degree})` : ''}`
                              : 'Pilih program studi';
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE_SELECT_VALUE}>
                          Belum dipilih
                        </SelectItem>
                        {availableStudyPrograms.map((prodi) => (
                          <SelectItem key={prodi.id} value={String(prodi.id)}>
                            {prodi.name}
                            {prodi.degree ? ` (${prodi.degree})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>

              <FormField
                id={`${idPrefix}-semester`}
                label={requireFullStudentBiodata ? 'Semester *' : 'Semester'}
                hint={
                  isLockedStudentAcademicProfile
                    ? 'Semester terkunci karena Anda sudah terdaftar sebagai PJ Mata Kuliah aktif.'
                    : undefined
                }
                error={form.formState.errors.semester?.message}
              >
                <Controller
                  control={form.control}
                  name="semester"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value ?? NONE_SELECT_VALUE);
                      }}
                      disabled={isSubmitting || isLockedStudentAcademicProfile}
                    >
                      <SelectTrigger
                        id={`${idPrefix}-semester`}
                        aria-label="Semester"
                      >
                        <SelectValue placeholder="Pilih semester">
                          {(value: string | null) => {
                            if (!value || value === NONE_SELECT_VALUE) {
                              return 'Belum dipilih';
                            }
                            return `Semester ${value}`;
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE_SELECT_VALUE}>
                          Belum dipilih
                        </SelectItem>
                        {SEMESTER_OPTIONS.map((sem) => (
                          <SelectItem key={sem} value={sem}>
                            Semester {sem}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            </>
          ) : null}

          <FormField
            id={`${idPrefix}-gender`}
            label={
              requireFullStudentBiodata ? 'Jenis Kelamin *' : 'Jenis Kelamin'
            }
            error={form.formState.errors.gender?.message}
          >
            <Controller
              control={form.control}
              name="gender"
              render={({ field }) => (
                <RadioGroup
                  id={`${idPrefix}-gender`}
                  aria-label="Jenis Kelamin"
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(typeof value === 'string' ? value : '');
                  }}
                  disabled={isSubmitting}
                  className="grid-cols-2 gap-2.5"
                >
                  {[
                    { value: 'L', label: 'Laki-laki' },
                    { value: 'P', label: 'Perempuan' },
                  ].map((option) => {
                    const optionId = `${idPrefix}-gender-${option.value.toLowerCase()}`;
                    return (
                      <Label
                        key={option.value}
                        htmlFor={optionId}
                        className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] border border-input bg-surface px-3.5 py-2 font-normal text-ink-primary transition-colors hover:bg-primary-tint/40 has-[[data-checked]]:border-primary has-[[data-checked]]:bg-primary-tint/60 has-[[data-disabled]]:cursor-not-allowed has-[[data-disabled]]:opacity-70"
                      >
                        <RadioGroupItem id={optionId} value={option.value} />
                        <span className="text-[length:var(--text-body-sm-size)] font-medium">
                          {option.label}
                        </span>
                      </Label>
                    );
                  })}
                </RadioGroup>
              )}
            />
          </FormField>

          <FormField
            id={`${idPrefix}-birth-date`}
            label={
              requireFullStudentBiodata ? 'Tanggal Lahir *' : 'Tanggal Lahir'
            }
            error={form.formState.errors.birth_date?.message}
          >
            <Controller
              control={form.control}
              name="birth_date"
              render={({ field }) => (
                <DatePicker
                  id={`${idPrefix}-birth-date`}
                  value={field.value}
                  onChange={field.onChange}
                  maxDate={todayIso}
                  captionLayout="dropdown"
                  fromYear={1950}
                  toYear={Number(todayIso.slice(0, 4))}
                  clearable={!requireFullStudentBiodata}
                  placeholder="Pilih tanggal lahir"
                  hasError={Boolean(form.formState.errors.birth_date)}
                  disabled={isSubmitting}
                />
              )}
            />
          </FormField>

          <FormField
            id={`${idPrefix}-phone`}
            label={
              normalizedRole === 'organization' || requireFullStudentBiodata
                ? 'Nomor Telepon / WhatsApp *'
                : 'Nomor Telepon / WhatsApp'
            }
            error={form.formState.errors.phone?.message}
          >
            <Input
              id={`${idPrefix}-phone`}
              type="tel"
              placeholder="Contoh: 081234567890"
              hasError={Boolean(form.formState.errors.phone)}
              disabled={isSubmitting}
              {...form.register('phone')}
            />
          </FormField>

          <div className="sm:col-span-2">
            <FormField
              id={`${idPrefix}-address`}
              label={
                requireFullStudentBiodata
                  ? 'Alamat Domisili *'
                  : 'Alamat Domisili'
              }
              error={form.formState.errors.address?.message}
            >
              <Textarea
                id={`${idPrefix}-address`}
                rows={2}
                placeholder={
                  requireFullStudentBiodata
                    ? 'Masukkan alamat domisili saat ini'
                    : 'Alamat domisili saat ini (opsional)'
                }
                hasError={Boolean(form.formState.errors.address)}
                disabled={isSubmitting}
                {...form.register('address')}
              />
            </FormField>
          </div>
        </div>

        {normalizedRole === 'organization' ? (
          <Card className="bg-surface-muted/60 p-4 shadow-none">
            <CardHeader className="px-0 pt-0 pb-3">
              <CardTitle className="text-[length:var(--text-body-md-size)]">
                Profil Organisasi
              </CardTitle>
              <CardDescription>
                Detail identitas, kontak, dan logo resmi organisasi mahasiswa.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 p-0">
              <ProfilePhotoUpload
                id={`${idPrefix}-org-logo`}
                label="Logo Organisasi"
                currentUrl={user.organization?.logo_url}
                selectedFile={orgLogoFile}
                removed={removeOrgLogo}
                fallbackText={
                  user.organization?.code || user.organization?.name || 'OR'
                }
                shape="rounded"
                disabled={isSubmitting}
                error={orgLogoError ?? undefined}
                onFileChange={(file) => {
                  setOrgLogoError(null);
                  setOrgLogoFile(file);
                  setRemoveOrgLogo(false);
                }}
                onRemove={() => {
                  setOrgLogoError(null);
                  setOrgLogoFile(null);
                  setRemoveOrgLogo(true);
                }}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  id={`${idPrefix}-org-code`}
                  label="Kode Organisasi *"
                  error={form.formState.errors.organization_code?.message}
                >
                  <Input
                    id={`${idPrefix}-org-code`}
                    className="font-mono"
                    placeholder="Contoh: HIMARPL"
                    hasError={Boolean(form.formState.errors.organization_code)}
                    disabled={isSubmitting}
                    {...form.register('organization_code')}
                  />
                </FormField>

                <FormField
                  id={`${idPrefix}-org-name`}
                  label="Nama Organisasi *"
                  error={form.formState.errors.organization_name?.message}
                >
                  <Input
                    id={`${idPrefix}-org-name`}
                    placeholder="Contoh: Himpunan Mahasiswa RPL"
                    hasError={Boolean(form.formState.errors.organization_name)}
                    disabled={isSubmitting}
                    {...form.register('organization_name')}
                  />
                </FormField>

                <FormField
                  id={`${idPrefix}-org-faculty`}
                  label="Fakultas / Kampus Daerah"
                  error={form.formState.errors.faculty?.message}
                >
                  <Input
                    id={`${idPrefix}-org-faculty`}
                    placeholder="Contoh: Kampus Cibiru"
                    hasError={Boolean(form.formState.errors.faculty)}
                    disabled={isSubmitting}
                    {...form.register('faculty')}
                  />
                </FormField>

                <FormField
                  id={`${idPrefix}-org-contact-email`}
                  label="Email Kontak Organisasi"
                  error={form.formState.errors.contact_email?.message}
                >
                  <Input
                    id={`${idPrefix}-org-contact-email`}
                    type="email"
                    placeholder="sekretariat@upi.edu"
                    hasError={Boolean(form.formState.errors.contact_email)}
                    disabled={isSubmitting}
                    {...form.register('contact_email')}
                  />
                </FormField>

                <div className="sm:col-span-2">
                  <FormField
                    id={`${idPrefix}-org-contact-phone`}
                    label="Telepon Kontak Organisasi"
                    error={form.formState.errors.contact_phone?.message}
                  >
                    <Input
                      id={`${idPrefix}-org-contact-phone`}
                      type="tel"
                      placeholder="081234567890"
                      hasError={Boolean(form.formState.errors.contact_phone)}
                      disabled={isSubmitting}
                      {...form.register('contact_phone')}
                    />
                  </FormField>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {mode === 'complete' ? (
          <>
            <Separator />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              {onLogout ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSubmitting || isLoggingOut}
                  onClick={onLogout}
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span>Keluar dari Akun</span>
                </Button>
              ) : (
                <span />
              )}

              <Button type="submit" size="lg" isLoading={isSubmitting}>
                {isSubmitting
                  ? 'Menyimpan biodata…'
                  : 'Simpan Biodata & Lanjutkan'}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex justify-end border-t border-border pt-4">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={
                isSubmitting || (!form.formState.isDirty && !hasMediaChanges)
              }
            >
              {isSubmitting ? 'Menyimpan…' : 'Simpan Perubahan'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
