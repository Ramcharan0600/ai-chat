# Gemini AI Chat Assistant — MERN Stack

A standalone AI Chat Assistant Web App built with the **MERN stack** (MongoDB, Express, React, Node.js) and integrated with **Google Gemini API**.

## Features

- 💬 Real-time chat interface with message bubbles
- 🤖 Powered by Google Gemini (`gemini-1.5-flash`)
- 🧠 Conversation history stored in **MongoDB** (persists across sessions)
- 🆕 In-memory cache of active sessions for fast responses
- 🔐 API key managed via environment variables
- 🌐 CORS enabled
- 🎨 Clean modern UI

## Project Structure

```
gemini-chatbot-mern/
├── backend/          # Express + Node.js + MongoDB + Gemini
│   ├── server.js
│   ├── models/Conversation.js
│   ├── routes/chat.js
│   ├── package.json
│   └── .env.example
└── frontend/         # React (Vite)
    ├── src/
    │   ├── App.jsx
    │   ├── App.css
    │   └── main.jsx
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## Prerequisites

- **Node.js** ≥ 18
- **MongoDB** running locally (`mongodb://localhost:27017`) OR a MongoDB Atlas connection string
- A **Google Gemini API key** — get one free at: https://aistudio.google.com/app/apikey

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and fill in:

```
PORT=5000
MONGO_URI=mongodb://localhost:27017/gemini-chat
GEMINI_API_KEY=your_google_gemini_api_key_here
```

Start the backend:

```bash
npm run dev      # with nodemon
# or
npm start
```

The API will be running at `http://localhost:5000`.

### 2. Frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the printed URL (usually `http://localhost:5173`).

## API Endpoints

| Method | Endpoint                  | Description                       |
| ------ | ------------------------- | --------------------------------- |
| POST   | `/api/chat`               | Send a message, get AI reply      |
| GET    | `/api/chat/:sessionId`    | Get conversation history          |
| POST   | `/api/chat/:sessionId/reset` | Clear a conversation           |
| GET    | `/api/health`             | Health check                      |

### Example request

```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"abc123","message":"Hello!"}'
```

## How to add your Gemini API key

1. Visit https://aistudio.google.com/app/apikey
2. Click **"Create API key"**
3. Copy the key
4. Paste it into `backend/.env` as the value of `GEMINI_API_KEY`
5. Restart the backend server

## Tech Stack

- **MongoDB** — conversation persistence
- **Express** — REST API
- **React + Vite** — frontend
- **Node.js** — runtime
- **@google/generative-ai** — official Gemini SDK
- **Mongoose**, **CORS**, **dotenv**

## License

MIT
