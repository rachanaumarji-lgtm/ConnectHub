"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { io } from "socket.io-client";

import { api, SOCKET_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function NotificationsPage() {
  const { token, loading } = useAuth();

  const [notifications, setNotifications] = useState<any[]>([]);
  const [error, setError] = useState("");

  async function loadNotifications() {
    if (!token) return;

    try {
      const data = await api("/notifications", {}, token);
      setNotifications(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    if (!token) return;

    loadNotifications();

    const socket = io(`${SOCKET_URL}/notify`, {
      auth: { token },
      transports: ["websocket"],
    });

    socket.on("notification:connected", loadNotifications);
    socket.on("notification:new", loadNotifications);

    return () => {
      socket.disconnect();
    };
  }, [token]);

  async function markRead(id: string) {
    try {
      await api(
        `/notifications/${id}/read`,
        { method: "PATCH" },
        token!
      );

      await loadNotifications();
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function markAllRead() {
    try {
      await api(
        "/notifications/read-all",
        { method: "PATCH" },
        token!
      );

      await loadNotifications();
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) return <p>Loading...</p>;

  if (!token) {
    return (
      <div className="card">
        <h2>Please login to view notifications</h2>
        <Link href="/login" className="button">Login</Link>
      </div>
    );
  }

  return (
    <>
      <div className="actions mb-5">
        <h1>Notifications</h1>
        <button onClick={markAllRead}>Mark All as Read</button>
      </div>

      {error && <p className="error">{error}</p>}

      {notifications.length === 0 && (
        <div className="card">No notifications yet.</div>
      )}

      {notifications.map((notification) => (
        <article className="card" key={notification.id}>
          <span className="tag">{notification.type}</span>

          {!notification.isRead && (
            <span className="tag">Unread</span>
          )}

          <h2>{notification.title}</h2>
          <p>{notification.body}</p>

          <p className="muted">
            {new Date(notification.createdAt).toLocaleString()}
          </p>

          <div className="actions">
            {!notification.isRead && (
              <button onClick={() => markRead(notification.id)}>
                Mark as Read
              </button>
            )}

            {notification.link && (
              <Link
                href={notification.link}
                className="text-indigo-600"
              >
                View
              </Link>
            )}
          </div>
        </article>
      ))}
    </>
  );
}