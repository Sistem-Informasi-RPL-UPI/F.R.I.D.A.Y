import { EmptyState, ErrorState } from '@/shared/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatIsoDateTimeId } from '../../../shared/campus-map';
import { Card } from '../../../shared/ui';
import {
  ORGANISASI_QUERY_KEYS,
  fetchOrgNotifications,
  markAllOrgNotificationsRead,
  markOrgNotificationRead,
  type OrgNotificationItem,
} from '../api/organisasiApi';

export function OrgNotificationPanel() {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(true);

  const notificationsQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.notifications,
    queryFn: fetchOrgNotifications,
  });

  const notifications = useMemo(() => {
    const items = notificationsQuery.data ?? [];
    return items.filter((item) => {
      const notifType = String(item.data?.type ?? '');
      return notifType === '' || notifType.includes('room_loan');
    });
  }, [notificationsQuery.data]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.read_at === null).length,
    [notifications],
  );

  const readOneMutation = useMutation({
    mutationFn: (id: string) => markOrgNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: () => {
      toast.error('Gagal menandai notifikasi telah dibaca.');
    },
  });

  const readAllMutation = useMutation({
    mutationFn: () => markAllOrgNotificationsRead(),
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: () => {
      toast.error('Gagal menandai seluruh notifikasi.');
    },
  });

  return (
    <Card className="org-notif-card">
      <div className="org-notif-card__head">
        <div className="org-notif-card__brand">
          <span className="org-notif-card__icon" aria-hidden="true">
            <Bell size={16} strokeWidth={2.2} />
          </span>
          <h4 className="org-notif-card__title">Notifikasi Peminjaman</h4>
          {unreadCount > 0 && (
            <span
              className="org-notif-card__count"
              aria-label={`${unreadCount} notifikasi belum dibaca`}
            >
              {unreadCount}
            </span>
          )}
        </div>

        <button
          type="button"
          className="org-notif-toggle-btn"
          aria-expanded={expanded}
          aria-label={
            expanded ? 'Sembunyikan notifikasi' : 'Tampilkan notifikasi'
          }
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <ChevronUp size={16} aria-hidden="true" />
          ) : (
            <ChevronDown size={16} aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="org-notif-card__body">
          {unreadCount > 0 && (
            <div className="org-notif-card__subbar">
              <span className="org-notif-card__unread-label">
                {unreadCount} belum dibaca
              </span>
              <button
                type="button"
                className="org-notif-text-btn org-notif-text-btn--primary"
                disabled={readAllMutation.isPending}
                onClick={() => readAllMutation.mutate()}
              >
                <CheckCheck size={14} aria-hidden="true" />
                <span>Tandai semua dibaca</span>
              </button>
            </div>
          )}

          {notificationsQuery.isLoading ? (
            <p className="org-notif-empty">Memuat notifikasi...</p>
          ) : notificationsQuery.isError ? (
            <ErrorState
              title="Notifikasi gagal dimuat"
              onRetry={() => void notificationsQuery.refetch()}
              isRetrying={notificationsQuery.isFetching}
            />
          ) : notifications.length === 0 ? (
            <EmptyState title="Belum ada pembaruan status peminjaman ruangan" />
          ) : (
            <div className="org-notif-list">
              {notifications.slice(0, 6).map((item: OrgNotificationItem) => {
                const isUnread = item.read_at === null;
                return (
                  <div
                    key={item.id}
                    className={`org-notif-item ${isUnread ? 'org-notif-item--unread' : ''}`}
                  >
                    <div className="org-notif-item__row">
                      {isUnread && (
                        <span
                          className="org-notif-item__dot"
                          aria-hidden="true"
                        />
                      )}
                      <span className="org-notif-item__title">
                        {String(
                          item.data?.title ??
                            'Pembaruan status peminjaman ruangan',
                        )}
                      </span>
                    </div>
                    <div className="org-notif-item__footer">
                      <span className="org-notif-item__time">
                        {formatIsoDateTimeId(item.created_at)}
                      </span>
                      {isUnread ? (
                        <button
                          type="button"
                          className="org-notif-read-btn"
                          disabled={readOneMutation.isPending}
                          onClick={() => readOneMutation.mutate(item.id)}
                        >
                          <Check
                            size={12}
                            strokeWidth={2.4}
                            aria-hidden="true"
                          />
                          <span>Dibaca</span>
                        </button>
                      ) : (
                        <span className="org-notif-item__read">
                          Sudah dibaca
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
