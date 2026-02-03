# Ledger-Mind 🧠

Ledger-Mind is an AI-powered accounting operations platform designed to automate and streamline financial workflows. It features a natural language, chat-first interface that coexists with powerful dashboards and professional accounting tools.

## 🚀 Core Features

- **AI Chat-First Interface**: Manage invoices, bills, and payments using natural language commands.
- **Accounts Payable (AP)**: Automated vendor bill extraction (OCR), approval workflows, and payment tracking.
- **Accounts Receivable (AR)**: Customer invoice management, status tracking, and follow-ups.
- **General Ledger**: Manual and automated journal entries, trial balance, and real-time ledger updates.
- **Financial Statements**: Dynamic generation of P&L, Balance Sheet, and Cash Flow statements with drill-down capabilities.
- **GST Compliance (India)**: GSTR-2B/2A reconciliation, ITC management, and automated tax categorization.
- **MIS Dashboards**: Real-time KPIs including burn rate, runway, DSO/DPO, and expense trends.
- **Period Close**: Managed closing cycles with task templates and evidence collection.

## 🛠️ Tech Stack

### Frontend
- **Framework**: [React](https://react.dev/) (v18.x)
- **Build Tool**: [Vite](https://vitejs.dev/) (v5.x)
- **State Management**: [TanStack Query](https://tanstack.com/query/latest) (v5.x)
- **Routing**: [Wouter](https://github.com/molecula/wouter)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [Radix UI](https://www.radix-ui.com/) & [shadcn/ui](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Charts**: [Recharts](https://recharts.org/)

### Backend
- **Runtime**: [Node.js](https://nodejs.org/) (v20.x)
- **Framework**: [Express.js](https://expressjs.com/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team/)
- **Database**: [PostgreSQL](https://www.postgresql.org/)
- **AI Integration**: [OpenAI SDK](https://github.com/openai/openai-node) (GPT-4o)
- **Job Scheduling**: [node-cron](https://github.com/node-cron/node-cron)

## 📂 Project Structure

```text
├── client/                # Frontend React application
│   └── src/
│       ├── components/    # UI components (ui/ shared)
│       ├── hooks/         # Custom hooks
│       ├── lib/           # Utility functions
│       └── pages/         # Application screens
├── server/                # Backend Express application
│   ├── config/            # Database and environment configuration
│   ├── src/
│   │   ├── handlers/      # API routes and auth handlers
│   │   ├── llm/           # AI, OCR, and document processing logic
│   │   ├── utils/         # Storage, services, and shared utilities
│   │   └── index.ts       # Server entry point
├── shared/                # Code shared between frontend and backend
│   └── schema.ts          # Drizzle schema and TypeScript types
├── docs/                  # Detailed technical and user documentation
└── uploads/               # Local storage for uploaded documents
```

## ⚙️ Getting Started

### Prerequisites
- Node.js 20.x or higher
- PostgreSQL database

### Installation
1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```

### Configuration
Create a `.env` file in the root directory with the following variables:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
SESSION_SECRET=your_session_secret
AI_INTEGRATIONS_OPENAI_API_KEY=your_openai_api_key
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1 # Optional
```

### Running Locally
To start the development server (frontend + backend):
```bash
npm run dev
```
The application will be available at `http://localhost:5000`.

### Testing
To run the automated test suite (powered by Vitest):
```bash
npm run test
```

### Building for Production
To build the application (frontend + backend):
```bash
npm run build
```
This will generate the production assets in the `dist` folder.

### Database Management
To push schema changes to the database using Drizzle Kit:
```bash
npm run db:push
```

### Default Credentials (Local Development)
The initial database seed provides the following default admin account:
- **Username**: `admin`
- **Password**: `password123`

## 🏗️ Architecture Overview

Ledger-Mind follows a monolithic architecture designed for simplicity and speed.
- **Frontend**: A single-page application (SPA) that communicates with the backend via a RESTful API.
- **Backend**: An Express server that handles authentication (Passport.js), executes business logic, and interacts with the PostgreSQL database via Drizzle ORM.
- **AI Service**: Integrates with OpenAI's GPT-4o for natural language understanding, document OCR, and automated data extraction.
- **Background Jobs**: Uses `node-cron` to handle recurring tasks like overdue invoice checks and compliance reminders.

## 📚 Documentation

Detailed documentation is available in the [`docs/`](./docs) directory:
- [Architecture Overview](./docs/architecture.md)
- [Feature List](./docs/features.md)
- [Local Deployment Guide](./docs/local-deployment-guide.md)
- [User Guides by Role](./docs/README.md#user-guides-by-role)

---
*Ledger-Mind - Intelligent Finance Operations*
