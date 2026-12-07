"use client";

import { useEffect, useState, FormEvent, Suspense } from "react";
import { useParams } from "next/navigation";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import PostCard from "@/components/PostCard";
import ReportButton from "@/components/ReportButton";

function PostDetails() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();

  const [post, setPost] = useState<any>(null);
  const [content, setContent] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadPost() {
    try {
      setPost(await api(`/posts/${id}`));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    loadPost();
  }, [id]);

  async function submitComment(e: FormEvent) {
    e.preventDefault();

    if (!token) return;

    try {
      await api(
        `/posts/${id}/comments`,
        {
          method: "POST",
          body: JSON.stringify({
            content,
            ...(parentId ? { parentId } : {}),
          }),
        },
        token
      );

      setContent("");
      setParentId(null);
      setError("");
      await loadPost();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function renderComments(parent: string | null = null) {
    return post.comments
      ?.filter((comment: any) => comment.parentId === parent)
      .map((comment: any) => (
        <div className="comment" key={comment.id}>
          <strong>@{comment.author.username}</strong>
          <p>{comment.content}</p>
          <ReportButton target="commentId" id={comment.id} />

          {token && (
            <button
              className="secondary"
              onClick={() => setParentId(comment.id)}
            >
              Reply
            </button>
          )}

          {renderComments(comment.id)}
        </div>
      ));
  }

  if (!post) {
    return <p>{error || "Loading discussion..."}</p>;
  }

  return (
    <>
      <PostCard post={post} />

      <section className="card">
        <h2>Comments</h2>

        {renderComments()}

        {token && (
          <form onSubmit={submitComment} className="mt-5">
            {parentId && (
              <p>
                Replying to a comment{" "}
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setParentId(null)}
                >
                  Cancel reply
                </button>
              </p>
            )}

            <textarea
              placeholder="Write your comment..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />

            <button>Submit Comment</button>
          </form>
        )}

        {error && <p className="error">{error}</p>}
      </section>
    </>
  );
}
export default function PostDetailsPage() {
  return (
    <Suspense fallback={<p>Loading discussion...</p>}>
      <PostDetails />
    </Suspense>
  );
}