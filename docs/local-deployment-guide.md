# FinanceAI Local Deployment Guide

This guide provides step-by-step instructions for setting up and running FinanceAI on your local development environment.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Detailed Setup](#detailed-setup)
4. [Configuration](#configuration)
5. [Database Setup](#database-setup)
6. [Running the Application](#running-the-application)
7. [Development Workflow](#development-workflow)
8. [Troubleshooting](#troubleshooting)
9. [Production Deployment](#production-deployment)

---

## Prerequisites

### Required Software

| Software | Version | Purpose |
|----------|---------|---------|
| Node.js | 20.x or higher | JavaScript runtime |
| npm | 10.x or higher | Package manager |
| PostgreSQL | 15.x or higher | Database server |
| Git | 2.x or higher | Version control |

### Optional Tools

| Tool | Purpose |
|------|---------|
| pgAdmin | Database GUI management |
| VS Code | Recommended code editor |
| Postman | API testing |

### System Requirements

- **OS**: Windows 10+, macOS 10.15+, or Linux (Ubuntu 20.04+)
- **RAM**: Minimum 4GB, recommended 8GB+
- **Disk**: Minimum 2GB free space
- **CPU**: Any modern multi-core processor

---

## Quick Start

For experienced developers, here's the condensed setup:

```bash
# Clone repository
git clone <repository-url>
cd financeai

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your database credentials and API keys

# Push database schema
npm run db:push

# Start development server
npm run dev
```

Application will be available at `http://localhost:5000`

---

## Detailed Setup

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd financeai
```

### Step 2: Install Node.js Dependencies

```bash
npm install
```

This installs all required packages for both frontend and backend.

### Step 3: Set Up PostgreSQL Database

#### Option A: Local PostgreSQL Installation

1. **Install PostgreSQL**:

   **Windows**:
   - Download from https://www.postgresql.org/download/windows/
   - Run installer, remember the password for `postgres` user

   **macOS** (using Homebrew):
   ```bash
   brew install postgresql@15
   brew services start postgresql@15
   ```

   **Ubuntu/Debian**:
   ```bash
   sudo apt update
   sudo apt install postgresql postgresql-contrib
   sudo systemctl start postgresql
   ```

2. **Create Database**:
   ```bash
   # Connect to PostgreSQL
   psql -U postgres

   # Create database
   CREATE DATABASE financeai;

   # Create user (optional, can use postgres user)
   CREATE USER financeai_user WITH PASSWORD 'your_password';
   GRANT ALL PRIVILEGES ON DATABASE financeai TO financeai_user;

   # Exit
   \q
   ```

#### Option B: Docker PostgreSQL

```bash
docker run --name financeai-db \
  -e POSTGRES_DB=financeai \
  -e POSTGRES_USER=financeai_user \
  -e POSTGRES_PASSWORD=your_password \
  -p 5432:5432 \
  -d postgres:15
```

#### Option C: Cloud PostgreSQL

Use a cloud provider like:
- **Neon** (https://neon.tech) - Free tier available
- **Supabase** (https://supabase.com) - Free tier available
- **Railway** (https://railway.app)
- **AWS RDS** / **Azure Database** / **Google Cloud SQL**

---

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```bash
# Copy example file
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/financeai

# Session Security (generate a random string)
SESSION_SECRET=your-super-secret-session-key-min-32-chars

# OpenAI API Key (for AI features)
AI_INTEGRATIONS_OPENAI_API_KEY=sk-your-openai-api-key

# Environment
NODE_ENV=development

# Server Port (optional, defaults to 5000)
PORT=5000
```

### Database URL Format

```
postgresql://[user]:[password]@[host]:[port]/[database]
```

Examples:
```
# Local PostgreSQL
postgresql://postgres:mypassword@localhost:5432/financeai

# Docker PostgreSQL
postgresql://financeai_user:your_password@localhost:5432/financeai

# Neon Cloud
postgresql://user:password@ep-xyz.us-east-1.aws.neon.tech/financeai?sslmode=require
```

### Generating Session Secret

Generate a secure random string:

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Using OpenSSL
openssl rand -hex 32
```

### OpenAI API Key

1. Go to https://platform.openai.com/api-keys
2. Create a new API key
3. Copy and paste into `.env`

**Note**: AI features (chat assistant, document OCR, GST matching) require a valid OpenAI API key. The application will function without it, but AI capabilities will be disabled.

---

## Database Setup

### Push Schema to Database

```bash
npm run db:push
```

This creates all required tables in your PostgreSQL database.

### Seed Initial Data (Optional)

To populate the database with demo data:

```bash
npm run db:seed
```

This creates:
- Demo user accounts (all personas)
- Sample chart of accounts
- Sample customers and vendors
- Sample transactions

### Database Migrations

For production environments, use explicit migrations:

```bash
# Generate migration
npm run db:generate

# Apply migrations
npm run db:migrate
```

### Reset Database

To start fresh:

```bash
# Drop and recreate schema
npm run db:push --force
```

**Warning**: This deletes all data!

---

## Running the Application

### Development Mode

```bash
npm run dev
```

This starts:
- **Express server** on port 5000
- **Vite dev server** with hot reload
- **Background job scheduler**

Access the application at: `http://localhost:5000`

### Production Mode

```bash
# Build the application
npm run build

# Start production server
npm start
```

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run db:push` | Push schema to database |
| `npm run db:push --force` | Force push schema (destructive) |
| `npm run db:generate` | Generate migration |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Open Drizzle Studio (DB viewer) |

---

## Development Workflow

### Project Structure

```
financeai/
├── client/                 # Frontend (React)
│   ├── src/
│   │   ├── components/    # UI components
│   │   ├── hooks/         # Custom hooks
│   │   ├── lib/           # Utilities
│   │   └── pages/         # Route pages
│   └── index.html
├── server/                 # Backend (Express)
│   ├── auth.ts            # Authentication
│   ├── routes.ts          # API routes
│   ├── storage.ts         # Database operations
│   └── index.ts           # Server entry
├── shared/                 # Shared types
│   └── schema.ts          # Database schema
├── docs/                   # Documentation
├── uploads/                # File uploads
├── .env                    # Environment variables
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Making Changes

1. **Frontend changes**: Edit files in `client/src/`
   - Hot reload automatically refreshes browser

2. **Backend changes**: Edit files in `server/`
   - Server automatically restarts

3. **Schema changes**: Edit `shared/schema.ts`
   - Run `npm run db:push` to update database

### Code Style

The project uses:
- **TypeScript** for type safety
- **ESLint** for linting
- **Prettier** for formatting (optional)

### Testing Locally

1. Start the dev server: `npm run dev`
2. Open browser: `http://localhost:5000`
3. Login with demo credentials:
   - Username: `admin`
   - Password: `Demo123!`

---

## Troubleshooting

### Common Issues

#### 1. Database Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solutions**:
- Ensure PostgreSQL is running
- Check DATABASE_URL is correct
- Verify PostgreSQL is listening on port 5432

```bash
# Check if PostgreSQL is running
# Linux/macOS
sudo systemctl status postgresql

# Windows
# Check Services for "postgresql-x64-15"
```

#### 2. Port Already in Use

```
Error: listen EADDRINUSE: address already in use :::5000
```

**Solutions**:
- Kill the process using port 5000
- Or change the port in `.env`:
  ```
  PORT=3000
  ```

```bash
# Find process using port 5000
# Linux/macOS
lsof -i :5000
kill -9 <PID>

# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

#### 3. OpenAI API Error

```
Error: OpenAI API key not found
```

**Solution**:
- Ensure `AI_INTEGRATIONS_OPENAI_API_KEY` is set in `.env`
- Verify the API key is valid

#### 4. Node Version Mismatch

```
Error: The engine "node" is incompatible
```

**Solution**:
- Upgrade to Node.js 20.x or higher

```bash
# Using nvm
nvm install 20
nvm use 20
```

#### 5. npm Install Fails

```
Error: EACCES permission denied
```

**Solutions**:
- Don't use `sudo` with npm
- Fix npm permissions or use nvm

```bash
# Fix npm permissions (Linux/macOS)
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
export PATH=~/.npm-global/bin:$PATH
```

### Database Issues

#### Reset Database Completely

```bash
# Drop database and recreate
psql -U postgres -c "DROP DATABASE financeai;"
psql -U postgres -c "CREATE DATABASE financeai;"

# Push schema
npm run db:push
```

#### View Database with Drizzle Studio

```bash
npm run db:studio
```

Opens a web interface to browse your database.

### Logs and Debugging

Enable verbose logging:

```bash
# Set debug environment variable
DEBUG=* npm run dev
```

Check server logs in terminal for errors.

---

## Production Deployment

### Option 1: Replit Deployment

1. Import project to Replit
2. Configure Secrets (environment variables)
3. Click "Deploy" to publish

### Option 2: Traditional VPS/Cloud

#### 1. Prepare Server

```bash
# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Clone and setup
git clone <repository-url>
cd financeai
npm install
```

#### 2. Configure Environment

```bash
# Create production .env
nano .env

# Set NODE_ENV=production
# Configure DATABASE_URL with production database
# Set SESSION_SECRET with secure random value
# Add OPENAI API key
```

#### 3. Build and Run

```bash
# Build production assets
npm run build

# Push database schema
npm run db:push

# Start with process manager
npm install -g pm2
pm2 start npm --name "financeai" -- start
pm2 save
pm2 startup
```

#### 4. Configure Reverse Proxy (Nginx)

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### 5. Enable HTTPS

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d yourdomain.com
```

### Option 3: Docker Deployment

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 5000

CMD ["npm", "start"]
```

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "5000:5000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/financeai
      - SESSION_SECRET=${SESSION_SECRET}
      - AI_INTEGRATIONS_OPENAI_API_KEY=${OPENAI_KEY}
      - NODE_ENV=production
    depends_on:
      - db

  db:
    image: postgres:15
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_DB=financeai
      - POSTGRES_PASSWORD=password

volumes:
  postgres_data:
```

Run with:

```bash
docker-compose up -d
```

---

## Security Checklist

Before deploying to production:

- [ ] Set strong `SESSION_SECRET` (minimum 32 characters)
- [ ] Use HTTPS in production
- [ ] Set `NODE_ENV=production`
- [ ] Use strong database password
- [ ] Enable PostgreSQL SSL if remote
- [ ] Set up database backups
- [ ] Configure firewall rules
- [ ] Enable rate limiting
- [ ] Configure `trust proxy` if behind reverse proxy (set to `1` or IP)
- [ ] Adjust rate limiting thresholds for traffic patterns (`RATE_LIMIT_*` env vars)
- [ ] Review CORS settings

---

## Support

For issues and questions:

1. Check [Troubleshooting](#troubleshooting) section
2. Review application logs
3. Check database connectivity
4. Verify environment variables

---

*FinanceAI Local Deployment Guide v1.0*
