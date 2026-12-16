import { Router, type Request, type Response } from "express";

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Secret Santa API",
    version: "1.0.0",
    description:
      "REST & Socket.IO API documentation for the Secret Santa Web Application (Phases 1–6).",
  },
  servers: [
    {
      url: "/api/v1",
      description: "API v1 base path",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: "Health", description: "Service and database readiness checks" },
    { name: "Auth", description: "Authentication and user profile (Phase 2 — Mahi)" },
    { name: "Groups", description: "Group management, participants, imports, invitations (Phase 3 — Meazi)" },
    { name: "Draw", description: "Secret Santa draw and private assignment reveal (Phase 4 — Mahi)" },
    { name: "Preferences", description: "Gift preferences (Phase 5 — Keri)" },
    { name: "Chat", description: "Anonymous two-way chat & Socket.IO events (Phase 5 — Keri)" },
    { name: "Notifications", description: "In-app and email notifications (Phase 5 — Keri)" },
    { name: "Payments", description: "Manual Telebirr registration & group participation payment verification (Phase 6 — Keri)" },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        security: [],
        summary: "Health & PostgreSQL connectivity check",
        responses: {
          "200": { description: "Healthy and connected to database" },
          "503": { description: "Degraded / database unreachable" },
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        security: [],
        summary: "Register a new user account",
        responses: { "201": { description: "Account created" }, "409": { description: "Email already taken" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        security: [],
        summary: "Sign in with email and password",
        responses: { "200": { description: "Authenticated with access & refresh tokens" }, "401": { description: "Invalid credentials" } },
      },
    },
    "/groups": {
      get: {
        tags: ["Groups"],
        summary: "List groups for the authenticated user",
        responses: { "200": { description: "List of groups" } },
      },
      post: {
        tags: ["Groups"],
        summary: "Create a new Secret Santa group",
        responses: { "201": { description: "Group created" } },
      },
    },
    "/groups/{groupId}/draw": {
      post: {
        tags: ["Draw"],
        summary: "Execute Secret Santa weighted bipartite draw (Admin)",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "201": { description: "Draw executed" }, "400": { description: "Not ready or already drawn" } },
      },
    },
    "/groups/{groupId}/assignment/me": {
      get: {
        tags: ["Draw"],
        summary: "Retrieve the signed-in participant's private assignment",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Private recipient projection" }, "404": { description: "No assignment found" } },
      },
    },
    "/preferences/me": {
      get: {
        tags: ["Preferences"],
        summary: "Get the signed-in user's own gift preferences",
        responses: { "200": { description: "Gift preferences object or null" } },
      },
      post: {
        tags: ["Preferences"],
        summary: "Create gift preferences for the signed-in user",
        responses: { "201": { description: "Created" }, "409": { description: "Already exists" } },
      },
      put: {
        tags: ["Preferences"],
        summary: "Create or update the signed-in user's gift preferences",
        responses: { "200": { description: "Updated" } },
      },
    },
    "/preferences/groups/{groupId}/recipient": {
      get: {
        tags: ["Preferences"],
        summary: "Retrieve assigned recipient's gift preferences (Secret Santa only)",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Recipient preferences" }, "403": { description: "Not assigned a recipient in this group" } },
      },
    },
    "/chat/conversations": {
      get: {
        tags: ["Chat"],
        summary: "List anonymous conversations (recipient sees 'Your Secret Santa')",
        parameters: [{ name: "groupId", in: "query", required: false, schema: { type: "string" } }],
        responses: { "200": { description: "Conversation list" } },
      },
    },
    "/chat/unread-count": {
      get: {
        tags: ["Chat"],
        summary: "Get total unread anonymous chat messages",
        responses: { "200": { description: "Unread count" } },
      },
    },
    "/chat/conversations/{conversationId}/messages": {
      get: {
        tags: ["Chat"],
        summary: "Get message history for an authorized conversation",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Privacy-safe messages" }, "403": { description: "Not a conversation participant" } },
      },
      post: {
        tags: ["Chat"],
        summary: "Send an anonymous message in an authorized conversation",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "201": { description: "Message sent and delivered via Socket.IO" }, "403": { description: "Forbidden" } },
      },
    },
    "/chat/conversations/{conversationId}/read": {
      patch: {
        tags: ["Chat"],
        summary: "Mark conversation messages as read for the current viewer role",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Marked read" } },
      },
    },
    "/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "List notifications for the signed-in user",
        responses: { "200": { description: "Notifications and unread count" } },
      },
    },
    "/notifications/unread-count": {
      get: {
        tags: ["Notifications"],
        summary: "Get unread notification count",
        responses: { "200": { description: "Unread count" } },
      },
    },
    "/notifications/read-all": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark all notifications as read",
        responses: { "200": { description: "All marked read" } },
      },
    },
    "/notifications/{notificationId}/read": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark a single notification as read",
        parameters: [{ name: "notificationId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Marked read" }, "403": { description: "Forbidden" } },
      },
    },
    "/notifications/{notificationId}": {
      delete: {
        tags: ["Notifications"],
        summary: "Delete a notification",
        parameters: [{ name: "notificationId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Deleted" }, "403": { description: "Forbidden" } },
      },
    },
    "/payments/me": {
      get: {
        tags: ["Payments"],
        summary: "List payment history for the signed-in user",
        responses: { "200": { description: "User payment history" } },
      },
    },
    "/payments/groups/{groupId}/me": {
      get: {
        tags: ["Payments"],
        summary: "Get the signed-in user's payment record for a group",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Payment record" } },
      },
    },
    "/payments/groups/{groupId}": {
      get: {
        tags: ["Payments"],
        summary: "List all group payment records (Admin)",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Group payments" }, "403": { description: "Admin only" } },
      },
      post: {
        tags: ["Payments"],
        summary: "Create a payment record for a group participant (Admin)",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "201": { description: "Created" }, "409": { description: "Already exists" } },
      },
    },
    "/payments/groups/{groupId}/summary": {
      get: {
        tags: ["Payments"],
        summary: "Get aggregated payment summary for a group (Admin)",
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Payment summary" }, "403": { description: "Admin only" } },
      },
    },
    "/payments/groups/{groupId}/{paymentId}/submit": {
      post: {
        tags: ["Payments"],
        summary: "Submit Telebirr transaction reference and optional receipt metadata",
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "paymentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Pending verification" }, "403": { description: "Not your payment" } },
      },
    },
    "/payments/groups/{groupId}/{paymentId}/approve": {
      post: {
        tags: ["Payments"],
        summary: "Approve a submitted payment (Admin; blocks unsubmitted payments)",
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "paymentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Verified" }, "400": { description: "Payment not submitted yet" } },
      },
    },
    "/payments/groups/{groupId}/{paymentId}/reject": {
      post: {
        tags: ["Payments"],
        summary: "Reject a submitted payment with reason (Admin)",
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "paymentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Rejected" }, "400": { description: "Missing reason or invalid state" } },
      },
    },
    "/payments/registration/status": {
      get: {
        tags: ["Payments"],
        security: [],
        summary: "Check pending Telebirr registration payment status using opaque statusToken",
        parameters: [
          { name: "token", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Payment & account activation status" }, "404": { description: "Not found" } },
      },
    },
    "/payments/registration/submit": {
      post: {
        tags: ["Payments"],
        security: [],
        summary: "Submit manual Telebirr transaction ID for 30 ETB registration payment (moves status to PENDING_VERIFICATION)",
        responses: {
          "200": { description: "Transaction ID saved for admin verification" },
          "400": { description: "Invalid transaction ID format" },
          "409": { description: "Duplicate transaction ID or already approved" },
        },
      },
    },
    "/payments/registration/resume": {
      post: {
        tags: ["Payments"],
        security: [],
        summary: "Resume pending 30 ETB Telebirr registration payment and retrieve instructions",
        responses: { "200": { description: "Payment record ready" }, "401": { description: "Invalid credentials" }, "409": { description: "Already paid" } },
      },
    },
    "/payments/admin/registration": {
      get: {
        tags: ["Payments"],
        summary: "List registration payments with optional status and date filters (Admin only)",
        responses: { "200": { description: "Filtered registration payments" }, "403": { description: "Admin role required" } },
      },
    },
    "/payments/admin/registration/pending": {
      get: {
        tags: ["Payments"],
        summary: "List registration payments pending manual Telebirr verification (Admin only)",
        responses: { "200": { description: "Pending registration payments" }, "403": { description: "Admin role required" } },
      },
    },
    "/payments/admin/registration/approved": {
      get: {
        tags: ["Payments"],
        summary: "List approved registration payments (Admin only)",
        responses: { "200": { description: "Approved registration payments" }, "403": { description: "Admin role required" } },
      },
    },
    "/payments/admin/registration/rejected": {
      get: {
        tags: ["Payments"],
        summary: "List rejected registration payments (Admin only)",
        responses: { "200": { description: "Rejected registration payments" }, "403": { description: "Admin role required" } },
      },
    },
    "/payments/admin/registration/{paymentId}": {
      get: {
        tags: ["Payments"],
        summary: "Get registration payment details by ID (Admin only)",
        parameters: [{ name: "paymentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Payment details" }, "403": { description: "Admin role required" }, "404": { description: "Not found" } },
      },
    },
    "/payments/admin/registration/{paymentId}/approve": {
      post: {
        tags: ["Payments"],
        summary: "Approve manual Telebirr registration payment, activate account, and send verification email (Admin only)",
        parameters: [{ name: "paymentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Approved & account activated" }, "400": { description: "Missing TXN ID or invalid state" }, "403": { description: "Forbidden" }, "409": { description: "Already approved" } },
      },
    },
    "/payments/admin/registration/{paymentId}/reject": {
      post: {
        tags: ["Payments"],
        summary: "Reject manual Telebirr registration payment with reason (Admin only)",
        parameters: [{ name: "paymentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Rejected" }, "400": { description: "Missing reason or invalid state" }, "403": { description: "Forbidden" } },
      },
    },
  },
} as const;

