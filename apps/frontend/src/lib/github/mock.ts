// Mock GitHub MCP service
// In production this would use the real GitHub MCP

export interface GitHubFile {
  path: string;
  content: string;
  language: string;
  lines: number;
}

export interface GitHubRepo {
  name: string;
  full_name: string;
  description: string;
  default_branch: string;
  language: string;
  files: GitHubFile[];
}

export interface MockAnalysisResult {
  files: GitHubFile[];
  stackTrace: string;
  affectedComponents: string[];
  dependencies: Array<{ from: string; to: string }>;
  suggestedFix: string;
  diffContent: string;
  prDescription: string;
  riskFactors?: {
    breakingChanges?: number;
    testCoverage?: number;
    performanceImpact?: number;
    securityRisk?: number;
  };
}

// Mock repository data based on issue type
export function mockRepoAnalysis(issueType: string, description: string): MockAnalysisResult {
  if (issueType === "api-error") {
    return {
      files: [
        {
          path: "api/payments/charge.ts",
          content: `export async function POST(req: Request) {
  const { amount, customerId } = await req.json();
  
  // BUG: Missing timeout configuration causes 500 on slow Stripe responses
  const result = await stripe.charges.create({
    amount,
    currency: 'usd',
    customer: customerId,
  });
  
  return Response.json(result);
}`,
          language: "typescript",
          lines: 14,
        },
        {
          path: "lib/stripe.ts",
          content: `import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  // Missing: timeout and maxNetworkRetries config
  apiVersion: '2024-12-18.acacia',
});`,
          language: "typescript",
          lines: 6,
        },
        {
          path: "api/payments/webhook.ts",
          content: `export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  // BUG: webhook timeout causing cascading failures
  const event = stripe.webhooks.constructEvent(body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  await processEvent(event); // slow operation, no timeout guard
}`,
          language: "typescript",
          lines: 8,
        },
      ],
      stackTrace: `Error: Request timeout after 30000ms
    at Stripe.request (/node_modules/stripe/lib/stripe.js:187:13)
    at processTicksAndRejections (node:internal/process/task_queues:95:5)
    at POST /api/payments/charge (charge.ts:6:22)
    at NextServer.handle (next/dist/server/next-server.js:1412:45)
    
Caused by: ConnectTimeoutError: connect ETIMEDOUT 54.187.174.169:443
    at TCPConnectWrap.afterConnect (net.js:1148:16)`,
      affectedComponents: ["api/payments/charge.ts", "lib/stripe.ts", "api/payments/webhook.ts"],
      dependencies: [
        { from: "api/payments/charge.ts", to: "lib/stripe.ts" },
        { from: "api/payments/webhook.ts", to: "lib/stripe.ts" },
        { from: "lib/stripe.ts", to: "stripe (npm)" },
      ],
      suggestedFix: `Add timeout configuration and retry logic to Stripe client initialization, and add a timeout guard to the webhook handler.`,
      diffContent: `diff --git a/lib/stripe.ts b/lib/stripe.ts
--- a/lib/stripe.ts
+++ b/lib/stripe.ts
@@ -2,5 +2,8 @@ import Stripe from 'stripe';
 export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
   apiVersion: '2024-12-18.acacia',
+  timeout: 10000,        // 10s timeout
+  maxNetworkRetries: 3,  // auto-retry on network errors
 });

diff --git a/api/payments/charge.ts b/api/payments/charge.ts
--- a/api/payments/charge.ts  
+++ b/api/payments/charge.ts
@@ -1,12 +1,18 @@
 export async function POST(req: Request) {
   const { amount, customerId } = await req.json();
+  const controller = new AbortController();
+  const timeout = setTimeout(() => controller.abort(), 8000);
   try {
     const result = await stripe.charges.create({
       amount,
       currency: 'usd',
       customer: customerId,
     });
+    clearTimeout(timeout);
     return Response.json(result);
+  } catch (err) {
+    clearTimeout(timeout);
+    return Response.json({ error: 'Payment processing timeout' }, { status: 503 });
   }
 }`,
      prDescription: `## Fix: Payment API timeout configuration

### Problem
Stripe client had no timeout or retry configuration, causing requests to hang for 30s+ before failing with a 500 error.

### Solution  
- Added 10s timeout to Stripe client
- Added 3 auto-retries for network errors
- Added AbortController guard in the charge endpoint
- Improved error response: now returns 503 instead of 500 for timeouts

### Testing
- Verified locally with Stripe test mode
- Added timeout simulation test`,
    };
  }

  if (issueType === "mobile-ui") {
    return {
      files: [
        {
          path: "components/Dashboard.tsx",
          content: `export function Dashboard() {
  return (
    <div className="flex">
      <Sidebar className="w-72" /> {/* BUG: No mobile hide */}
      <main className="flex-1">
        <Chart width={800} /> {/* BUG: Fixed width overflows */}
      </main>
    </div>
  );
}`,
          language: "typescript",
          lines: 10,
        },
        {
          path: "components/Sidebar.tsx",
          content: `export function Sidebar({ className }: { className?: string }) {
  // Missing: mobile responsive classes
  return <aside className={\`bg-gray-900 \${className}\`}>...</aside>;
}`,
          language: "typescript",
          lines: 5,
        },
      ],
      stackTrace: "",
      affectedComponents: ["components/Dashboard.tsx", "components/Sidebar.tsx", "components/Chart.tsx"],
      dependencies: [
        { from: "components/Dashboard.tsx", to: "components/Sidebar.tsx" },
        { from: "components/Dashboard.tsx", to: "components/Chart.tsx" },
      ],
      suggestedFix: "Add responsive Tailwind classes. Hide sidebar on mobile, use responsive chart sizing.",
      diffContent: `diff --git a/components/Dashboard.tsx b/components/Dashboard.tsx
--- a/components/Dashboard.tsx
+++ b/components/Dashboard.tsx
@@ -2,9 +2,9 @@ export function Dashboard() {
   return (
-    <div className="flex">
-      <Sidebar className="w-72" />
-      <main className="flex-1">
-        <Chart width={800} />
+    <div className="flex min-h-screen">
+      <Sidebar className="hidden md:flex w-72" />
+      <main className="flex-1 min-w-0 p-4">
+        <Chart className="w-full" />
       </main>
     </div>
   );`,
      prDescription: "## Fix: Mobile responsive layout\n\nHide sidebar on mobile, make chart responsive.",
    };
  }

  // performance
  return {
    files: [
      {
        path: "api/products/list.ts",
        content: `export async function GET() {
  // BUG: No index on category column, fetches all products
  const products = await db.query(
    'SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC',
    [category]
  );
  return Response.json(products);
}`,
        language: "typescript",
        lines: 8,
      },
    ],
    stackTrace: `[SLOW QUERY] 8423ms
Query: SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC
Plan: Seq Scan on products (cost=0.00..45234.50 rows=12847 width=312)
      Filter: (category = 'electronics')
      Rows Removed by Filter: 245891`,
    affectedComponents: ["api/products/list.ts"],
    dependencies: [
      { from: "api/products/list.ts", to: "database: products table" },
    ],
    suggestedFix: "Add composite index on (category, created_at DESC) and add pagination.",
    diffContent: `diff --git a/migrations/add_products_index.sql b/migrations/add_products_index.sql
+++ b/migrations/add_products_index.sql
+CREATE INDEX CONCURRENTLY idx_products_category_created
+ON products (category, created_at DESC);

diff --git a/api/products/list.ts b/api/products/list.ts
--- a/api/products/list.ts
+++ b/api/products/list.ts
@@ -1,7 +1,10 @@
 export async function GET(req: Request) {
+  const { searchParams } = new URL(req.url);
+  const page = parseInt(searchParams.get('page') ?? '1');
+  const limit = 20;
   const products = await db.query(
-    'SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC',
-    [category]
+    'SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
+    [category, limit, (page - 1) * limit]
   );`,
    prDescription: "## Fix: Add index and pagination to products query\n\nAdds composite index and cursor-based pagination, bringing query time from 8s to <50ms.",
  };
}
