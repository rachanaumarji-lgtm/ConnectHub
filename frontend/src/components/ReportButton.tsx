"use client";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ReportButton({
  target,
  id,
}: {
  target: "postId" | "commentId" | "messageId";
  id: string;
}) {
  const { token } = useAuth();

  if (!token) return null;

  async function report() {
    const description = window.prompt(
      "Why are you reporting this content?"
    );

    if (description === null) return;

    try {
      await api(
        "/moderation/flags",
        {
          method: "POST",
          body: JSON.stringify({
            [target]: id,
            reason: "OTHER",
            description,
          }),
        },
        token!
      );

      alert("Report submitted successfully.");
    } catch (error) {
      alert((error as Error).message);
    }
  }

  return (
    <button
      type="button"
      className="secondary"
      onClick={report}
    >
      Report
    </button>
  );
}