"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageCircle,
  Bell,
  Users,
  ShieldCheck,
} from "lucide-react";
import { io } from "socket.io-client";

import { useAuth } from "@/lib/auth";
import { api, SOCKET_URL } from "@/lib/api";

export default function Header() {
  const { user, token, logout, loading } = useAuth();
  const [unread, setUnread] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (!token) return;

    function refreshCount() {
      api("/notifications/unread-count", {}, token!)
        .then((data) => setUnread(data.count))
        .catch(console.error);
    }

    refreshCount();

    const socket = io(`${SOCKET_URL}/notify`, {
      auth: { token },
      transports: ["websocket"],
    });

    socket.on("notification:connected", refreshCount);
    socket.on("notification:new", refreshCount);

    window.addEventListener(
      "notifications-updated",
      refreshCount
    );

    return () => {
      socket.disconnect();

      window.removeEventListener(
        "notifications-updated",
        refreshCount
      );
    };
  }, [token]);

  return (
    <header className="header">
      <nav className="nav">
        <Link href="/" className="brand">
          <Users size={26} />
          ConnectHub
        </Link>

        <div className="nav-links">
          <Link href="/">Forum</Link>

          {user && (
            <>
              <Link href="/chat">
                <MessageCircle size={18} /> Chat
              </Link>

              <Link href="/notifications">
                <Bell size={18} />
                Notifications {unread > 0 && `(${unread})`}
              </Link>

              {(user.role === "ADMIN" ||
                user.role === "MODERATOR") && (
                <Link href="/moderation">
                  Moderation
                </Link>
              )}

              {user.role === "ADMIN" && (
                <Link href="/admin">
                  <ShieldCheck size={18} />
                  Admin Dashboard
                </Link>
              )}

              <Link href="/files">My Files</Link>

              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                @{user.username}

                <span
                  style={{
                    background:
                      user.role === "ADMIN"
                        ? "#7c3aed"
                        : user.role === "MODERATOR"
                        ? "#2563eb"
                        : "#64748b",
                    color: "#ffffff",
                    padding: "3px 8px",
                    borderRadius: "12px",
                    fontSize: "10px",
                    fontWeight: "bold",
                  }}
                >
                  {user.role}
                </span>
              </span>

              <button
                onClick={() => {
                  logout();
                  setUnread(0);
                  router.push("/login");
                }}
              >
                Logout
              </button>
            </>
          )}

          {!user && !loading && (
            <>
              <Link href="/login">Login</Link>
              <Link href="/register">Register</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}