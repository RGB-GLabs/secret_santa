import crypto from "node:crypto";
import { prisma } from "../config/database.js";
import type { GiftPreference as PrismaGiftPreference } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import type {
  UpdatePreferenceInput,
  UpsertPreferenceInput,
} from "../validators/preference.validator.js";

export interface GiftPreferenceRecord {
  id: string;
  userId: string;
  favoriteColors: string[];
  hobbies: string;
  favoriteCategories: string[];
  loveToReceive: string;
  avoidReceiving: string;
  dietaryNotes: string;
  additionalNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentRecipientLink {
  groupId: string;
  giverUserId: string;
  recipientUserId: string | null;
  recipientName: string;
}

export interface PreferenceRepository {
  findByUserId(userId: string): Promise<GiftPreferenceRecord | null>;
  create(
    userId: string,
    input: UpsertPreferenceInput,
  ): Promise<GiftPreferenceRecord>;
  upsert(
    userId: string,
    input: UpdatePreferenceInput,
  ): Promise<GiftPreferenceRecord>;
  findAssignmentForGiver(
    giverUserId: string,
    groupId: string,
  ): Promise<AssignmentRecipientLink | null>;
}

export class InMemoryPreferenceRepository implements PreferenceRepository {
  private readonly records = new Map<string, GiftPreferenceRecord>();
  private readonly assignments = new Map<string, AssignmentRecipientLink>();

  seedAssignment(link: AssignmentRecipientLink): void {
    this.assignments.set(`${link.groupId}:${link.giverUserId}`, link);
  }

  clear(): void {
    this.records.clear();
    this.assignments.clear();
  }

  async findByUserId(userId: string): Promise<GiftPreferenceRecord | null> {
    return this.records.get(userId) ?? null;
  }

  async create(
    userId: string,
    input: UpsertPreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    const now = new Date().toISOString();
    const record: GiftPreferenceRecord = {
      id: `pref_${crypto.randomUUID()}`,
      userId,
      favoriteColors: input.favoriteColors ?? [],
      hobbies: input.hobbies ?? "",
      favoriteCategories: input.favoriteCategories ?? [],
      loveToReceive: input.loveToReceive ?? "",
      avoidReceiving: input.avoidReceiving ?? "",
      dietaryNotes: input.dietaryNotes ?? "",
      additionalNotes: input.additionalNotes ?? "",
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(userId, record);
    return record;
  }

  async upsert(
    userId: string,
    input: UpdatePreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    const existing = this.records.get(userId);
    const now = new Date().toISOString();

    if (!existing) {
      return this.create(userId, {
        favoriteColors: input.favoriteColors ?? [],
        hobbies: input.hobbies ?? "",
        favoriteCategories: input.favoriteCategories ?? [],
        loveToReceive: input.loveToReceive ?? "",
        avoidReceiving: input.avoidReceiving ?? "",
        dietaryNotes: input.dietaryNotes ?? "",
        additionalNotes: input.additionalNotes ?? "",
      });
    }

    const updated: GiftPreferenceRecord = {
      ...existing,
      favoriteColors: input.favoriteColors ?? existing.favoriteColors,
      hobbies: input.hobbies ?? existing.hobbies,
      favoriteCategories: input.favoriteCategories ?? existing.favoriteCategories,
      loveToReceive: input.loveToReceive ?? existing.loveToReceive,
      avoidReceiving: input.avoidReceiving ?? existing.avoidReceiving,
      dietaryNotes: input.dietaryNotes ?? existing.dietaryNotes,
      additionalNotes: input.additionalNotes ?? existing.additionalNotes,
      updatedAt: now,
    };
    this.records.set(userId, updated);
    return updated;
  }

  async findAssignmentForGiver(
    giverUserId: string,
    groupId: string,
  ): Promise<AssignmentRecipientLink | null> {
    return this.assignments.get(`${groupId}:${giverUserId}`) ?? null;
  }
}

export class PreferenceService {
  constructor(private readonly repo: PreferenceRepository) {}

  async getMyPreferences(userId: string): Promise<GiftPreferenceRecord | null> {
    return this.repo.findByUserId(userId);
  }

  async createMyPreferences(
    userId: string,
    input: UpsertPreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    const existing = await this.repo.findByUserId(userId);
    if (existing) {
      throw new AppError(
        "Gift preferences already exist. Use PUT to update them.",
        409,
      );
    }
    return this.repo.create(userId, input);
  }

  async updateMyPreferences(
    userId: string,
    input: UpdatePreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    return this.repo.upsert(userId, input);
  }

