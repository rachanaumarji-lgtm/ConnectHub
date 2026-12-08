"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type Role = "USER" | "MODERATOR" | "ADMIN";

export default function CreateAccountForm({
  onCreated,
}: {
  onCreated: () => void | Promise<void>;
}) {
  const { user, token } = useAuth();

  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");
  const [role, setRole] = useState<Role>("USER");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function createAccount(e: FormEvent) {
    e.preventDefault();

    if (!token || user?.role !== "ADMIN" || busy) {
      return;
    }

    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (
      new TextEncoder().encode(password).length > 72
    ) {
      setError("Password must not exceed 72 bytes.");
      return;
    }

    const confirmed = window.confirm(
      `Create ${username} with the role ${role}?`
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      await api(
        "/admin/users",
        {
          method: "POST",
          body: JSON.stringify({
            username: username.trim(),
            displayName:
              displayName.trim() || username.trim(),
            email: email.trim(),
            password,
            role,
          }),
        },
        token
      );

      setSuccess(
        `${role} account created successfully!`
      );

      setUsername("");
      setDisplayName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setRole("USER");

      await onCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (user?.role !== "ADMIN") return null;

  return (
    <section className="card">
      <div className="actions">
        <h2>Account Creation</h2>

        <button
          disabled={busy}
          onClick={() => {
            setOpen(!open);
            setError("");
            setSuccess("");
            setPassword("");
            setConfirmPassword("");
          }}
        >
          {open ? "Close Form" : "+ Create New Account"}
        </button>
      </div>

      {open && (
        <form
          onSubmit={createAccount}
          style={{
            display: "grid",
            gap: "14px",
            marginTop: "16px",
          }}
        >
          {error && (
            <p className="error">{error}</p>
          )}

          {success && (
            <p
              role="status"
              style={{
                background: "#dcfce7",
                color: "#15803d",
                padding: "12px",
                borderRadius: "8px",
              }}
            >
              {success}
            </p>
          )}

          <label>
            Username
            <input
              required
              value={username}
              onChange={(e) =>
                setUsername(e.target.value)
              }
              placeholder="Enter username"
              autoComplete="off"
            />
          </label>

          <label>
            Display Name
            <input
              value={displayName}
              onChange={(e) =>
                setDisplayName(e.target.value)
              }
              placeholder="Enter display name"
            />
          </label>

          <label>
            Email Address
            <input
              required
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              placeholder="Enter email"
              autoComplete="off"
            />
          </label>

          <label>
            Password
            <input
              required
              type="password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              placeholder="Enter password"
              autoComplete="new-password"
            />
          </label>

          <label>
            Confirm Password
            <input
              required
              type="password"
              value={confirmPassword}
              onChange={(e) =>
                setConfirmPassword(e.target.value)
              }
              placeholder="Confirm password"
              autoComplete="new-password"
            />
          </label>

          <label>
            Account Role
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as Role)
              }
            >
              <option value="USER">
                Regular User
              </option>

              <option value="MODERATOR">
                Moderator
              </option>

              <option value="ADMIN">
                Administrator
              </option>
            </select>
          </label>

          {role === "ADMIN" && (
            <p style={{ color: "#b45309" }}>
              This account will have full
              administrator privileges.
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
          >
            {busy
              ? "Creating Account..."
              : role === "ADMIN"
              ? "Create Administrator"
              : role === "MODERATOR"
              ? "Create Moderator"
              : "Create User"}
          </button>
        </form>
      )}
    </section>
  );
}