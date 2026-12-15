import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatIsoDateTimeId } from '../../../shared/campus-map';
import { Badge, Button, Card } from '../../../shared/ui';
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
        <div className="org-notif-card__header">
          <h4 className="org-notif-card__title">Notifikasi Peminjaman</h4>
          {unreadCount > 0 && (
            <Badge tone="accent">{unreadCount} Belum Dibaca</Badge>
          )}
        </div>

        <div className="org-notif-card__subactions">
          {unreadCount > 0 ? (
            <button
              type="button"
              className="org-notif-text-btn org-notif-text-btn--primary"
              disabled={readAllMutation.isPending}
              onClick={() => readAllMutation.mutate()}
            >
              Tandai Semua Dibaca
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="org-notif-text-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? 'Sembunyikan' : 'Tampilkan'}
          </button>
        </div>
      </div>

      {expanded && (
        <>
          {notificationsQuery.isLoading ? (
            <p className="org-muted-text">Memuat notifikasi...</p>
          ) : notifications.length === 0 ? (
            <p className="org-muted-text">
              Belum ada notifikasi pembaruan status peminjaman ruangan.
            </p>
          ) : (
            <div className="org-notif-list">
              {notifications.slice(0, 6).map((item: OrgNotificationItem) => {
                const isUnread = item.read_at === null;
                return (
                  <div
                    key={item.id}
                    className={`org-notif-item ${isUnread ? 'org-notif-item--unread' : ''}`}
                  >
                    <span className="org-notif-item__title">
                      {String(
                        item.data?.title ??
                          'Pembaruan status peminjaman ruangan',
                      )}
                    </span>
                    <div className="org-notif-item__footer">
                      <span className="org-notif-item__time">
                        {formatIsoDateTimeId(item.created_at)}
                      </span>
                      {isUnread ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={readOneMutation.isPending}
                          onClick={() => readOneMutation.mutate(item.id)}
                        >
                          <span>Tandai Dibaca</span>
                        </Button>
                      ) : (
                        <span className="org-notif-item__read">Dibaca</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
