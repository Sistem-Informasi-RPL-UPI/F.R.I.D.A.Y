import { EmptyState, ErrorState } from '@/shared/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2, Clock } from 'lucide-react';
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

function resolveNotificationSubtitle(item: AppNotificationItem): string | null {
  const rawMessage =
    typeof item.data?.message === 'string' ? item.data.message.trim() : '';
  if (rawMessage && rawMessage !== '-') {
    return rawMessage;
  }

  const courseName =
    typeof item.data?.course_name === 'string'
      ? item.data.course_name.trim()
      : '';
  const roomCode =
    typeof item.data?.target_room_code === 'string'
      ? item.data.target_room_code.trim()
      : '';
  const startTime =
    typeof item.data?.target_start_time === 'string'
      ? item.data.target_start_time.trim()
      : '';
  const endTime =
    typeof item.data?.target_end_time === 'string'
      ? item.data.target_end_time.trim()
      : '';

  const parts: string[] = [];
  if (courseName) parts.push(courseName);
  if (roomCode && startTime && endTime) {
    parts.push(`Ruang ${roomCode}, ${startTime}–${endTime} WIB`);
  } else if (roomCode) {
    parts.push(`Ruang ${roomCode}`);
  }

  return parts.length > 0 ? parts.join(' • ') : null;
}

export function PjNotificationPanel({
  title = 'Notifikasi Sistem & Jadwal',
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
      <div className="pj-notif-header">
        <div className="pj-timeline-head__title-group">
          <span className="pj-timeline-head__icon" aria-hidden="true">
            <Bell size={16} />
          </span>
          <h4 className="pj-section-title">{title}</h4>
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
        <p className="pj-notif-empty">Memuat notifikasi...</p>
      ) : notificationsQuery.isError ? (
        <ErrorState
          title="Notifikasi gagal dimuat"
          onRetry={() => void notificationsQuery.refetch()}
          isRetrying={notificationsQuery.isFetching}
        />
      ) : notifications.length === 0 ? (
        <EmptyState title="Belum ada notifikasi baru" />
      ) : (
        <div className="pj-notif-list">
          {notifications.slice(0, 6).map((item: AppNotificationItem) => {
            const isUnread = item.read_at === null;
            const subtitle = resolveNotificationSubtitle(item);
            return (
              <div
                key={item.id}
                className={`pj-notif-item ${isUnread ? 'pj-notif-item--unread' : ''}`}
              >
                <div className="pj-notif-item__body">
                  <div className="pj-notif-item__title-row">
                    <strong className="pj-notif-item__title">
                      {item.data?.title ?? 'Pembaruan Jadwal'}
                    </strong>
                    {isUnread && <Badge tone="primary">Baru</Badge>}
                  </div>
                  {subtitle && <p className="pj-notif-item__msg">{subtitle}</p>}
                  <span className="pj-notif-item__time">
                    <Clock size={12} aria-hidden="true" />
                    <span>{formatIsoDateTimeId(item.created_at)}</span>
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
