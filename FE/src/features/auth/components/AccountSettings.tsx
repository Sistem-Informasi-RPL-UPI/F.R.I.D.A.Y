import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/ui';
import {
  authQueryKey,
  getDefaultHomeRoute,
  type AuthUser,
} from '../api/authApi';
import { getAccountRoleMeta } from '../data/accountRoles';
import { ChangePasswordForm } from './ChangePasswordForm';
import {
  ProfileBiodataForm,
  type ProfileBiodataFormProps,
} from './ProfileBiodataForm';
import '../styles/accountSettings.css';

const accountTabs = [
  { value: 'biodata', label: 'Biodata profil', Icon: UserRound },
  { value: 'keamanan', label: 'Keamanan kata sandi', Icon: ShieldCheck },
] as const;

interface AccountSettingsProps extends Pick<
  ProfileBiodataFormProps,
  'studyPrograms' | 'isLive' | 'onDemoSubmit'
> {
  user: AuthUser;
}

export function AccountSettings({
  user,
  studyPrograms,
  isLive,
  onDemoSubmit,
}: AccountSettingsProps) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const biodataTab = useRef<HTMLButtonElement>(null);
  const activeTab =
    searchParams.get('tab') === 'keamanan' ? 'keamanan' : 'biodata';

  const homePath = getDefaultHomeRoute(user.role);
  const role = getAccountRoleMeta(user.role);
  const isOrganization = role.role === 'organization';
  const isStudent = role.role === 'student';
  const isAdmin = !isOrganization && !isStudent;
  const homeLabel = isAdmin
    ? 'Panel Admin'
    : isOrganization
      ? 'Portal Organisasi'
      : 'Portal Mahasiswa';
  const biodataTitle = isAdmin
    ? 'Biodata Profil Administrator'
    : isOrganization
      ? 'Biodata Penanggung Jawab & Organisasi'
      : 'Biodata Profil Mahasiswa';

  function selectTab(value: 'biodata' | 'keamanan') {
    const nextParams = new URLSearchParams(searchParams);
    if (value === 'keamanan') {
      nextParams.set('tab', value);
    } else {
      nextParams.delete('tab');
    }
    setSearchParams(nextParams, { preventScrollReset: true });
  }

  return (
    <section
      className="account-settings"
      aria-labelledby="account-settings-heading"
    >
      <div className="account-settings__intro">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2.5 text-xs"
        >
          <Link
            to={homePath}
            className="rounded-sm font-medium text-ink-primary hover:text-primary"
          >
            {homeLabel}
          </Link>
          <ChevronRight className="size-3" aria-hidden="true" />
          <span aria-current="page" className="font-bold">
            Pengaturan Akun
          </span>
        </nav>
        <h1
          id="account-settings-heading"
          className="mt-3 font-sans text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight"
        >
          Pengaturan Akun &amp; Biodata
        </h1>
        <p className="mt-2.5 text-sm">
          {isAdmin
            ? 'Kelola foto profil, biodata diri, dan keamanan akun pengelola layanan FRIDAY.'
            : 'Kelola foto profil, biodata diri, dan keamanan kata sandi Anda.'}
        </p>
      </div>

      <Tabs
        value={activeTab}
        orientation="vertical"
        className="account-settings__tabs"
        onValueChange={(value) => {
          if (value === 'biodata' || value === 'keamanan') selectTab(value);
        }}
      >
        <div className="grid content-start gap-3.5">
          <div className="rounded-lg border border-border bg-surface p-3">
            <div
              id="account-settings-tabs-label"
              className="px-2.5 pt-1.5 pb-2.5 text-[11px] font-extrabold tracking-widest text-ink-secondary uppercase"
            >
              Pengaturan
            </div>
            <TabsList
              aria-labelledby="account-settings-tabs-label"
              className="flex w-full flex-col items-stretch gap-1.5 rounded-none border-0 bg-transparent p-0"
            >
              {accountTabs.map(({ value, label, Icon }) => (
                <TabsTrigger
                  key={value}
                  ref={value === 'biodata' ? biodataTab : undefined}
                  value={value}
                  className="min-h-11 justify-start gap-3 px-3 text-left text-ink-primary data-[active]:bg-primary-soft data-[active]:shadow-none sm:min-h-[41px]"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                  {activeTab === value ? (
                    <ChevronRight
                      className="ml-auto size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : null}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <div className="rounded-md bg-primary-tint p-4">
            <div className="text-[10px] font-extrabold tracking-widest text-ink-secondary uppercase">
              Peran akun
            </div>
            <p className="mt-1.5 font-bold">
              {role.role === 'super_admin'
                ? 'Profil Administrator'
                : role.label}
            </p>
          </div>
        </div>

        <TabsContent
          value="biodata"
          keepMounted
          className="account-settings__panel"
        >
          <header className="account-settings__panel-header">
            <h2>{biodataTitle}</h2>
            <p>
              Lengkapi atau perbarui informasi identitas dan foto profil Anda.
            </p>
          </header>
          <ProfileBiodataForm
            key={user.id}
            user={user}
            mode="edit"
            variant="account-settings"
            isLive={isLive}
            studyPrograms={studyPrograms}
            onDemoSubmit={onDemoSubmit}
            onSaved={(updatedUser) => {
              queryClient.setQueryData(authQueryKey, updatedUser);
              toast.success('Biodata profil berhasil diperbarui.');
            }}
          />
        </TabsContent>

        <TabsContent value="keamanan" className="account-settings__panel">
          <header className="account-settings__panel-header flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2>Ubah Kata Sandi</h2>
              <p>Masukkan kata sandi saat ini, lalu buat kata sandi baru.</p>
            </div>
          </header>
          <ChangePasswordForm
            onCancel={() => {
              selectTab('biodata');
              biodataTab.current?.focus();
            }}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
