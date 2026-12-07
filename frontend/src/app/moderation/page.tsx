"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ModerationPage() {
  const { user, token, loading } = useAuth();
  const [flags, setFlags] = useState<any[]>([]);
  const [error, setError] = useState("");

  const allowed =
    user?.role === "ADMIN" ||
    user?.role === "MODERATOR";

  async function loadQueue() {
    if (!token || !allowed) return;

    try {
      setFlags(
        await api("/moderation/queue", {}, token)
      );
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    loadQueue();
  }, [token, allowed]);

  async function review(
    id: string,
    status: "RESOLVED" | "DISMISSED"
  ) {
    const resolution = window.prompt(
      "Enter review notes:"
    );

    if (resolution === null) return;

    try {
      await api(
        `/moderation/flags/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            resolution,
          }),
        },
        token!
      );

      await loadQueue();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) return <p>Loading...</p>;

  if (!allowed) {
    return <h2>Moderator access required</h2>;
  }

  return (
    <>
      <section className="hero">
        <h1>Moderation Dashboard</h1>
        <p>Review and manage reported content.</p>
      </section>

      {error && <p className="error">{error}</p>}

      <button onClick={loadQueue}>
        Refresh Queue
      </button>

      <h2 className="mt-5">
        Pending Reports ({flags.length})
      </h2>

      {flags.length === 0 && (
        <div className="card">
          No pending reports.
        </div>
      )}

      {flags.map((flag) => (
        <article className="card" key={flag.id}>
          <span className="tag">{flag.reason}</span>
          <span className="tag">{flag.status}</span>

          <h2>
            {flag.post?.title ||
              "Reported comment or message"}
          </h2>

          <p>
            {flag.post?.content ||
              flag.comment?.content ||
              flag.message?.content}
          </p>

          <p>
            <strong>Reported by: </strong>
            {flag.reporter?.username}
          </p>

          <p>
            <strong>Reason: </strong>
            {flag.description}
          </p>

          <div className="actions">
            <button
              onClick={() =>
                review(flag.id, "RESOLVED")
              }
            >
              Resolve
            </button>

            <button
              className="secondary"
              onClick={() =>
                review(flag.id, "DISMISSED")
              }
            >
              Dismiss
            </button>
          </div>
        </article>
      ))}
    </>
  );
}