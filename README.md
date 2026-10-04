# YUMBOX Pizzeria

Full-stack pizza restaurant ordering and POS management application.

## Architecture

- **Frontend / Fullstack**: React 19, TanStack Start, TanStack Router, Vite, Tailwind CSS
- **Backend / Database**: Supabase (PostgreSQL, Row-Level Security, RPCs, Auth)
- **Deployment Pipeline**: Local IDE → GitHub → Vercel → Supabase

## Development

Prerequisites: Node.js (>= 20) and npm.

```sh
# Install dependencies
npm install

# Start local development server
npm run dev

# Build for production
npm run build

# Type check
npx tsc --noEmit
```

## Environment Variables

Configure the following variables in `.env` (or Vercel project environment settings):

```env
VITE_SUPABASE_URL="https://<project-ref>.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="<supabase-anon-key>"
SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_PUBLISHABLE_KEY="<supabase-anon-key>"
SUPABASE_SERVICE_ROLE_KEY="<supabase-service-role-key>"
```
