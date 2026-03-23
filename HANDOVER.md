# Warehouse Management App – Cursor Handover Guide

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create a .env file with your Supabase credentials
cp .env.example .env
# Then fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY

# 3. Run the Supabase SQL schema (see supabase/schema.sql) in your Supabase SQL Editor

# 4. Start the app
npx expo start
# Press 'w' for web, 'i' for iOS, 'a' for Android
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | **Expo SDK 55** (React Native) |
| Routing | **Expo Router v4** (file-based) |
| Backend | **Supabase** (Postgres, Auth, Storage, RLS) |
| Language | **TypeScript** (strict mode) |
| Styling | React Native StyleSheet + custom theme (`lib/theme.ts`) |
| Icons | `@expo/vector-icons` (Ionicons) |
| Platforms | iOS, Android, Web (Desktop) |

---

## Project Structure

```
warehouse-app/
├── app/                        # Expo Router (file-based routing)
│   ├── _layout.tsx             # Root layout – wraps AuthProvider
│   ├── index.tsx               # Entry redirect (checks auth → dashboard or login)
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   └── login.tsx           # Email + PIN login screen
│   └── (app)/
│       ├── _layout.tsx
│       ├── (tabs)/
│       │   ├── _layout.tsx     # Bottom tab navigator (Dashboard, Inventory, Orders, More)
│       │   ├── dashboard.tsx   # Main dashboard with stats, alerts, recent orders
│       │   ├── inventory.tsx   # Browse/search inventory with category filters
│       │   ├── orders.tsx      # Order list with status filters
│       │   └── more.tsx        # Profile, Locations, Users, Reports, Sign Out
│       ├── inventory/
│       │   ├── _layout.tsx
│       │   ├── [id].tsx        # Item detail – view/edit/delete
│       │   ├── add.tsx         # Add new item with image upload
│       │   └── alerts.tsx      # Low stock alerts
│       ├── orders/
│       │   ├── _layout.tsx
│       │   ├── create.tsx      # 2-step order flow: select items → review & submit
│       │   └── [id].tsx        # Order detail with approval/pick/collect workflow
│       ├── locations/
│       │   ├── _layout.tsx
│       │   └── index.tsx       # Location CRUD
│       ├── users/
│       │   ├── _layout.tsx
│       │   └── index.tsx       # User management – change roles, activate/deactivate
│       └── reports/
│           ├── _layout.tsx
│           ├── index.tsx       # Daily & weekly summary reports, top items
│           └── activity.tsx    # Activity log viewer
├── components/ui/              # Reusable UI components
│   ├── Badge.tsx               # Status badges (success, warning, danger, info)
│   ├── Button.tsx              # Button with variants, sizes, loading, icons
│   ├── Card.tsx                # Shadow card wrapper
│   ├── EmptyState.tsx          # Empty list placeholder with icon
│   ├── Input.tsx               # Text input with label and error
│   └── ScreenHeader.tsx        # Screen title header
├── lib/                        # Core utilities
│   ├── supabase.ts             # Supabase client (reads from env vars)
│   ├── auth.ts                 # AuthContext + useAuth hook
│   ├── AuthProvider.tsx        # Auth state manager (session, signIn, signOut)
│   ├── theme.ts                # Colors, spacing, fontSize, borderRadius
│   └── helpers.ts              # Role checks, formatters, status labels
├── types/
│   └── database.ts             # All TypeScript types + Supabase Database type
├── supabase/
│   └── schema.sql              # Full database schema (run in Supabase SQL Editor)
├── assets/                     # App icons, splash screens
├── app.json                    # Expo config
├── tsconfig.json               # TypeScript config
└── package.json                # Dependencies
```

---

## Environment Setup

Create `.env` in project root:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

---

## Supabase Setup (REQUIRED)

### 1. Create Supabase Project
Go to https://supabase.com → New Project

### 2. Run Database Schema
Open **SQL Editor** in Supabase Dashboard → paste the entire contents of `supabase/schema.sql` → Run

This creates:
- **profiles** – user profiles linked to auth.users (auto-created on signup via trigger)
- **categories** – item categories (10 seeded)
- **items** – inventory items with stock tracking
- **locations** – where materials are used
- **orders** – order header with approval workflow
- **order_items** – line items per order
- **activity_logs** – full audit trail
- **stock_alerts** – auto-generated when stock falls below threshold

### 3. Create Storage Bucket
In Supabase Dashboard → Storage → Create bucket named `item-images` → Set to **Public**

### 4. Create First Admin User
Sign up via Supabase Auth → then in SQL Editor:
```sql
UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@email.com';
```

### 5. Enable Realtime (Optional)
In Supabase Dashboard → Database → Replication → Enable for `orders` and `stock_alerts` tables

