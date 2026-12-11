import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2, ChevronDown } from 'lucide-react';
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
    <Card>
      <div
        className="org-notif-card__header"
        style={!expanded ? { marginBottom: 0 } : undefined}
      >
        <div className="org-notif-card__title-group">
          <Bell size={18} aria-hidden="true" />
          <h4 className="org-notif-card__title">
            Notifikasi Peminjaman Ruangan
          </h4>
          {unreadCount > 0 && (
            <Badge tone="accent">{unreadCount} Belum Dibaca</Badge>
          )}
        </div>

        <div className="org-loan-card__actions">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={readAllMutation.isPending}
              onClick={() => readAllMutation.mutate()}
            >
              <CheckCheck size={14} aria-hidden="true" />
              <span>Tandai Semua Dibaca</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            <ChevronDown
              size={14}
              aria-hidden="true"
              style={{
                transform: expanded ? 'rotate(180deg)' : 'none',
                transition: 'transform var(--transition-fast)',
              }}
            />
            <span>{expanded ? 'Sembunyikan' : 'Tampilkan'}</span>
          </Button>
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
                    <div className="org-notif-item__body">
                      <span className="org-notif-item__title">
                        {String(
                          item.data?.title ??
                            'Pembaruan status peminjaman ruangan',
                        )}
                      </span>
                      <span className="org-notif-item__time">
                        {formatIsoDateTimeId(item.created_at)}
                      </span>
                    </div>
                    {isUnread ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={readOneMutation.isPending}
                        onClick={() => readOneMutation.mutate(item.id)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Tandai Dibaca</span>
                      </Button>
                    ) : (
                      <Badge tone="secondary">Dibaca</Badge>
                    )}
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
