import { useEffect, useState, type FormEvent } from "react";
import { Check, Heart, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import {
  COLOR_SUGGESTIONS,
  GIFT_CATEGORY_OPTIONS,
  type UpsertGiftPreferencesInput,
} from "@/types/preferences";
import { useAuthStore } from "@/stores/authStore";
import * as preferencesService from "@/services/api/preferencesService";
import { toast } from "@/stores/toastStore";
import { cn } from "@/lib/utils";

interface GiftPreferencesFormProps {
  onSaved?: () => void;
}

export function GiftPreferencesForm({ onSaved }: GiftPreferencesFormProps) {
  const user = useAuthStore((s) => s.user);

  const [favoriteColors, setFavoriteColors] = useState<string[]>([]);
  const [customColor, setCustomColor] = useState("");
  const [hobbies, setHobbies] = useState("");
  const [favoriteCategories, setFavoriteCategories] = useState<string[]>([]);
  const [loveToReceive, setLoveToReceive] = useState("");
  const [avoidReceiving, setAvoidReceiving] = useState("");
  const [dietaryNotes, setDietaryNotes] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingPreferences, setLoadingPreferences] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoadingPreferences(false);
      return;
    }
    let cancelled = false;
    setLoadingPreferences(true);
    void preferencesService
      .getMyPreferences(user.id)
      .then((existing) => {
        if (cancelled || !existing) return;
        setFavoriteColors(existing.favoriteColors ?? []);
        setHobbies(existing.hobbies ?? "");
        setFavoriteCategories(existing.favoriteCategories ?? []);
        setLoveToReceive(existing.loveToReceive ?? "");
        setAvoidReceiving(existing.avoidReceiving ?? "");
        setDietaryNotes(existing.dietaryNotes ?? "");
        setAdditionalNotes(existing.additionalNotes ?? "");
      })
      .catch(() => {
        // Keep form editable even if initial fetch fails.
      })
      .finally(() => {
        if (!cancelled) setLoadingPreferences(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!user) return null;
  if (loadingPreferences) return <GiftPreferencesSkeleton />;

  const toggleColor = (color: string) => {
    setFavoriteColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const addCustomColor = () => {
    const clean = customColor.trim();
    if (!clean) return;
    if (!favoriteColors.includes(clean)) {
      setFavoriteColors((prev) => [...prev, clean]);
    }
    setCustomColor("");
  };

  const toggleCategory = (cat: string) => {
    setFavoriteCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: UpsertGiftPreferencesInput = {
        favoriteColors,
        hobbies,
        favoriteCategories,
        loveToReceive,
        avoidReceiving,
        dietaryNotes,
        additionalNotes,
      };
      await preferencesService.upsertMyPreferences(user, payload);
      toast.success(
        "Gift preferences saved",
        "Only your assigned Secret Santa can view these hints."
      );
      onSaved?.();
    } catch (err) {
      toast.error(
        "Could not save preferences",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-xl border border-forest/25 bg-forest/5 p-3.5 text-xs text-charcoal-soft">
        <Sparkles size={15} className="mt-0.5 shrink-0 text-forest" aria-hidden="true" />
        <span>
          Your wishlist is private and visible{" "}
          <strong className="text-charcoal">only</strong> to the person drawn as
          your Secret Santa.
        </span>
      </div>

      {/* Favorite colors */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-charcoal">
          Favorite colors
        </label>
        <div className="flex flex-wrap gap-2">
          {COLOR_SUGGESTIONS.map((color) => {
            const active = favoriteColors.includes(color);
            return (
              <button
                key={color}
                type="button"
                onClick={() => toggleColor(color)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-wine bg-wine text-cream"
                    : "border-beige-dark bg-white/70 text-charcoal-soft hover:border-wine/50 hover:text-charcoal"
                )}
              >
                {active && <Check size={12} aria-hidden="true" />}
                {color}
              </button>
            );
          })}
          {favoriteColors
            .filter(
              (c) =>
                !(COLOR_SUGGESTIONS as readonly string[]).includes(c)
            )
            .map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggleColor(c)}
                className="inline-flex items-center gap-1.5 rounded-full border border-wine bg-wine px-3 py-1.5 text-xs font-medium text-cream"
              >
                <Check size={12} aria-hidden="true" />
                {c}
              </button>
            ))}
        </div>
        <div className="flex gap-2 pt-1">
          <Input
            placeholder="Add another color (e.g. Emerald)"
            value={customColor}
            onChange={(e) => setCustomColor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomColor();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={addCustomColor}>
            Add
          </Button>
        </div>
      </div>

      {/* Favorite categories */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-charcoal">
          Favorite gift categories
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          {GIFT_CATEGORY_OPTIONS.map((cat) => {
            const active = favoriteCategories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors",
                  active
                    ? "border-forest bg-forest/10 text-forest"
                    : "border-beige-dark/70 bg-white/70 text-charcoal-soft hover:bg-beige/40"
                )}
              >
                <span>{cat}</span>
                {active && <Heart size={13} className="fill-current" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <Input
        label="Favorite hobbies & interests"
        placeholder="e.g. Coffee brewing, reading, hiking, sketching"
        value={hobbies}
        onChange={(e) => setHobbies(e.target.value)}
      />

      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-charcoal">
          Things I would love to receive
        </label>
        <textarea
          rows={3}
          value={loveToReceive}
          onChange={(e) => setLoveToReceive(e.target.value)}
          placeholder="List a few thoughtful ideas within the group budget…"
          className="w-full rounded-xl border border-beige-dark bg-white/80 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-charcoal">
          Things I would prefer not to receive
        </label>
        <textarea
          rows={2}
          value={avoidReceiving}
          onChange={(e) => setAvoidReceiving(e.target.value)}
          placeholder="e.g. Strong fragrances, novelty items…"
          className="w-full rounded-xl border border-beige-dark bg-white/80 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Dietary or allergy considerations (optional)"
          placeholder="e.g. Nut-free, dairy-free, vegetarian"
          value={dietaryNotes}
          onChange={(e) => setDietaryNotes(e.target.value)}
        />
        <Input
          label="Additional notes (optional)"
          placeholder="Sizes, delivery hints, etc."
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
        />
      </div>

      <div className="flex justify-end pt-1">
        <Button type="submit" loading={saving} icon={<Save size={16} />}>
          {saving ? "Saving…" : "Save gift preferences"}
        </Button>
      </div>
    </form>
  );
}

function GiftPreferencesSkeleton() {
  return (
    <SkeletonRegion label="Loading gift preferences" className="space-y-5">
      <Skeleton className="h-16 w-full rounded-xl" />
      {[0, 1, 2].map((section) => (
        <div key={section} className="space-y-2.5">
          <Skeleton className="h-4 w-32" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((pill) => (
              <Skeleton key={pill} className="h-8 w-24 rounded-full" />
            ))}
          </div>
        </div>
      ))}
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-11 w-40 rounded-xl" />
    </SkeletonRegion>
  );
}
