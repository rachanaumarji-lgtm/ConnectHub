"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000/api";

type StoredFile = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

export default function FilesPage() {
  const { user, token, loading } = useAuth();

  const [files, setFiles] = useState<StoredFile[]>([]);
  const [selected, setSelected] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadFiles() {
    if (!token) return;

    try {
      setFiles(await api("/storage", {}, token));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    loadFiles();
  }, [token]);

  async function upload() {
    if (!selected || !token) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const form = new FormData();
      form.append("file", selected);

      const response = await fetch(
        `${API_URL}/storage/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: form,
        }
      );

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Upload failed");
      }

      setSelected(null);
      setMessage("File uploaded successfully");
      await loadFiles();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function download(file: StoredFile) {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_URL}/storage/${file.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Download failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = file.originalName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!token) return;
    if (!window.confirm("Delete this file?")) return;

    try {
      await api(
        `/storage/${id}`,
        { method: "DELETE" },
        token
      );

      setMessage("File deleted");
      await loadFiles();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) return <p>Loading...</p>;

  if (!user) {
    return (
      <div className="card">
        <h2>Please login to manage files</h2>
        <Link href="/login">Login</Link>
      </div>
    );
  }

  return (
    <>
      <section className="hero">
        <h1>My Files</h1>
        <p>Upload and manage your private files.</p>
      </section>

      <section className="card">
        <h2>Upload File</h2>

        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,.txt"
          onChange={(e) =>
            setSelected(e.target.files?.[0] || null)
          }
        />

        <p className="muted">
          Maximum file size: 10 MB
        </p>

        <button
          disabled={!selected || busy}
          onClick={upload}
        >
          {busy ? "Uploading..." : "Upload File"}
        </button>

        {message && <p>{message}</p>}
        {error && <p className="error">{error}</p>}
      </section>

      <h2 className="mt-5">
        Uploaded Files ({files.length})
      </h2>

      {files.length === 0 && (
        <div className="card">
          No files uploaded yet.
        </div>
      )}

      {files.map((file) => (
        <article className="card" key={file.id}>
          <h3>{file.originalName}</h3>

          <p>{(file.size / 1024).toFixed(2)} KB</p>

          <p className="muted">
            {new Date(file.createdAt).toLocaleString()}
          </p>

          <div className="actions">
            <button onClick={() => download(file)}>
              Download
            </button>

            <button
              className="secondary"
              onClick={() => remove(file.id)}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </>
  );
}