import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import Sidebar from "./components/Sidebar";
import Login from "./components/Login";
import Signup from "./components/Signup";
import { chatApi, authApi } from "./services/api";

function generateSessionId() {
  return "session_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("gemini_user")); } catch { return null; }
  });
  const [authMode, setAuthMode] = useState("login");
  const [sessionId, setSessionId] = useState(
    () => localStorage.getItem("gemini_session_id") || generateSessionId()
  );
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  // Load sessions when user logs in
  useEffect(() => {
    if (user) fetchSessions();
  }, [user]);

  // Load messages when session changes
  useEffect(() => {
    if (!user || !sessionId) return;
    localStorage.setItem("gemini_session_id", sessionId);
    chatApi
      .getSessionMessages(sessionId)
      .then((res) => setMessages(res.data.messages || []))
      .catch(() => setMessages([]));
  }, [sessionId, user]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const fetchSessions = async () => {
    try {
      const res = await chatApi.getSessions();
      setSessions(res.data);
    } catch {}
  };

  const handleAuthSuccess = (data) => {
    localStorage.setItem("gemini_token", data.token);
    localStorage.setItem("gemini_user", JSON.stringify(data.user));
    setUser(data.user);
  };

  const handleLogout = () => {
    localStorage.removeItem("gemini_token");
    localStorage.removeItem("gemini_user");
    localStorage.removeItem("gemini_session_id");
    setUser(null);
    setSessions([]);
    setMessages([]);
    setSessionId(generateSessionId());
  };

  const handleNewChat = () => {
    const newId = generateSessionId();
    setSessionId(newId);
    setMessages([]);
    setError("");
  };

  const resetChat = async () => {
    if (!confirm("Clear this conversation?")) return;
    try {
      await chatApi.resetSession(sessionId);
      setMessages([]);
      fetchSessions();
    } catch (err) {
      setError(err.message);
    }
  };

  const sendMessage = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    // Append empty model bubble immediately
    setMessages((m) => [...m, { role: "model", content: "" }]);

    await chatApi.sendMessageStream(
      sessionId,
      text,
      (fullText) => {
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy.length - 1;
          if (copy[last]?.role === "model") {
            copy[last] = { ...copy[last], content: fullText };
          }
          return copy;
        });
      },
      (errMsg) => {
        setError(errMsg);
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy.length - 1;
          if (copy[last]?.role === "model") {
            copy[last] = { ...copy[last], content: `⚠️ ${errMsg}` };
          }
          return copy;
        });
      }
    );

    setLoading(false);
    fetchSessions();
  };

  // ── Auth screens ────────────────────────────────────────────
  if (!user) {
    return authMode === "login" ? (
      <Login
        onLogin={handleAuthSuccess}
        onSwitchToSignup={() => setAuthMode("signup")}
      />
    ) : (
      <Signup
        onSignup={() => {
          setAuthMode("login");
          alert("✅ Registration successful! Please login with your credentials.");
        }}
        onSwitchToLogin={() => setAuthMode("login")}
      />
    );
  }

  // ── Main app ────────────────────────────────────────────────
  return (
    <div className="app">
      <Sidebar
        sessions={sessions}
        currentSessionId={sessionId}
        onSelectSession={(id) => { setSessionId(id); setError(""); }}
        onNewChat={handleNewChat}
        user={user}
        onLogout={handleLogout}
      />

      <div className="main-container">
        <header className="header">
          <div className="header-left">
            <div className="logo">✨</div>
            <div>
              <h1>Gemini Chat</h1>
              <p className="subtitle">Powered by Google Gemini · MERN</p>
            </div>
          </div>
          <button className="reset-btn" onClick={resetChat}>Reset Chat</button>
        </header>

        <main className="chat-area">
          {messages.length === 0 && !loading && (
            <div className="empty">
              <div className="empty-icon">💬</div>
              <h2>Start a conversation</h2>
              <p>Ask me anything — your history is saved automatically.</p>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`bubble-row ${m.role}`}>
              <div className="avatar">{m.role === "user" ? "🧑" : "🤖"}</div>
              <div className={`bubble ${m.role}`}>
                {m.role === "user" ? (
                  m.content
                ) : m.content === "" && loading ? (
                  <span className="typing-dots">
                    <span /><span /><span />
                  </span>
                ) : (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || "");
                        return !inline && match ? (
                          <SyntaxHighlighter
                            style={vscDarkPlus}
                            language={match[1]}
                            PreTag="div"
                            {...props}
                          >
                            {String(children).replace(/\n$/, "")}
                          </SyntaxHighlighter>
                        ) : (
                          <code className={className} {...props}>{children}</code>
                        );
                      },
                    }}
                  >
                    {m.content}
                  </ReactMarkdown>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </main>

        {error && <div className="error-bar">⚠️ {error}</div>}

        <form className="input-area" onSubmit={sendMessage}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            disabled={loading}
            autoFocus
          />
          <button type="submit" disabled={loading || !input.trim()}>
            {loading ? "..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
