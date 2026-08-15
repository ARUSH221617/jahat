import { useEffect, useState } from "react";
import { useToast } from "./use-toast";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  url?: string | null;
  read: boolean;
  createdAt: string;
}

export function useNotificationStream(userId?: string) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    if (!userId) return;

    fetch("/api/notifications")
      .then((res) => res.json())
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch((err) => console.error("Failed to fetch initial notifications:", err));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    const eventSource = new EventSource("/api/notifications/stream");

    const onNotification = (event: MessageEvent) => {
      try {
        const newNotif = JSON.parse(event.data) as NotificationItem;

        setNotifications((prev) => [newNotif, ...prev]);
        setUnreadCount((prev) => prev + 1);

        // Standard shadcn toast for live alert
        toast({
          title: newNotif.title,
          description: newNotif.body,
        });
      } catch (err) {
        console.error("Failed to parse SSE event data:", err);
      }
    };

    eventSource.addEventListener("notification", onNotification);

    eventSource.onerror = (err) => {
      console.error("SSE stream errored, reconnecting...", err);
    };

    return () => {
      eventSource.removeEventListener("notification", onNotification);
      eventSource.close();
    };
  }, [userId, toast]);

  const markAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error("Failed to mark as read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch("/api/notifications/read-all", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  };
}
