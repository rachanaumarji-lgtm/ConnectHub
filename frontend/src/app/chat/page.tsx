"use client";

import ReportButton from "@/components/ReportButton";

import {
  useEffect,
  useState,
  useRef,
  FormEvent,
} from "react";

import Link from "next/link";
import { io, Socket } from "socket.io-client";

import { api, SOCKET_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ChatPage() {
  const { user, token, loading } = useAuth();

  const [rooms, setRooms] = useState<any[]>([]);
  const [roomId, setRoomId] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [content, setContent] = useState("");
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false);
  const [typing, setTyping] = useState("");
  const [error, setError] = useState("");
  const [roomName, setRoomName] = useState("");
  const [memberId, setMemberId] = useState("");

  const socketRef = useRef<Socket | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadRooms() {
    if (!token) return;

    try {
      const data = await api("/chat/rooms", {}, token);
      setRooms(data);

      const requestedRoom = new URLSearchParams(
        window.location.search
      ).get("roomId");

      setRoomId((current) =>
        current ||
        data.find((room: any) => room.id === requestedRoom)?.id ||
        data[0]?.id ||
        ""
      );
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    loadRooms();
  }, [token]);

  useEffect(() => {
    if (!token || !roomId) return;

    let active = true;

    setMessages([]);
    setJoined(false);
    setTyping("");

    const socket = io(`${SOCKET_URL}/chat`, {
      auth: { token },
      transports: ["websocket"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);

      socket.timeout(5000).emit(
        "conversation:join",
        { roomId },
        async (err: Error | null, response: any) => {
          if (!active) return;

          if (err || !response?.success) {
            setError("Unable to join room");
            return;
          }

          setJoined(true);

          try {
            const history = await api<any[]>(
              `/chat/rooms/${roomId}/messages`,
              {},
              token
            );

            if (!active) return;

            setMessages((current) => {
              const merged = new Map(
                [...history, ...current].map((message) => [
                  message.id,
                  message,
                ])
              );

              return Array.from(merged.values()).sort(
                (a, b) =>
                  new Date(a.createdAt).getTime() -
                  new Date(b.createdAt).getTime()
              );
            });
          } catch (err) {
            if (active) setError((err as Error).message);
          }
        }
      );
    });

    socket.on("message:new", (message) => {
      if (!active || message.roomId !== roomId) return;

      setMessages((current) =>
        current.some((item) => item.id === message.id)
          ? current
          : [...current, message]
      );

      setTyping("");
    });

    socket.on("typing:start", (data) => {
      if (data.roomId !== roomId) return;

      setTyping(`${data.username} is typing...`);

      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }

      typingTimer.current = setTimeout(
        () => setTyping(""),
        3000
      );
    });

    socket.on("typing:stop", () => setTyping(""));

    socket.on("connect_error", (err) => {
      setError(err.message);
      setConnected(false);
      setJoined(false);
    });

    socket.on("exception", (data) => {
      setError(data.message || "Chat error");
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setJoined(false);
    });

    return () => {
      active = false;

      if (socket.connected) {
        socket.emit("conversation:leave", { roomId });
      }

      socket.disconnect();
      socketRef.current = null;

      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }
    };
  }, [token, roomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function sendMessage(e: FormEvent) {
    e.preventDefault();

    if (!content.trim() || !joined || !socketRef.current) {
      return;
    }

    const text = content.trim();

    socketRef.current.timeout(5000).emit(
      "message:send",
      {
        roomId,
        content: text,
        clientMessageId: crypto.randomUUID(),
      },
      (err: Error | null, response: any) => {
        if (err || !response?.success) {
          setError("Message delivery could not be confirmed");
          return;
        }

        setContent((current) =>
          current.trim() === text ? "" : current
        );

        setError("");
      }
    );
  }

  async function createRoom(e: FormEvent) {
    e.preventDefault();

    if (!token) return;

    try {
      const room = await api(
        "/chat/rooms",
        {
          method: "POST",
          body: JSON.stringify({
            name: roomName,
            type: "GROUP",
            memberIds: memberId.trim()
              ? [memberId.trim()]
              : [],
          }),
        },
        token
      );

      await loadRooms();
      setRoomId(room.id);
      setRoomName("");
      setMemberId("");
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function createDirectRoom() {
    if (!token || !memberId.trim()) return;

    try {
      const room = await api(
        "/chat/rooms/direct",
        {
          method: "POST",
          body: JSON.stringify({
            userId: memberId.trim(),
          }),
        },
        token
      );

      await loadRooms();
      setRoomId(room.id);
      setMemberId("");
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) return <p>Loading...</p>;

  if (!user) {
    return (
      <div className="card">
        <h2>Please login to access chat</h2>
        <Link href="/login" className="button">
          Login
        </Link>
      </div>
    );
  }

  const selectedRoom = rooms.find(
    (room) => room.id === roomId
  );

  return (
    <>
      <h1>Real-time Chat</h1>

      <div className="chat-layout">
        <aside className="card">
          <h2>Your Rooms</h2>

          {rooms.map((room) => (
            <button
              key={room.id}
              className={`room ${
                room.id === roomId ? "" : "secondary"
              }`}
              onClick={() => setRoomId(room.id)}
            >
              {room.name || "Direct Message"}
            </button>
          ))}

          <form onSubmit={createRoom} className="mt-5">
            <h3>Create Room</h3>

            <input
              placeholder="Room name"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              required
            />

            <input
              placeholder="Other user's ID (optional)"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
            />

            <button>Create Room</button>
          </form>

          <button
            className="secondary mt-3"
            disabled={!memberId.trim()}
            onClick={createDirectRoom}
          >
            Start Direct Message
          </button>
        </aside>

        <section className="card">
          <h2>
            {selectedRoom?.name ||
              (roomId ? "Direct Message" : "Select a room")}
          </h2>

          <p className="muted">
            {connected && joined
              ? "Connected"
              : "Not connected to room"}
          </p>

          <div className="messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`message ${
                  message.senderId === user.id ? "mine" : ""
                }`}
              >
                <strong>{message.sender?.username}</strong>

                <p>{message.content}</p>

                <ReportButton
                  target="messageId"
                  id={message.id}
                />
              </div>
            ))}

            <div ref={bottomRef} />
          </div>

          <p className="muted">{typing}</p>

          <form onSubmit={sendMessage}>
            <input
              placeholder="Type a message..."
              value={content}
              disabled={!joined}
              onChange={(e) => {
                setContent(e.target.value);

                socketRef.current?.emit(
                  e.target.value
                    ? "typing:start"
                    : "typing:stop",
                  { roomId }
                );
              }}
            />

            <button disabled={!joined || !content.trim()}>
              Send Message
            </button>
          </form>

          {error && <p className="error">{error}</p>}
        </section>
      </div>
    </>
  );
}