# Typing Speed Game — Full Stack Application

A clean, production-minded full-stack application built for testing typing speed across 20 randomly generated characters. Built with React, TypeScript, GraphQL Yoga, Prisma, and PostgreSQL.

---

## 🚀 Features

### Frontend (Client)
- **Real-Time Input Listener:** Tracks global keyboard inputs with hidden input auto-focus maintenance.
- **Game Mechanics:** 
  - Starts timer at `0.0s` upon pressing the first key.
  - Generates 20 random uppercase alphabets (`[A-Z]`).
  - Progress tracker showing real-time completion status (e.g., `10 / 20`).
  - **0.5-second penalty** automatically added for every incorrect key press.
  - Visual flash/bounce error feedback on miskeys.
- **Score Persistence & Local Tracking:**
  - Persists personal best scores locally in `localStorage`.
  - Compares completed games with previous best score to display **Success / New Personal Best** or **Try Again**.
- **User Authentication UI:** Registration and Login forms to persist scores to the backend database.
- **Global Leaderboard:** Live fetching and display of top scores across registered users.

### Backend (GraphQL API & Database)
- **GraphQL Yoga API:** Built using Bun/Node.js, TypeScript, and GraphQL Yoga.
- **Database ORM:** Managed via **Prisma ORM** with PostgreSQL.
- **Authentication:** Secure user signup and login with hashed passwords (`bcryptjs`) and JSON Web Tokens (`JWT`).
- **Data Persistence:** Records completed game scores, accuracy percentages, and user relationships.
- **Error Handling:** Meaningful GraphQL error responses for validation, unique constraints, and unauthorized access.
- **Automated Integration Testing:** Integration testing setup covering authentication and database mutations.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Lucide React, Canvas Confetti |
| **Backend API** | Bun / Node.js, TypeScript, GraphQL Yoga |
| **ORM & DB** | Prisma ORM, PostgreSQL (Hosted via Neon / Docker) |
| **Auth & Utilities** | JWT (`jsonwebtoken`), `bcryptjs` |

---

## 📁 Repository Structure

```text
typing-speed-game/
├── docker-compose.yml        # PostgreSQL service definition
├── README.md                 # Project documentation
├── backend/                  # GraphQL API & Prisma ORM
│   ├── prisma/
│   │   ├── schema.prisma     # Database schema definition
│   │   └── migrations/       # SQL migrations
│   ├── src/
│   │   ├── index.ts          # Server entrypoint & Bun setup
│   │   ├── schema.ts         # GraphQL typeDefs & resolvers
│   │   ├── context.ts        # GraphQL context & auth decoder
│   │   └── utils/
│   │       └── auth.ts       # Password hashing & JWT helpers
│   ├── tests/
│   │   └── game.test.ts      # Automated integration tests
│   └── package.json
└── frontend/                 # React + Vite application
    ├── src/
    │   ├── App.tsx           # Main application dashboard
    │   ├── hooks/
    │   │   └── useTypingGame.ts # Custom typing engine hook
    │   └── lib/
    │       └── graphql.ts    # Lightweight GraphQL fetch client
    └── package.json