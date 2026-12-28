import crypto from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "../src/generated/prisma/client.js";
import {
  resetDrawContextProvider,
  setDrawContextProvider,
  type DrawContextProvider,
} from "../src/services/draw-context.service.js";
import {
  emailService,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProvider,
} from "../src/services/email.service.js";
import type {
  DrawGroupContext,
  DrawGroupSummary,
  DrawParticipant,
} from "../src/types/draw.types.js";
import { signAccessToken } from "../src/utils/jwt.js";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";

const mockStore = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createInMemoryPrismaStore> | null,
}));

vi.mock("../src/config/database.js", async () => {
  const { createInMemoryPrismaStore } = await import("./helpers/mock-prisma.js");
  const store = createInMemoryPrismaStore();
  mockStore.instance = store;
  return {
    prisma: store.client,
    connectDatabase: vi.fn(),
    disconnectDatabase: vi.fn(),
    checkDatabaseConnection: vi.fn().mockResolvedValue(true),
  };
});

import { app } from "../src/app.js";

class CapturingEmailProvider implements EmailProvider {
  async send(_message: EmailMessage): Promise<EmailDeliveryResult> {
    return { delivered: true, provider: "smtp", messageId: "mock-draw-email" };
  }
}

class InMemoryDrawContextProvider implements DrawContextProvider {
  public readonly groups = new Map<string, DrawGroupContext>();

  async getGroupDrawContext(groupId: string): Promise<DrawGroupContext | null> {
    return this.groups.get(groupId) ?? null;
  }

  async getUserGroupContexts(userId: string): Promise<DrawGroupSummary[]> {
    return Array.from(this.groups.values())
      .filter(
        (g) =>
          g.ownerId === userId ||
          g.adminUserIds.includes(userId) ||
          g.memberUserIds.includes(userId),
      )
      .map((g) => ({
        id: g.id,
        name: g.name,
        avatar: g.avatar,
        status: g.status,
        exchangeDate: g.exchangeDate,
      }));
  }

  async markGroupDrawCompleted(groupId: string, _tx: Prisma.TransactionClient): Promise<void> {
    const group = this.groups.get(groupId);
    if (group) {
      group.status = "draw_completed";
    }
  }
}

