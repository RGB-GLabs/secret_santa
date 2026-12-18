import crypto from "node:crypto";
import path from "node:path";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";
import { signAccessToken } from "../src/utils/jwt.js";
import {
  createGroupSchema,
  createInvitationSchema,
  createParticipantSchema,
  importRowSchema,
  participantListQuerySchema,
  updateGroupSchema,
  updateParticipantSchema,
} from "../src/validators/group.validator.js";
import { MemberRole, Prisma } from "../src/generated/prisma/client.js";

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
import { groupService } from "../src/services/group.service.js";
import { participantService } from "../src/services/participant.service.js";
import { invitationService } from "../src/services/invitation.service.js";

function createUser(overrides: Record<string, unknown> = {}) {
  const id = crypto.randomUUID();
  const user = {
    id,
    email: `user-${id.slice(0, 8)}@test.com`,
    passwordHash: "hash",
    firstName: "Meaza",
    lastName: "Tester",
    profilePicture: null,
    role: "USER" as const,
    isEmailVerified: true,
    isActive: true,
    registrationPaymentStatus: "NOT_REQUIRED" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockStore.instance!.tables.users.set(user.id, user);
  return user;
}

function tokenFor(userId: string) {
  return signAccessToken(userId, "USER");
}

beforeEach(() => {
  mockStore.instance?.reset();
});

// ── Unit tests: Validators ────────────────────────────────────────────────────

describe("Unit — Phase 3 Zod validators", () => {
  it("validates createGroupSchema and normalizes currency uppercase", () => {
    const now = Date.now();
    const parsed = createGroupSchema.parse({
      name: "  Office Exchange  ",
      currency: "etb",
      budget: 500,
      participationFee: 0,
      registrationDeadline: new Date(now + 3 * 86400000).toISOString(),
      drawDate: new Date(now + 7 * 86400000).toISOString(),
      revealDate: new Date(now + 14 * 86400000).toISOString(),
    });
    expect(parsed.name).toBe("Office Exchange");
    expect(parsed.currency).toBe("ETB");
  });

  it("rejects createGroupSchema when registrationDeadline >= drawDate", () => {
    const now = Date.now();
    const res = createGroupSchema.safeParse({
      name: "Bad Dates",
      registrationDeadline: new Date(now + 10 * 86400000).toISOString(),
      drawDate: new Date(now + 5 * 86400000).toISOString(),
    });
    expect(res.success).toBe(false);
  });

  it("rejects updateGroupSchema with invalid currency length", () => {
    const res = updateGroupSchema.safeParse({ currency: "BIRR" });
    expect(res.success).toBe(false);
  });

  it("normalizes participant email to lowercase in createParticipantSchema", () => {
    const parsed = createParticipantSchema.parse({
      firstName: "Sara",
      lastName: "Bekele",
      email: "  SARA.BEKELE@Example.COM ",
      gender: "FEMALE",
    });
    expect(parsed.email).toBe("sara.bekele@example.com");
  });

  it("rejects invalid status values in updateParticipantSchema", () => {
    const res = updateParticipantSchema.safeParse({ paymentStatus: "FREE" });
    expect(res.success).toBe(false);
  });

  it("coerces page and limit in participantListQuerySchema and caps limit at 100", () => {
    const ok = participantListQuerySchema.parse({ page: "2", limit: "25", sortBy: "firstName", order: "asc" });
    expect(ok.page).toBe(2);
    expect(ok.limit).toBe(25);
    expect(participantListQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });

  it("validates importRowSchema and createInvitationSchema bounds", () => {
    expect(importRowSchema.safeParse({ firstName: "A", lastName: "B", email: "bad" }).success).toBe(false);
    expect(createInvitationSchema.safeParse({ expiresInDays: 0 }).success).toBe(false);
    expect(createInvitationSchema.safeParse({ expiresInDays: 91 }).success).toBe(false);
    expect(createInvitationSchema.safeParse({ expiresInDays: 14 }).success).toBe(true);
  });
});

// ── Unit tests: Services ──────────────────────────────────────────────────────

describe("Unit — Group, Participant & Invitation services", () => {
  it("groupService.createGroup creates ADMIN membership and formats response", async () => {
    const owner = createUser();
    const created = await groupService.createGroup(owner.id, {
      name: "Unit Test Group",
      visibility: "PRIVATE",
      budget: 800,
    });
    expect(created.name).toBe("Unit Test Group");
    expect(created.myRole).toBe(MemberRole.ADMIN);
    expect(created.memberCount).toBe(1);
    expect(created.budget).toBe("800");
  });

  it("participantService.listParticipants paginates, sorts, and filters accurately", async () => {
    const owner = createUser();
    const group = await groupService.createGroup(owner.id, { name: "Paginated Group" });

    await participantService.createParticipant(group.id, owner.id, {
      firstName: "Zoe",
      lastName: "One",
      email: "zoe@test.com",
      gender: "FEMALE",
    });
    await participantService.createParticipant(group.id, owner.id, {
      firstName: "Abel",
      lastName: "Two",
      email: "abel@test.com",
      gender: "MALE",
    });
    await participantService.createParticipant(group.id, owner.id, {
      firstName: "Blen",
      lastName: "Three",
      email: "blen@test.com",
      gender: "FEMALE",
    });

    const page1 = await participantService.listParticipants(group.id, owner.id, {
      sortBy: "firstName",
      order: "asc",
      page: 1,
      limit: 2,
    });
    expect(page1.total).toBe(3);
    expect(page1.participants.map((p) => p.firstName)).toEqual(["Abel", "Blen"]);

    const page2 = await participantService.listParticipants(group.id, owner.id, {
      sortBy: "firstName",
      order: "asc",
      page: 2,
      limit: 2,
    });
    expect(page2.participants.map((p) => p.firstName)).toEqual(["Zoe"]);
  });

  it("invitationService auto-expires stale pending invitations on validate and list", async () => {
    const owner = createUser();
    const group = await groupService.createGroup(owner.id, { name: "Expiry Group" });
    const inv = await invitationService.createInvitation(group.id, owner.id, {});

    // Force expiresAt into the past
    const stored = mockStore.instance!.tables.invitations.get(inv.id)!;
    stored.expiresAt = new Date(Date.now() - 60_000);

    await expect(invitationService.validateInvitation(inv.code)).rejects.toThrow("expired");

    const list = await invitationService.listInvitations(group.id, owner.id);
    expect(list[0]?.status).toBe("EXPIRED");
  });
});

// ── Database constraints ──────────────────────────────────────────────────────

describe("Database Constraints — Phase 3 schema invariants", () => {
  it("enforces GroupMembership @@unique([groupId, userId]) with P2002", async () => {
    const user = createUser();
    const group = await groupService.createGroup(user.id, { name: "Constraint Group" });

    await expect(
      mockStore.instance!.client.groupMembership.create({
        data: { groupId: group.id, userId: user.id, role: "MEMBER" },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("enforces Participant @@unique([groupId, email]) within a group while allowing same email in another group", async () => {
    const owner = createUser();
    const g1 = await groupService.createGroup(owner.id, { name: "Group One" });
    const g2 = await groupService.createGroup(owner.id, { name: "Group Two" });

    await mockStore.instance!.client.participant.create({
      data: {
        groupId: g1.id,
        firstName: "Same",
        lastName: "Person",
        email: "shared@test.com",
      },
    });

    // Same group + same email -> P2002
    await expect(
      mockStore.instance!.client.participant.create({
        data: {
          groupId: g1.id,
          firstName: "Dup",
          lastName: "Person",
          email: "shared@test.com",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    // Different group + same email -> succeeds
    const inGroup2 = await mockStore.instance!.client.participant.create({
      data: {
        groupId: g2.id,
        firstName: "Same",
        lastName: "Person",
        email: "shared@test.com",
      },
    });
    expect(inGroup2.groupId).toBe(g2.id);
  });

  it("enforces Invitation @unique code constraint with P2002", async () => {
    const owner = createUser();
    const group = await groupService.createGroup(owner.id, { name: "Unique Code Group" });

    await mockStore.instance!.client.invitation.create({
      data: {
        groupId: group.id,
        invitedByUserId: owner.id,
        code: "fixed-unique-code-123",
        expiresAt: new Date(Date.now() + 86400000),
      },
    });

    await expect(
      mockStore.instance!.client.invitation.create({
        data: {
          groupId: group.id,
          invitedByUserId: owner.id,
          code: "fixed-unique-code-123",
          expiresAt: new Date(Date.now() + 86400000),
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});

// ── End-to-End Integration & API Tests ────────────────────────────────────────

describe("Integration & API — Complete Phase 3 lifecycle", () => {
  it("runs create group -> bulk XLSX import -> invite existing participant -> accept (links userId) -> settings -> archive", async () => {
    const admin = createUser({ email: "admin@santa.et", firstName: "Admin", lastName: "One" });
    const invitee = createUser({ email: "liya@santa.et", firstName: "Liya", lastName: "Kebede" });
    const adminToken = tokenFor(admin.id);
    const inviteeToken = tokenFor(invitee.id);

    // 1. Admin creates group
    const createRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Addis Secret Santa",
        visibility: "PRIVATE",
        budget: 1000,
        participationFee: 100,
      });
    expect(createRes.status).toBe(201);
    const groupId = createRes.body.data.id as string;

    // 2. Admin uploads Excel (.xlsx) buffer for import preview
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { firstName: "Liya", lastName: "Kebede", email: "liya@santa.et", gender: "FEMALE" },
      { firstName: "Dawit", lastName: "Mulugeta", email: "dawit@santa.et", gender: "MALE" },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "Participants");
    const xlsxBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const previewRes = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", xlsxBuffer, {
        filename: "participants.xlsx",
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.valid).toHaveLength(2);

    // 3. Admin confirms bulk import
    const confirmRes = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ rows: previewRes.body.data.valid });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data).toEqual({ imported: 2, skipped: 0 });

    // 4. Admin creates targeted invitation for Liya
    const invRes = await request(app)
      .post(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "liya@santa.et" });
    expect(invRes.status).toBe(201);
    const invCode = invRes.body.data.code as string;

    // 5. Liya validates and accepts invitation; existing participant record links to her userId without duplicating
    const valRes = await request(app).get(`/api/v1/invitations/${invCode}`);
    expect(valRes.status).toBe(200);

    const acceptRes = await request(app)
      .post(`/api/v1/invitations/${invCode}/accept`)
      .set("Authorization", `Bearer ${inviteeToken}`);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe("ACCEPTED");

    const listParticipantsRes = await request(app)
      .get(`/api/v1/groups/${groupId}/participants?sortBy=firstName&order=asc`)
      .set("Authorization", `Bearer ${inviteeToken}`);
    expect(listParticipantsRes.status).toBe(200);
    expect(listParticipantsRes.body.data.total).toBe(2);
    const liyaRecord = listParticipantsRes.body.data.participants.find(
      (p: { email: string }) => p.email === "liya@santa.et",
    );
    expect(liyaRecord.userId).toBe(invitee.id);

    // 6. Admin updates group status to ACTIVE and updates settings
    const settingsRes = await request(app)
      .patch(`/api/v1/groups/${groupId}/settings`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "ACTIVE", budget: 1500 });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.status).toBe("ACTIVE");
    expect(settingsRes.body.data.budget).toBe("1500");

    // 7. Admin archives group; subsequent non-status edits are blocked with 403
    const delRes = await request(app)
      .delete(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const blockedRes = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Cannot Edit Archived" });
    expect(blockedRes.status).toBe(403);
  });

  it("handles CSV fixture import and returns structured error when fixture has wrong columns", async () => {
    const admin = createUser();
    const token = tokenFor(admin.id);
    const groupRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Fixture Group" });
    const groupId = groupRes.body.data.id as string;

    const badColumns = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.resolve("tests/fixtures/import-missing-columns.csv"));
    expect(badColumns.status).toBe(400);
  });
});

// Ensure Prisma namespace import is acknowledged
void Prisma;
