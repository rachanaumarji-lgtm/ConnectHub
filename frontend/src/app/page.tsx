"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import PostCard from "@/components/PostCard";

export default function Home() {
  const { user, token } = useAuth();

  const [posts, setPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tags, setTags] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function loadPosts() {
    try {
      const data = await api("/posts?limit=50");
      setPosts(data.data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    loadPosts();

    api("/categories")
      .then((data) => {
        setCategories(data);
        setCategoryId(data[0]?.id || "");
      })
      .catch((err) => setError(err.message));
  }, []);

  async function createPost(e: FormEvent) {
    e.preventDefault();

    if (!token) return;

    try {
      await api(
        "/posts",
        {
          method: "POST",
          body: JSON.stringify({
            title,
            content,
            categoryId,
            tags: tags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          }),
        },
        token
      );

      setTitle("");
      setContent("");
      setTags("");
      setShowForm(false);
      setError("");
      await loadPosts();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function searchPosts(e: FormEvent) {
    e.preventDefault();

    try {
      if (!query.trim()) {
        await loadPosts();
        return;
      }

      const result = await api(
        `/search/posts?q=${encodeURIComponent(query)}`
      );

      const detailedPosts = await Promise.all(
        result.hits.map((post: any) =>
          api(`/posts/${post.id}`)
        )
      );

      setPosts(detailedPosts);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Welcome to ConnectHub</h1>
        <p>Connect, discuss, share and chat in real time.</p>

        {user ? (
          <button
            className="secondary mt-4"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? "Cancel" : "Create a Post"}
          </button>
        ) : (
          <Link href="/register" className="button mt-4">
            Join the Community
          </Link>
        )}
      </section>

      <form onSubmit={searchPosts} className="card">
        <input
          placeholder="Search community discussions..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="actions">
          <button>Search</button>

          <button
            type="button"
            className="secondary"
            onClick={() => {
              setQuery("");
              loadPosts();
            }}
          >
            Clear
          </button>
        </div>
      </form>

      {showForm && user && (
        <form onSubmit={createPost} className="card">
          <h2>Create a discussion</h2>

          <input
            placeholder="Post title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            minLength={3}
            required
          />

          <textarea
            placeholder="What would you like to discuss?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={5}
            required
          />

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          <input
            placeholder="Tags separated by commas"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />

          <button>Publish Post</button>
        </form>
      )}

      {error && <p className="error">{error}</p>}

      <h2>Community Discussions</h2>

      {posts.length === 0 && <p>No posts found.</p>}

      {posts.map((post) => (
        <PostCard
          key={`${post.id}-${post.score}`}
          post={post}
        />
      ))}
    </>
  );
}