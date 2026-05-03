import React from "react";

export default function Sidebar({ sessions, currentSessionId, onSelectSession, onNewChat, user, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo">✨</div>
        <h2 className="sidebar-title">Sessions</h2>
      </div>

      <button className="new-chat-btn" onClick={onNewChat}>
        <span className="plus-icon">+</span> New Chat
      </button>
      
      <div className="session-list">
        {sessions.map((s) => (
          <div
            key={s.sessionId}
            className={`session-item ${s.sessionId === currentSessionId ? "active" : ""}`}
            onClick={() => onSelectSession(s.sessionId)}
          >
            <div className="session-indicator"></div>
            <div className="session-title">{s.title}</div>
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="avatar">🧑</div>
          <div className="user-details">
            <span>{user?.name || "Guest User"}</span>
            <button className="logout-link" onClick={onLogout}>Logout</button>
          </div>
        </div>
      </div>
    </aside>
  );
}