---

## User Roles & Permissions

| Role | Can Browse | Can Order | Needs Approval | Can Approve | Can Pick | Can Manage Inventory | Can Manage Users |
|------|-----------|-----------|---------------|------------|---------|---------------------|-----------------|
| admin | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ |
| warehouse_manager | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ |
| warehouse_staff | ✅ | ❌ | — | ❌ | ✅ | ❌ | ❌ |
| maintenance_manager | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| maintenance_staff | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| maintenance_trusted | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

Role logic is centralized in `lib/helpers.ts` — functions like `canManageInventory()`, `canApproveOrders()`, `needsApproval()`, etc.

---

## Order Flow

```
maintenance_staff places order
        ↓
  status: "pending_approval"
        ↓
  Manager approves → "approved"  (or rejects → "rejected")
        ↓
  Warehouse staff starts picking → "picking"
        ↓
  Marked ready → "ready"
        ↓
  Collected → "collected" (stock auto-deducted)

maintenance_trusted places order → skips to "approved" directly
```

---

## What's Built (✅ Complete)

- [x] Full Expo project with TypeScript + web support
- [x] Supabase database schema with RLS policies, triggers, and functions
- [x] Authentication (email + password, PIN for dev)
- [x] Auth context with role-based access
- [x] Bottom tab navigation (Dashboard, Inventory, Orders, More)
- [x] Dashboard with stats, stock alerts, recent orders
- [x] Inventory list with search, category filters, low stock badges
- [x] Item detail view/edit/delete
- [x] Add item with image upload
- [x] Stock alerts screen with acknowledge
- [x] Order list with status filters
- [x] Create order (2-step: item selection → review with location + submit)
- [x] Order detail with full approval/pick/collect workflow
- [x] Location management (CRUD)
- [x] User management (role change, activate/deactivate)
- [x] Reports (daily + weekly summary, most used items)
- [x] Activity log viewer
- [x] All role-based permission guards
- [x] Reusable UI component library (Button, Card, Badge, Input, EmptyState)

---

## What Still Needs Work (🔧 TODO)

### High Priority
1. **Push Notifications** – Use `expo-notifications` + Supabase Edge Functions to send alerts for:
   - New order submitted (to approvers)
   - Order approved/rejected (to orderer)
   - Order ready for collection
   - Low stock alerts
2. **Image Upload Fix** – Test and verify the Storage upload flow works on all platforms
3. **Supabase Realtime** – Subscribe to `orders` and `stock_alerts` tables for live updates on dashboard
4. **Automated Reports** – Supabase Edge Function or Cron to email daily/weekly summaries to directors

### Medium Priority
5. **Offline Support** – Cache inventory data with AsyncStorage for field use
6. **Search on Orders** – Add order number / user search on orders list
7. **Order Edit** – Allow editing pending orders before approval
8. **Category Management** – UI to add/edit/delete categories (currently seeded only)
9. **Pagination** – Add infinite scroll pagination to inventory, orders, and logs lists
10. **Pull-to-refresh animations** – Enhance loading states

### Low Priority
11. **Dark Mode** – Theme system is ready, just add dark color values
12. **Export Reports** – PDF/CSV export of reports
13. **Barcode/QR scanning** – Scan items for faster picking
14. **Password Reset** – Forgot password flow via Supabase Auth
15. **Unit Tests** – Add Jest tests for helpers and role logic

---

## Key Files to Know When Editing

| What | File |
|------|------|
| Add a new screen | Create file in `app/` directory (file = route) |
| Change colors/styling | `lib/theme.ts` |
| Add a new role permission | `lib/helpers.ts` |
| Change database types | `types/database.ts` |
| Modify Supabase queries | Individual screen files |
| Add a new UI component | `components/ui/` |
| Change tab navigation | `app/(app)/(tabs)/_layout.tsx` |
| Change auth flow | `lib/AuthProvider.tsx` |

---

## Cursor-Specific Tips

1. **Open the project**: `File → Open Folder → E:\WAREHOUSE APP`
2. **Use Cursor Chat** with context: Select files and ask questions
3. **Recommended extensions**: ESLint, Prettier, React Native Tools
4. **Run the app**: Open terminal → `npx expo start`
5. **Reference this file** when asking Cursor to make changes — it has full context

---

## Commands Reference

```bash
npx expo start              # Start dev server (press w/i/a for platform)
npx expo start --web        # Web only (desktop dashboard)
npx expo start --ios        # iOS only
npx expo start --android    # Android only
npx expo install <pkg>      # Install Expo-compatible package
npx expo export --platform web  # Build for web deployment
eas build --platform ios    # Build iOS binary (needs EAS CLI)
eas build --platform android # Build Android APK/AAB
```
