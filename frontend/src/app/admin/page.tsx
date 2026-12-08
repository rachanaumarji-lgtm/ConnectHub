"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import CreateAccountForm from "@/components/CreateAccountForm";
type Role = "USER" | "MODERATOR" | "ADMIN";

type ManagedUser = {
  id: string;
  username: string;
  email: string;
  displayName: string | null;
  role: Role;
  isSuspended: boolean;
  createdAt: string;
  lastSeenAt: string | null;
};

type Stats = {
  totalUsers: number;
  admins: number;
  moderators: number;
  regularUsers: number;
  suspendedUsers: number;
  activeUsers: number;
};

export default function AdminPage() {
  const { user, token, loading } = useAuth();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(false);

  const allowed = user?.role === "ADMIN";

  const loadDashboard = useCallback(async () => {
    if (!token || !allowed) return;

    setFetching(true);
    setError("");

    try {
      const [userData, statsData] = await Promise.all([
        api<ManagedUser[]>("/admin/users", {}, token),
        api<Stats>("/admin/stats", {}, token),
      ]);

      setUsers(userData);
      setStats(statsData);
    } catch (err) {
      setUsers([]);
      setStats(null);
      setError((err as Error).message);
    } finally {
      setFetching(false);
    }
  }, [token, allowed]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function changeRole(
    account: ManagedUser,
    role: Role
  ) {
    if (!token || !allowed || busy) return;
    if (account.role === role) return;

    const confirmed = window.confirm(
      `Change ${account.username}'s role to ${role}?`
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await api(
        `/admin/users/${account.id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role }),
        },
        token
      );

      setSuccess(
        `${account.username}'s role updated successfully.`
      );

      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleSuspension(account: ManagedUser) {
    if (!token || !allowed || busy) return;

    const isSuspended = !account.isSuspended;

    const action = isSuspended
      ? "suspend"
      : "reactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${account.username}?`
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await api(
        `/admin/users/${account.id}/suspension`,
        {
          method: "PATCH",
          body: JSON.stringify({ isSuspended }),
        },
        token
      );

      setSuccess(
        `${account.username} ${
          isSuspended ? "suspended" : "reactivated"
        } successfully.`
      );

      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const filteredUsers = users.filter((account) => {
    const query = search.trim().toLowerCase();

    const matchesSearch =
      account.username.toLowerCase().includes(query) ||
      account.email.toLowerCase().includes(query) ||
      (account.displayName || "")
        .toLowerCase()
        .includes(query);

    const matchesRole =
      roleFilter === "ALL" ||
      account.role === roleFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" &&
        !account.isSuspended) ||
      (statusFilter === "SUSPENDED" &&
        account.isSuspended);

    return (
      matchesSearch &&
      matchesRole &&
      matchesStatus
    );
  });

  if (loading) return <p>Loading...</p>;

  if (!allowed) {
    return (
      <div className="card">
        <h2>Administrator access required</h2>
        <p>
          You do not have permission to access this page.
        </p>
      </div>
    );
  }

  const statCards = stats
    ? [
        { label: "Total Users", value: stats.totalUsers },
        { label: "Administrators", value: stats.admins },
        { label: "Moderators", value: stats.moderators },
        { label: "Regular Users", value: stats.regularUsers },
        { label: "Active Accounts", value: stats.activeUsers },
        { label: "Suspended Accounts", value: stats.suspendedUsers },
      ]
    : [];

  return (
    <>
      <section className="hero">
        <span className="tag">ADMIN</span>
        <h1>Admin Dashboard</h1>
        <p>
          Manage users, permissions and account security.
        </p>
      </section>

      {error && <p className="error">{error}</p>}

      {success && (
        <p
          role="status"
          style={{
            color: "#15803d",
            background: "#dcfce7",
            padding: "12px",
            borderRadius: "8px",
          }}
        >
          {success}
        </p>
      )}

      <div className="actions">
        <button
          onClick={loadDashboard}
          disabled={busy || fetching}
        >
          {fetching ? "Refreshing..." : "Refresh Dashboard"}
        </button>
      </div>

      <h2>Platform Overview</h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        {statCards.map((stat) => (
          <article
            className="card"
            key={stat.label}
          >
            <p>{stat.label}</p>
            <h1>{stat.value}</h1>
          </article>
        ))}
      </div>

      <CreateAccountForm onCreated={loadDashboard} />

<h2>User Management</h2>

      <div className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <input
            type="search"
            placeholder="Search username or email..."
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: "1",
              minWidth: "180px",
            }}
          />

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value)
            }
          >
            <option value="ALL">All Roles</option>
            <option value="USER">User</option>
            <option value="MODERATOR">Moderator</option>
            <option value="ADMIN">Admin</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value)
            }
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      <p>
        Showing {filteredUsers.length} of {users.length} users
      </p>

      {fetching && <p>Loading users...</p>}

      {!fetching &&
        !error &&
        filteredUsers.length === 0 && (
          <div className="card">
            No matching users found.
          </div>
        )}

      {filteredUsers.map((account) => {
        const isSelf = account.id === user?.id;

        return (
          <article className="card" key={account.id}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span
                className="tag"
                style={{
                  background:
                    account.role === "ADMIN"
                      ? "#7c3aed"
                      : account.role === "MODERATOR"
                      ? "#2563eb"
                      : "#64748b",
                  color: "#ffffff",
                }}
              >
                {account.role}
              </span>

              <span
                className="tag"
                style={{
                  background: account.isSuspended
                    ? "#fee2e2"
                    : "#dcfce7",
                  color: account.isSuspended
                    ? "#b91c1c"
                    : "#15803d",
                }}
              >
                {account.isSuspended
                  ? "SUSPENDED"
                  : "ACTIVE"}
              </span>

              {isSelf && (
                <span className="tag">YOUR ACCOUNT</span>
              )}
            </div>

            <h2>
              {account.displayName || account.username}
            </h2>

            <p>
              <strong>Username: </strong>
              {account.username}
            </p>

            <p>
              <strong>Email: </strong>
              {account.email}
            </p>

            <p>
              <strong>Joined: </strong>
              {new Date(
                account.createdAt
              ).toLocaleDateString()}
            </p>

            <p>
              <strong>Last seen: </strong>
              {account.lastSeenAt
                ? new Date(
                    account.lastSeenAt
                  ).toLocaleString()
                : "Not recorded"}
            </p>

            {isSelf ? (
              <p>Your administrator account is protected.</p>
            ) : (
              <div className="actions">
                <select
                  aria-label={`Role for ${account.username}`}
                  value={account.role}
                  disabled={busy || fetching}
                  onChange={(e) =>
                    changeRole(
                      account,
                      e.target.value as Role
                    )
                  }
                >
                  <option value="USER">User</option>
                  <option value="MODERATOR">Moderator</option>
                  <option value="ADMIN">Admin</option>
                </select>

                <button
                  disabled={busy || fetching}
                  onClick={() =>
                    toggleSuspension(account)
                  }
                  style={{
                    background: account.isSuspended
                      ? "#15803d"
                      : "#dc2626",
                    color: "#ffffff",
                  }}
                >
                  {account.isSuspended
                    ? "Reactivate Account"
                    : "Suspend Account"}
                </button>
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}