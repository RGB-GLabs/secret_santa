import crypto from "node:crypto";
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
  recipientUserId: string;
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

export const defaultPreferenceRepo = new InMemoryPreferenceRepository();
export const preferenceService = new PreferenceService(defaultPreferenceRepo);