  /**
   * Privacy guard: returns a recipient's gift preferences ONLY if `giverUserId`
   * is genuinely assigned to that recipient in `groupId`.
   */
  async getRecipientPreferencesForSecretSanta(
    giverUserId: string,
    groupId: string,
  ): Promise<{
    recipientName: string;
    preferences: Omit<GiftPreferenceRecord, "userId"> | null;
  }> {
    const assignment = await this.repo.findAssignmentForGiver(
      giverUserId,
      groupId,
    );
    if (!assignment) {
      throw new AppError(
        "You are not assigned a recipient in this group",
        403,
      );
    }

    if (!assignment.recipientUserId) {
      return { recipientName: assignment.recipientName, preferences: null };
    }

    const prefs = await this.repo.findByUserId(assignment.recipientUserId);
    if (!prefs) {
      return { recipientName: assignment.recipientName, preferences: null };
    }

    const { userId: _omitUserId, ...safePrefs } = prefs;
    return {
      recipientName: assignment.recipientName,
      preferences: safePrefs,
    };
  }
}

function toPreferenceRecord(row: PrismaGiftPreference): GiftPreferenceRecord {
  return {
    id: row.id,
    userId: row.userId,
    favoriteColors: [...row.favoriteColors],
    hobbies: row.hobbies,
    favoriteCategories: [...row.favoriteCategories],
    loveToReceive: row.loveToReceive,
    avoidReceiving: row.avoidReceiving,
    dietaryNotes: row.dietaryNotes,
    additionalNotes: row.additionalNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class PrismaPreferenceRepository implements PreferenceRepository {
  async findByUserId(userId: string): Promise<GiftPreferenceRecord | null> {
    const row = await prisma.giftPreference.findUnique({ where: { userId } });
    return row ? toPreferenceRecord(row) : null;
  }

  async create(
    userId: string,
    input: UpsertPreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    const row = await prisma.giftPreference.create({
      data: {
        userId,
        favoriteColors: input.favoriteColors ?? [],
        hobbies: input.hobbies ?? "",
        favoriteCategories: input.favoriteCategories ?? [],
        loveToReceive: input.loveToReceive ?? "",
        avoidReceiving: input.avoidReceiving ?? "",
        dietaryNotes: input.dietaryNotes ?? "",
        additionalNotes: input.additionalNotes ?? "",
      },
    });
    return toPreferenceRecord(row);
  }

  async upsert(
    userId: string,
    input: UpdatePreferenceInput,
  ): Promise<GiftPreferenceRecord> {
    const row = await prisma.giftPreference.upsert({
      where: { userId },
      create: {
        userId,
        favoriteColors: input.favoriteColors ?? [],
        hobbies: input.hobbies ?? "",
        favoriteCategories: input.favoriteCategories ?? [],
        loveToReceive: input.loveToReceive ?? "",
        avoidReceiving: input.avoidReceiving ?? "",
        dietaryNotes: input.dietaryNotes ?? "",
        additionalNotes: input.additionalNotes ?? "",
      },
      update: {
        ...(input.favoriteColors !== undefined
          ? { favoriteColors: input.favoriteColors }
          : {}),
        ...(input.hobbies !== undefined ? { hobbies: input.hobbies } : {}),
        ...(input.favoriteCategories !== undefined
          ? { favoriteCategories: input.favoriteCategories }
          : {}),
        ...(input.loveToReceive !== undefined
          ? { loveToReceive: input.loveToReceive }
          : {}),
        ...(input.avoidReceiving !== undefined
          ? { avoidReceiving: input.avoidReceiving }
          : {}),
        ...(input.dietaryNotes !== undefined
          ? { dietaryNotes: input.dietaryNotes }
          : {}),
        ...(input.additionalNotes !== undefined
          ? { additionalNotes: input.additionalNotes }
          : {}),
      },
    });
    return toPreferenceRecord(row);
  }

  async findAssignmentForGiver(
    giverUserId: string,
    groupId: string,
  ): Promise<AssignmentRecipientLink | null> {
    const assignment = await prisma.assignment.findFirst({
      where: { groupId, giverUserId },
      select: {
        groupId: true,
        giverUserId: true,
        recipientUserId: true,
        recipientName: true,
      },
    });
    if (!assignment) {
      return null;
    }
    return {
      groupId: assignment.groupId,
      giverUserId,
      recipientUserId: assignment.recipientUserId,
      recipientName: assignment.recipientName,
    };
  }
}

export const defaultPreferenceRepo = new PrismaPreferenceRepository();
export const preferenceService = new PreferenceService(defaultPreferenceRepo);
