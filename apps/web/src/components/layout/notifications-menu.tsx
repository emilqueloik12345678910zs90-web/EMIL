'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Inbox } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { get, post } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import type { Notification, Paginated } from '@/lib/types';
import { Dropdown } from '@/components/ui/dropdown';
import { toast } from '@/components/ui/toast';

export function NotificationsMenu() {
  const queryClient = useQueryClient();

  const { data: unread } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => get<{ count: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
  });
  const { data: list } = useQuery({
    queryKey: ['notifications', 'recent'],
    queryFn: () => get<Paginated<Notification>>('/notifications?pageSize=8'),
  });

  useEffect(() => {
    const socket = getSocket();
    const onNotification = (notification: Notification) => {
      toast.info(notification.title, notification.body);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    socket.on('notification:new', onNotification);
    return () => {
      socket.off('notification:new', onNotification);
    };
  }, [queryClient]);

  const markAllRead = async () => {
    await post('/notifications/read-all');
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const count = unread?.count ?? 0;

  return (
    <Dropdown
      className="w-80"
      trigger={
        <button
          aria-label={`Notificaciones${count > 0 ? ` (${count} sin leer)` : ''}`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Bell className="h-[18px] w-[18px]" />
          {count > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
          )}
        </button>
      }
    >
      <div className="flex items-center justify-between px-3 py-2">
        <p className="text-sm font-semibold">Notificaciones</p>
        {count > 0 && (
          <button onClick={markAllRead} className="text-xs text-primary hover:underline">
            Marcar todo leído
          </button>
        )}
      </div>
      <div className="max-h-80 overflow-y-auto scrollbar-thin">
        {list?.data.length ? (
          list.data.map((notification) => {
            const href = notification.data?.marketSlug
              ? `/markets/${notification.data.marketSlug}`
              : '/portfolio';
            return (
              <Link
                key={notification.id}
                href={href}
                className="block rounded-lg px-3 py-2.5 transition-colors hover:bg-muted"
              >
                <div className="flex items-start gap-2">
                  {!notification.readAt && (
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{notification.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{notification.body}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground/70">
                      {timeAgo(notification.createdAt)}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })
        ) : (
          <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
            <Inbox className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Sin notificaciones todavía</p>
          </div>
        )}
      </div>
    </Dropdown>
  );
}
