import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2 } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Card } from '../../../shared/ui';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  PJ_QUERY_KEYS,
  type AppNotificationItem,
} from '../api/pjApi';
import { formatIsoDateTimeId } from '../utils/scheduleSlotHelpers';

interface PjNotificationPanelProps {
  title?: string;
  filterTypes?: readonly string[];
}

export function PjNotificationPanel({
  title = 'Notifikasi Perubahan Jadwal',
  filterTypes,
}: PjNotificationPanelProps) {
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.notifications,
    queryFn: fetchNotifications,
  });

  const notifications = useMemo(() => {
    const items = notificationsQuery.data ?? [];
    if (!filterTypes || filterTypes.length === 0) {
      return items;
    }
    return items.filter((item) => {
      const notifType = String(item.data?.type ?? '');
      return filterTypes.some((prefix) => notifType.includes(prefix));
    });
  }, [notificationsQuery.data, filterTypes]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.read_at === null).length,
    [notifications],
  );

  const readOneMutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.notifications,
      });
    },
    onError: () => {
      toast.error('Gagal menandai notifikasi telah dibaca.');
    },
  });

  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.notifications,
      });
    },
    onError: () => {
      toast.error('Gagal menandai seluruh notifikasi.');
    },
  });

  return (
    <Card>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--space-3)',
          flexWrap: 'wrap',
          marginBottom: 'var(--space-4)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
          }}
        >
          <Bell size={18} aria-hidden="true" />
          <h4 style={{ margin: 0 }}>{title}</h4>
          {unreadCount > 0 && (
            <Badge tone="accent">{unreadCount} Belum Dibaca</Badge>
          )}
        </div>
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
      </div>

      {notificationsQuery.isLoading ? (
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
          Memuat notifikasi...
        </p>
      ) : notifications.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
          Belum ada notifikasi baru.
        </p>
      ) : (
        <div className="pj-notif-list">
          {notifications.slice(0, 6).map((item: AppNotificationItem) => {
            const isUnread = item.read_at === null;
            return (
              <div
                key={item.id}
                className={`pj-notif-item ${isUnread ? 'pj-notif-item--unread' : ''}`}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-2)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <strong style={{ color: 'var(--color-ink-primary)' }}>
                      {item.data?.title ?? 'Pembaruan Jadwal'}
                    </strong>
                    {isUnread && <Badge tone="primary">Baru</Badge>}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 'var(--text-body-sm-size)',
                      color: 'var(--color-ink-secondary)',
                    }}
                  >
                    {item.data?.message ?? '-'}
                  </p>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--color-ink-muted)',
                    }}
                  >
                    {formatIsoDateTimeId(item.created_at)}
                  </span>
                </div>

                {isUnread && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={readOneMutation.isPending}
                    onClick={() => readOneMutation.mutate(item.id)}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Tandai Dibaca</span>
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
