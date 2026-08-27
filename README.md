# Full-Stack Typing Speed Game

A responsive, real-time Typing Speed Game built to evaluate user typing accuracy, speed, and penalties. Built with a modern TypeScript stack, containerized with Docker, and exposed via a GraphQL API with PostgreSQL persistence.

---

## Tech Stack

* **Frontend**: React, Vite, TypeScript, Tailwind CSS, Lucide React, Canvas Confetti
* **Backend**: Node.js / Bun, GraphQL Yoga, Prisma ORM, TypeScript
* **Database**: PostgreSQL
* **Containerization**: Docker Compose

---

## Features

* **Real-time Gameplay**: 20 randomly generated alphabets with a 0-second live timer.
* **Accuracy & Penalty Calculations**: Tracks correct character keypresses and applies a **+0.5s penalty** for every incorrect attempt.
* **Persistent Authentication**: User Registration & Login using JWT authentication and Bcrypt password hashing.
* **Game Metrics History**: Stores and fetches previous scores, accuracy percentages, wrong attempt counts, and penalty times.
* **Global Leaderboard**: Displays top player rankings sorted by completion time.
* **User Isolation**: Secure GraphQL context ensures users only access their personal attempt history.

---

## Project Structure

typing-speed-game/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── db.ts
│   │   ├── index.ts
│   │   └── schema.ts
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── App.tsx
│   │   └── graphql.ts
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── .env.example
└── README.md

---

## Getting Started

### Prerequisites
* Docker Desktop installed and running on your system.
* Node.js (v18+) if running tests or development scripts outside Docker.

---

### Step 1: Environment Setup

Clone the repository and set up your environment variables:

    cp .env.example .env

Ensure your `.env` contains the default values:

    POSTGRES_USER=postgres
    POSTGRES_PASSWORD=postgres
    POSTGRES_DB=typing_game
    DATABASE_URL="postgresql://postgres:postgres@db:5432/typing_game?schema=public"
    JWT_SECRET="supersecretkey"
    PORT=4000

---

### Step 2: Run with Docker Compose

Start all services (PostgreSQL database, Backend GraphQL server, and Frontend Vite app):

    docker compose up -d --build

---

### Step 3: Run Database Migrations

Apply the Prisma schema migrations to initialize your PostgreSQL tables inside the container:

    docker compose exec backend npx prisma migrate dev --name init

---

### Step 4: Access the Application

* **Frontend App**: Open http://localhost:5173 in your browser.
* **GraphQL Yoga Playground**: Open http://localhost:4000/graphql to test queries and mutations live.

---

## GraphQL API Schema

### Core Queries & Mutations

    type User {
      id: ID!
      username: String!
      email: String!
    }

    type Game {
      id: ID!
      score: Float!
      accuracy: Float!
      wrongAttempts: Int!
      penaltyTime: Float!
      createdAt: String!
    }

    type LeaderboardEntry {
      id: ID!
      username: String!
      bestScore: Float!
    }

    type AuthPayload {
      token: String!
      user: User!
    }

    type Query {
      me: User
      leaderboard(limit: Int): [LeaderboardEntry!]!
      userBestScore: Float
      userGames: [Game!]!
    }

    type Mutation {
      signup(username: String!, email: String!, password: String!): AuthPayload!
      login(email: String!, password: String!): AuthPayload!
      saveGame(score: Float!, accuracy: Float!, wrongAttempts: Int!, penaltyTime: Float!): Game!
    }

---

## Running Tests

To run the unit test suites covering character validation, penalty additions, and game hook logic:

    # Backend Tests
    cd backend
    npm run test

    # Frontend Tests
    cd frontend
    npm run test

---

## Key Architectural & Technical Decisions

* **GraphQL Yoga & Prisma**: Chosen for schema-first clarity, auto-generated TypeScript database types, and simple JWT context integration.
* **Penalty Logic Design**: Applied server-side and client-side penalty timing (+0.5s per error) directly into total completion time calculations to ensure score integrity across network payloads.
* **Focus Trap Component**: Handled keyboard events via an auto-focusing hidden input field combined with window event listeners, ensuring smooth typing without UI displacement.
* **Multi-Container Docker Architecture**: Separated the database and backend services using Docker Compose to achieve production parity and clean environment reproducible builds.