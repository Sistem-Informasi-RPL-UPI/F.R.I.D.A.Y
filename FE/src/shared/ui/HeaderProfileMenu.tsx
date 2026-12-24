import { Bell, ChevronDown, HelpCircle, LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useOnboardingTour } from '../onboarding';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './DropdownMenu';

export interface HeaderProfileMenuProps {
  displayName: string;
  metaLabel: string;
  avatarUrl?: string | null;
  avatarInitials?: string;
  settingsPath: string;
  notificationsPath?: string;
  onLogout: () => void;
}

export function HeaderProfileMenu({
  displayName,
  metaLabel,
  avatarUrl,
  avatarInitials,
  settingsPath,
  notificationsPath,
  onLogout,
}: HeaderProfileMenuProps) {
  const navigate = useNavigate();
  const tour = useOnboardingTour();
  const initials =
    avatarInitials ??
    (displayName.trim().slice(0, 2).toUpperCase() || 'US');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        className="mhs-header__profile mhs-header__profile--trigger"
        aria-label={`Menu profil ${displayName}`}
      >
        <div className="mhs-header__avatar" aria-hidden="true">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              width={36}
              height={36}
              className="mhs-header__avatar-img"
            />
          ) : (
            initials
          )}
        </div>
        <div className="mhs-header__user-info">
          <span className="mhs-header__user-name">{displayName}</span>
          <span className="mhs-header__user-meta">{metaLabel}</span>
        </div>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="mhs-header__chevron"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="mhs-profile-dropdown"
      >
        <div className="mhs-profile-dropdown__header">
          <span className="mhs-profile-dropdown__name">{displayName}</span>
          <span className="mhs-profile-dropdown__meta">{metaLabel}</span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate(settingsPath)}>
          <Settings size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Pengaturan Akun</span>
        </DropdownMenuItem>
        {notificationsPath ? (
          <DropdownMenuItem onClick={() => navigate(notificationsPath)}>
            <Bell size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Notifikasi &amp; Aktivitas</span>
          </DropdownMenuItem>
        ) : null}
        {tour ? (
          <DropdownMenuItem onClick={() => tour.openTour()}>
            <HelpCircle size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Tampilkan Panduan</span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onLogout}>
          <LogOut size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Keluar</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
