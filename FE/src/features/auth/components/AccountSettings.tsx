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

  const RoleIcon = role.Icon;

  return (
    <section
      className="account-settings"
      aria-labelledby="account-settings-heading"
    >
      <div className="account-settings__intro-card">
        <div className="account-settings__intro-main">
          <nav aria-label="Breadcrumb" className="account-settings__breadcrumb">
            <Link to={homePath} className="account-settings__breadcrumb-link">
              {homeLabel}
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <span
              aria-current="page"
              className="account-settings__breadcrumb-current"
            >
              Pengaturan Akun
            </span>
          </nav>
          <h1 id="account-settings-heading" className="account-settings__title">
            Pengaturan Akun &amp; Biodata
          </h1>
          <p className="account-settings__desc">
            {isAdmin
              ? 'Kelola foto profil, biodata diri, dan keamanan akun pengelola layanan FRIDAY.'
              : 'Kelola foto profil, biodata diri, dan keamanan kata sandi Anda.'}
          </p>
        </div>

        <div className="account-settings__role-chip">
          <span className="account-settings__role-chip-icon" aria-hidden="true">
            <RoleIcon size={16} strokeWidth={2} />
          </span>
          <div className="account-settings__role-chip-text">
            <span className="account-settings__role-chip-eyebrow">
              Peran Akun
            </span>
            <span className="account-settings__role-chip-label">
              {role.role === 'super_admin'
                ? 'Profil Administrator'
                : role.label}
            </span>
          </div>
        </div>
      </div>

      <Tabs
        value={activeTab}
        orientation="vertical"
        className="account-settings__tabs"
        onValueChange={(value) => {
          if (value === 'biodata' || value === 'keamanan') selectTab(value);
        }}
      >
        <aside className="account-settings__nav-card">
          <div
            id="account-settings-tabs-label"
            className="account-settings__nav-label"
          >
            Pengaturan
          </div>
          <TabsList
            aria-labelledby="account-settings-tabs-label"
            className="account-settings__tab-list"
          >
            {accountTabs.map(({ value, label, Icon }) => (
              <TabsTrigger
                key={value}
                ref={value === 'biodata' ? biodataTab : undefined}
                value={value}
                className="account-settings__tab-trigger"
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="account-settings__tab-text">{label}</span>
                {activeTab === value ? (
                  <ChevronRight
                    className="account-settings__tab-chevron size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </aside>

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
          <header className="account-settings__panel-header account-settings__panel-header--icon">
            <span className="account-settings__panel-icon" aria-hidden="true">
              <LockKeyhole className="size-5" />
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
