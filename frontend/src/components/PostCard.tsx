"use client";
import ReportButton from "@/components/ReportButton";
import Link from "next/link";
import { useState } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function PostCard({ post }: { post: any }) {
  const { token } = useAuth();
  const [score, setScore] = useState(post.score ?? 0);
  const [error, setError] = useState("");

  async function vote(type: "UPVOTE" | "DOWNVOTE") {
    if (!token) {
      setError("Please login to vote.");
      return;
    }

    try {
      const result = await api(
        `/posts/${post.id}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ type }),
        },
        token
      );

      setScore(result.score);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <article className="card">
      <p className="muted">
        @{post.author?.username} · {post.category?.name}
      </p>

      <Link href={`/posts/${post.id}`}>
        <h2>{post.title}</h2>
      </Link>

      <p>{post.content}</p>

      <div>
        {post.tags?.map((item: any) => (
          <span className="tag" key={item.tag.id}>
            #{item.tag.name}
          </span>
        ))}
      </div>

      <div className="actions">
        <button
          className="secondary"
          onClick={() => vote("UPVOTE")}
          aria-label="Upvote"
        >
          <ThumbsUp size={17} />
        </button>

        <strong>{score}</strong>

        <button
          className="secondary"
          onClick={() => vote("DOWNVOTE")}
          aria-label="Downvote"
        >
          <ThumbsDown size={17} />
        </button>

        <Link
          href={`/posts/${post.id}`}
          className="text-indigo-600"
        >
          View discussion
        </Link>
        <ReportButton target="postId" id={post.id} />
      </div>

      {error && <p className="error">{error}</p>}
    </article>
  );
}