function renderDocsHtml(): string {
  const endpoints = Object.entries(openApiSpec.paths)
    .map(([path, methods]) => {
      const items = Object.entries(methods)
        .map(([method, meta]) => {
          const m = meta as { summary?: string; tags?: string[] };
          return `<div class="ep"><span class="m ${method}">${method.toUpperCase()}</span><code>/api/v1${path}</code><span class="tag">${(m.tags ?? []).join(", ")}</span><p>${m.summary ?? ""}</p></div>`;
        })
        .join("");
      return items;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Secret Santa API — OpenAPI Docs</title>
    <style>
      body{margin:0;background:#F6F2EA;color:#252923;font-family:system-ui,-apple-system,sans-serif;padding:32px 20px}
      main{max-width:920px;margin:0 auto}
      header{background:#922F3E;color:#F6F2EA;padding:24px 28px;border-radius:16px;margin-bottom:24px}
      h1{margin:0 0 6px;font-size:24px}
      a{color:#E7D8C6;font-weight:600}
      .ep{background:#fff;border:1px solid #d8c4a9;border-radius:12px;padding:14px 18px;margin-bottom:10px}
      .m{display:inline-block;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;color:#fff;margin-right:10px}
      .get{background:#315C49}.post{background:#922F3E}.put,.patch{background:#7a5c26}.delete{background:#7a2634}
      code{font-size:14px;font-weight:600}
      .tag{float:right;font-size:12px;color:#565b52}
      p{margin:8px 0 0;font-size:13px;color:#565b52}
    </style>
  </head>
  <body>
    <main>
      <header>
        <h1>Secret Santa API v1 — Swagger / OpenAPI 3.0</h1>
        <p style="color:#F6F2EA;margin:0">Machine-readable OpenAPI JSON: <a href="/api/v1/docs.json">/api/v1/docs.json</a></p>
      </header>
      ${endpoints}
    </main>
  </body>
</html>`;
}

const docsRouter = Router();

docsRouter.get("/docs.json", (_req: Request, res: Response) => {
  res.status(200).json(openApiSpec);
});

docsRouter.get("/docs", (_req: Request, res: Response) => {
  res.status(200).type("html").send(renderDocsHtml());
});

export default docsRouter;
