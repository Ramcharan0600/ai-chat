import axios from "axios";

const API_BASE = "/api";

const api = axios.create({ baseURL: API_BASE });

// Attach JWT to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gemini_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("gemini_token");
      localStorage.removeItem("gemini_user");
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

// ─── Auth ────────────────────────────────────────────────────
export const authApi = {
  login: (data) => api.post("/auth/login", data),
  register: (data) => api.post("/auth/register", data),
};

// ─── Chat ────────────────────────────────────────────────────
export const chatApi = {
  getSessions: () => api.get("/chat"),
  getSessionMessages: (sessionId) => api.get(`/chat/${sessionId}`),
  resetSession: (sessionId) => api.post(`/chat/${sessionId}/reset`),

  /**
   * Send a message and stream the response.
   * @param {string} sessionId
   * @param {string} message
   * @param {(fullText: string) => void} onChunk  — called with cumulative text on every chunk
   * @param {(errMsg: string) => void}  onError   — called on failure
   */
  sendMessageStream: async (sessionId, message, onChunk, onError) => {
    const token = localStorage.getItem("gemini_token");

    let response;
    try {
      response = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId, message }),
      });
    } catch (networkErr) {
      onError("Network error — is the backend running?");
      return;
    }

    if (!response.ok) {
      let errMsg = `Server error ${response.status}`;
      try {
        const body = await response.json();
        errMsg = body.error || errMsg;
      } catch {}
      onError(errMsg);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop(); // keep incomplete last line

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const dataStr = line.slice(6).trim();
        if (dataStr === "[DONE]") return;

        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.error) { onError(parsed.error); return; }
          if (parsed.chunk) {
            fullText += parsed.chunk;
            onChunk(fullText);
          }
        } catch {
          // ignore malformed SSE lines
        }
      }
    }
  },
};

export default api;