describe("Phase 4 — Draw Management, Assignment Storage & Privacy", () => {
  let contextProvider: InMemoryDrawContextProvider;

  beforeEach(() => {
    mockStore.instance?.reset();
    emailService.setProvider(new CapturingEmailProvider());
    contextProvider = new InMemoryDrawContextProvider();
    setDrawContextProvider(contextProvider);
  });

  afterEach(() => {
    resetDrawContextProvider();
    vi.restoreAllMocks();
  });

  async function seedUser(email: string, firstName: string) {
    const user = await mockStore.instance!.client.user.create({
      data: {
        email,
        passwordHash: "hashed",
        firstName,
        lastName: "Tester",
        isEmailVerified: true,
        isActive: true,
      },
    });
    const id = user.id as string;
    const token = signAccessToken(id, "USER");
    return { id, token, email, firstName };
  }

  function makeDrawParticipant(
    groupId: string,
    opts: Partial<DrawParticipant> & { id?: string; fullName: string },
  ): DrawParticipant {
    const id = opts.id ?? crypto.randomUUID();
    return {
      id,
      groupId,
      fullName: opts.fullName,
      participantId: opts.participantId ?? id.slice(0, 8),
      gender: opts.gender ?? "undisclosed",
      role: opts.role ?? "participant",
      userId: opts.userId !== undefined ? opts.userId : null,
      registrationStatus: opts.registrationStatus ?? "registered",
    };
  }

  function createGroupContext(
    ownerId: string,
    participants: DrawParticipant[],
    overrides?: Partial<DrawGroupContext>,
  ): DrawGroupContext {
    const groupId = overrides?.id ?? crypto.randomUUID();
    const mappedParticipants = participants.map((p) => ({ ...p, groupId }));
    const memberUserIds = Array.from(
      new Set([
        ownerId,
        ...mappedParticipants.filter((p) => p.userId).map((p) => p.userId as string),
      ]),
    );

    const ctx: DrawGroupContext = {
      id: groupId,
      name: overrides?.name ?? "Office Holiday Exchange",
      avatar: overrides?.avatar ?? "🎁",
      ownerId,
      adminUserIds: overrides?.adminUserIds ?? [ownerId],
      memberUserIds: overrides?.memberUserIds ?? memberUserIds,
      status: overrides?.status ?? "registration_closed",
      exchangeDate: overrides?.exchangeDate ?? new Date("2026-12-25T18:00:00.000Z"),
      drawDate:
        overrides?.drawDate !== undefined ? overrides.drawDate : new Date(Date.now() - 60_000),
      revealAt: overrides?.revealAt ?? null,
      participants: mappedParticipants,
    };

    contextProvider.groups.set(groupId, ctx);
    return ctx;
  }

  describe("Draw Readiness & Eligibility Validation", () => {
    it("evaluates readiness warnings and enforces administrator permissions", async () => {
      const owner = await seedUser("owner@example.com", "Owner");
      const member = await seedUser("member@example.com", "Member");
      const outsider = await seedUser("outsider@example.com", "Outsider");

      const groupId = crypto.randomUUID();
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Owner",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, {
            fullName: "Member",
            gender: "female",
            userId: member.id,
            registrationStatus: "registered",
          }),
          makeDrawParticipant(groupId, {
            fullName: "Pending Reg",
            gender: "undisclosed",
            registrationStatus: "pending",
          }),
        ],
        {
          id: groupId,
          status: "registration_open",
        },
      );

      // Unauthenticated -> 401
      const unauth = await request(app).get(`/api/v1/draws/groups/${groupId}/readiness`);
      expect(unauth.status).toBe(401);

      // Non-admin member & outsider -> 403
      const memberRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/readiness`)
        .set("Authorization", `Bearer ${member.token}`);
      expect(memberRes.status).toBe(403);

      const outsiderRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/readiness`)
        .set("Authorization", `Bearer ${outsider.token}`);
      expect(outsiderRes.status).toBe(403);

      // Admin -> 200 with readiness breakdown
      const adminRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/readiness`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.readiness).toMatchObject({
        totalRegistered: 2,
        eligibleCount: 2,
        pendingRegistrationCount: 1,
        ready: true,
      });

      const codes = adminRes.body.data.readiness.warnings.map((w: { code: string }) => w.code);
      expect(codes).toContain("recommended_minimum");
      expect(codes).toContain("pending_registrations");
      expect(codes).toContain("registration_open");
    });

    it("blocks draws for draft groups or fewer than 2 eligible participants", async () => {
      const owner = await seedUser("owner2@example.com", "Owner");
      const draftId = crypto.randomUUID();

      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(draftId, { fullName: "A", gender: "male", userId: owner.id }),
          makeDrawParticipant(draftId, { fullName: "B", gender: "female" }),
        ],
        { id: draftId, status: "draft" },
      );

      const draftRes = await request(app)
        .post(`/api/v1/draws/groups/${draftId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});
      expect(draftRes.status).toBe(400);
      expect(draftRes.body.message).toMatch(/draft/i);

      const smallId = crypto.randomUUID();
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(smallId, { fullName: "Solo", gender: "male", userId: owner.id }),
          makeDrawParticipant(smallId, {
            fullName: "Left",
            gender: "female",
            registrationStatus: "left",
          }),
        ],
        { id: smallId, status: "registration_closed" },
      );

      const smallRes = await request(app)
        .post(`/api/v1/draws/groups/${smallId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});
      expect(smallRes.status).toBe(400);
      expect(smallRes.body.message).toMatch(/at least 2/i);
    });
  });

  describe("Transactional Execution, Duplicate Prevention & Constraints", () => {
    it("persists draw and assignments atomically, marks group draw_completed, and blocks duplicate draws", async () => {
      const owner = await seedUser("admin@example.com", "Admin");
      const alice = await seedUser("alice@example.com", "Alice");
      const bob = await seedUser("bob@example.com", "Bob");
      const carol = await seedUser("carol@example.com", "Carol");

      const groupId = crypto.randomUUID();
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Admin",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
          makeDrawParticipant(groupId, { fullName: "Bob", gender: "male", userId: bob.id }),
          makeDrawParticipant(groupId, { fullName: "Carol", gender: "female", userId: carol.id }),
        ],
        { id: groupId },
      );

      const execRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});

      expect(execRes.status).toBe(201);
      expect(execRes.body.data.draw).toMatchObject({
        groupId,
        status: "COMPLETED",
        participantCount: 4,
        crossGenderMatches: 4,
        sameGenderMatches: 0,
      });
      // Must NEVER return assignment pairings from draw execution endpoint
      expect(execRes.body.data.draw.assignments).toBeUndefined();
      expect(contextProvider.groups.get(groupId)?.status).toBe("draw_completed");

      const storedAssignments = Array.from(mockStore.instance!.tables.assignments.values());
      expect(storedAssignments).toHaveLength(4);
      expect(new Set(storedAssignments.map((a) => a.giverParticipantId)).size).toBe(4);
      expect(new Set(storedAssignments.map((a) => a.recipientParticipantId)).size).toBe(4);

      // Second draw attempt is rejected with 409 Conflict
      const duplicateRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});
      expect(duplicateRes.status).toBe(409);
    });

    it("enforces unique giver and recipient constraints per draw at the database layer", async () => {
      const drawId = crypto.randomUUID();
      const groupId = crypto.randomUUID();
      const p1 = crypto.randomUUID();
      const p2 = crypto.randomUUID();
      const p3 = crypto.randomUUID();

      await expect(
        mockStore.instance!.client.assignment.createMany({
          data: [
            {
              drawId,
              groupId,
              giverParticipantId: p1,
              giverUserId: null,
              recipientParticipantId: p2,
              recipientUserId: null,
              recipientName: "Two",
              recipientGender: "female",
              isCrossGender: true,
              isRevealed: false,
              revealedAt: null,
            },
            {
              drawId,
              groupId,
              giverParticipantId: p1, // duplicate giver!
              giverUserId: null,
              recipientParticipantId: p3,
              recipientUserId: null,
              recipientName: "Three",
              recipientGender: "male",
              isCrossGender: false,
              isRevealed: false,
              revealedAt: null,
            },
          ],
        }),
      ).rejects.toThrow(/unique constraint/i);
    });
  });

  describe("Assignment Privacy, Admin Restriction & Reveal Timing", () => {
    it("allows participants to retrieve and reveal only their own assignment and prevents peeking", async () => {
      const owner = await seedUser("owner3@example.com", "Owner");
      const alice = await seedUser("alice3@example.com", "Alice");
      const bob = await seedUser("bob3@example.com", "Bob");
      const outsider = await seedUser("outsider3@example.com", "Outsider");

      const groupId = crypto.randomUUID();
      // Notice owner is admin/owner of the group, NOT a participant in the draw
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
          makeDrawParticipant(groupId, { fullName: "Bob", gender: "male", userId: bob.id }),
        ],
        { id: groupId },
      );

      await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});

      // Before reveal: Alice's recipient identity is withheld
      const beforeReveal = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${alice.token}`);

      expect(beforeReveal.status).toBe(200);
      expect(beforeReveal.body.data.assignment).toMatchObject({
        groupId,
        isRevealed: false,
        revealedAt: null,
        recipientParticipantId: null,
        recipientName: null,
        recipientGender: null,
      });

      // Alice reveals her own assignment -> gets Bob
      const revealRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}/my-assignment/reveal`)
        .set("Authorization", `Bearer ${alice.token}`);

      expect(revealRes.status).toBe(200);
      expect(revealRes.body.data.assignment).toMatchObject({
        groupId,
        isRevealed: true,
        recipientName: "Bob",
        recipientGender: "male",
      });

      // Bob's assignment is still unrevealed and does NOT reflect Alice's reveal
      const bobBefore = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${bob.token}`);
      expect(bobBefore.status).toBe(200);
      expect(bobBefore.body.data.assignment.isRevealed).toBe(false);
      expect(bobBefore.body.data.assignment.recipientName).toBeNull();

      // Admin who is not a participant sees null (cannot access anyone else's assignment)
      const adminAssignment = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(adminAssignment.status).toBe(200);
      expect(adminAssignment.body.data.assignment).toBeNull();

      // General draw status endpoint exposes metadata only (never assignments)
      const groupDrawRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(groupDrawRes.status).toBe(200);
      expect(groupDrawRes.body.data.draw.participantCount).toBe(2);
      expect(groupDrawRes.body.data.draw.assignments).toBeUndefined();

      // Non-member outsider cannot view group draw status
      const outsiderDrawRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${outsider.token}`);
      expect(outsiderDrawRes.status).toBe(403);
    });

    it("enforces revealAt scheduling before allowing assignment reveal", async () => {
      const owner = await seedUser("owner4@example.com", "Owner");
      const alice = await seedUser("alice4@example.com", "Alice");

      const groupId = crypto.randomUUID();
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Owner",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
        ],
        { id: groupId },
      );

      const futureRevealAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const execRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({ revealAt: futureRevealAt });
      expect(execRes.status).toBe(201);

      const earlyReveal = await request(app)
        .post(`/api/v1/draws/groups/${groupId}/my-assignment/reveal`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(earlyReveal.status).toBe(403);
      expect(earlyReveal.body.message).toMatch(/cannot be revealed before/i);

      // Advance revealAt into the past and verify reveal succeeds
      const drawRow = Array.from(mockStore.instance!.tables.draws.values())[0]!;
      drawRow.revealAt = new Date(Date.now() - 1000);

      const allowedReveal = await request(app)
        .post(`/api/v1/draws/groups/${groupId}/my-assignment/reveal`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(allowedReveal.status).toBe(200);
      expect(allowedReveal.body.data.assignment.isRevealed).toBe(true);
      expect(allowedReveal.body.data.assignment.recipientName).toBe("Owner");
    });

    it("blocks draw execution before the group's scheduled drawDate", async () => {
      const owner = await seedUser("owner-scheduled@example.com", "Owner");
      const alice = await seedUser("alice-scheduled@example.com", "Alice");

      const groupId = crypto.randomUUID();
      const futureDrawDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Owner",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
        ],
        { id: groupId, drawDate: futureDrawDate },
      );

      const readinessRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/readiness`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(readinessRes.status).toBe(200);
      expect(readinessRes.body.data.readiness.ready).toBe(false);
      expect(readinessRes.body.data.readiness.warnings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "draw_date_not_reached",
            severity: "blocker",
          }),
        ]),
      );

      const execRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});
      expect(execRes.status).toBe(400);
      expect(execRes.body.message).toMatch(/before the scheduled draw date/i);
    });

    it("preserves group revealDate when revealAt is null and blocks premature reveal", async () => {
      const owner = await seedUser("owner-reveal-preserve@example.com", "Owner");
      const alice = await seedUser("alice-reveal-preserve@example.com", "Alice");

      const groupId = crypto.randomUUID();
      const futureRevealDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Owner",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
        ],
        {
          id: groupId,
          drawDate: new Date(Date.now() - 60_000),
          revealAt: futureRevealDate,
        },
      );

      const execRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({ revealAt: null });
      expect(execRes.status).toBe(201);
      expect(execRes.body.data.draw.revealAt).toBe(futureRevealDate.toISOString());

      const earlyReveal = await request(app)
        .post(`/api/v1/draws/groups/${groupId}/my-assignment/reveal`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(earlyReveal.status).toBe(403);
      expect(earlyReveal.body.message).toMatch(/cannot be revealed before/i);
    });

    it("returns aggregate draw history and personal assignments list across groups", async () => {
      const owner = await seedUser("owner5@example.com", "Owner");
      const alice = await seedUser("alice5@example.com", "Alice");

      const groupId = crypto.randomUUID();
      createGroupContext(
        owner.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Owner",
            gender: "male",
            role: "admin",
            userId: owner.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, { fullName: "Alice", gender: "female", userId: alice.id }),
        ],
        { id: groupId, name: "Winter Gala" },
      );

      await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({});

      const historyRes = await request(app)
        .get("/api/v1/draws/history")
        .set("Authorization", `Bearer ${alice.token}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.history).toHaveLength(1);
      expect(historyRes.body.data.history[0]).toMatchObject({
        groupId,
        groupName: "Winter Gala",
        participantCount: 2,
        crossGenderMatches: 2,
        sameGenderMatches: 0,
      });
      expect(historyRes.body.data.history[0].assignments).toBeUndefined();

      const myListRes = await request(app)
        .get("/api/v1/draws/my-assignments")
        .set("Authorization", `Bearer ${alice.token}`);

      expect(myListRes.status).toBe(200);
      expect(myListRes.body.data.assignments).toHaveLength(1);
      expect(myListRes.body.data.assignments[0].groupId).toBe(groupId);
      expect(myListRes.body.data.assignments[0].isRevealed).toBe(false);
      expect(myListRes.body.data.assignments[0].recipientName).toBeNull();

      // Organizer can view full giver -> recipient pairings; regular members receive 403
      const memberMonitorRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/assignments`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(memberMonitorRes.status).toBe(403);

      const ownerMonitorRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/assignments`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(ownerMonitorRes.status).toBe(200);
      expect(ownerMonitorRes.body.data.assignments).toHaveLength(2);
      expect(ownerMonitorRes.body.data.assignments[0]).toMatchObject({
        giverName: expect.any(String),
        recipientName: expect.any(String),
      });
    });

    it("integrates directly with Phase 3 Prisma Group, Membership, and TEXT Participant records", async () => {
      resetDrawContextProvider();

      const admin = await seedUser("phase3admin@example.com", "Admin");
      const giver = await seedUser("phase3giver@example.com", "Giver");
      const groupId = crypto.randomUUID();

      mockStore.instance!.tables.groups.set(groupId, {
        id: groupId,
        name: "Phase 3 Integrated Group",
        description: null,
        status: "LOCKED",
        visibility: "PRIVATE",
        avatar: "tree",
        budget: 1000,
        currency: "ETB",
        registrationDeadline: null,
        drawDate: new Date(Date.now() - 60_000),
        revealDate: null,
        createdById: admin.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
        id: crypto.randomUUID(),
        groupId,
        userId: admin.id,
        role: "ADMIN",
        joinedAt: new Date(),
      });

      mockStore.instance!.tables.participants.set("p1", {
        id: crypto.randomUUID(),
        groupId,
        userId: admin.id,
        firstName: "Admin",
        lastName: "User",
        email: "phase3admin@example.com",
        phone: null,
        gender: "MALE",
        registrationStatus: "CONFIRMED",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockStore.instance!.tables.participants.set("p2", {
        id: crypto.randomUUID(),
        groupId,
        userId: giver.id,
        firstName: "Giver",
        lastName: "User",
        email: "phase3giver@example.com",
        phone: null,
        gender: "FEMALE",
        registrationStatus: "REGISTERED",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockStore.instance!.tables.participants.set("p3", {
        id: crypto.randomUUID(),
        groupId,
        userId: null,
        firstName: "Unpaid",
        lastName: "Pending",
        email: "unpaid@example.com",
        phone: null,
        gender: "MALE",
        registrationStatus: "PENDING",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const readinessRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/readiness`)
        .set("Authorization", `Bearer ${admin.token}`);

      expect(readinessRes.status).toBe(200);
      expect(readinessRes.body.data.readiness).toMatchObject({
        totalRegistered: 2,
        eligibleCount: 2,
        pendingRegistrationCount: 1,
        ready: true,
      });

      const drawRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({});

      expect(drawRes.status).toBe(201);
      expect(drawRes.body.data.draw).toMatchObject({
        groupId,
        participantCount: 2,
        crossGenderMatches: 2,
      });
      expect(mockStore.instance!.tables.groups.get(groupId)?.status).toBe("COMPLETED");
    });

    it("enforces strict assignment privacy across admin status, draw history, unrevealed getters, and IDOR probes", async () => {
      const admin = await seedUser("privacy-admin@example.com", "Admin");
      const alice = await seedUser("privacy-alice@example.com", "Alice");
      const bob = await seedUser("privacy-bob@example.com", "Bob");
      const outsider = await seedUser("privacy-outsider@example.com", "Outsider");

      const groupId = crypto.randomUUID();
      createGroupContext(
        admin.id,
        [
          makeDrawParticipant(groupId, {
            fullName: "Admin Host",
            gender: "male",
            role: "admin",
            userId: admin.id,
            registrationStatus: "admin",
          }),
          makeDrawParticipant(groupId, {
            fullName: "Alice Secret",
            gender: "female",
            userId: alice.id,
          }),
          makeDrawParticipant(groupId, {
            fullName: "Bob Target",
            gender: "male",
            userId: bob.id,
          }),
        ],
        { id: groupId, name: "Privacy Fortress Group" },
      );

      const execRes = await request(app)
        .post(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({});
      expect(execRes.status).toBe(201);
      // Draw execution response only contains aggregate counts, never pairings
      expect(execRes.body.data.assignments).toBeUndefined();

      // 1. Group draw status & history must never expose individual pairings or giver/recipient info
      const statusRes = await request(app)
        .get(`/api/v1/draws/groups/${groupId}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(statusRes.status).toBe(200);
      expect(JSON.stringify(statusRes.body)).not.toContain("Alice Secret");
      expect(JSON.stringify(statusRes.body)).not.toContain("Bob Target");
      expect(statusRes.body.data.draw.assignments).toBeUndefined();

      const historyRes = await request(app)
        .get("/api/v1/draws/history")
        .set("Authorization", `Bearer ${alice.token}`);
      expect(historyRes.status).toBe(200);
      expect(JSON.stringify(historyRes.body)).not.toContain("recipientName");
      expect(JSON.stringify(historyRes.body)).not.toContain("giverUserId");

      // 2. Unrevealed assignment projections mask recipient fields & omit giver identity
      const aliceUnrevealed = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(aliceUnrevealed.status).toBe(200);
      expect(aliceUnrevealed.body.data.assignment).toMatchObject({
        groupId,
        isRevealed: false,
        revealedAt: null,
        recipientParticipantId: null,
        recipientName: null,
        recipientGender: null,
      });
      expect(aliceUnrevealed.body.data.assignment.giverUserId).toBeUndefined();
      expect(aliceUnrevealed.body.data.assignment.giverParticipantId).toBeUndefined();

      const myListUnrevealed = await request(app)
        .get("/api/v1/draws/my-assignments")
        .set("Authorization", `Bearer ${alice.token}`);
      expect(myListUnrevealed.status).toBe(200);
      expect(myListUnrevealed.body.data.assignments).toHaveLength(1);
      expect(myListUnrevealed.body.data.assignments[0].recipientName).toBeNull();

      // 3. Even if revealAt is in the future AND isRevealed was somehow set, getters keep recipient hidden
      const drawRow = Array.from(mockStore.instance!.tables.draws.values())[0]!;
      drawRow.revealAt = new Date(Date.now() + 60 * 60 * 1000);
      const aliceRow = Array.from(mockStore.instance!.tables.assignments.values()).find(
        (a) => a.giverUserId === alice.id,
      )!;
      aliceRow.isRevealed = true;
      aliceRow.revealedAt = new Date();

      const lockedGetter = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${alice.token}`);
      expect(lockedGetter.status).toBe(200);
      expect(lockedGetter.body.data.assignment.isRevealed).toBe(false);
      expect(lockedGetter.body.data.assignment.recipientName).toBeNull();

      // 4. Outsiders cannot probe or reveal assignments in groups they do not belong to
      const outsiderGet = await request(app)
        .get(`/api/v1/draws/groups/${groupId}/my-assignment`)
        .set("Authorization", `Bearer ${outsider.token}`);
      expect(outsiderGet.status).toBe(200);
      expect(outsiderGet.body.data.assignment).toBeNull();

      const outsiderReveal = await request(app)
        .post(`/api/v1/draws/groups/${groupId}/my-assignment/reveal`)
        .set("Authorization", `Bearer ${outsider.token}`);
      expect(outsiderReveal.status).toBe(404);
    });
  });
});
