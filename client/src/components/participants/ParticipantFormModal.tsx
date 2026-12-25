import { useEffect, useState, type FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { Participant, Gender, RegistrationStatus } from "@/types";
import { GENDER_LABELS } from "@/types/participant";
import { isEmail } from "@/lib/utils";

const GENDER_OPTIONS = Object.entries(GENDER_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const EDIT_REGISTRATION_OPTIONS = [
  { value: "registered", label: "Registered" },
  { value: "pending", label: "Pending" },
];

export interface ParticipantFormValues {
  fullName: string;
  participantId: string;
  gender: Gender;
  email: string;
  phone: string;
  registrationStatus: RegistrationStatus;
}

const EMPTY: ParticipantFormValues = {
  fullName: "",
  participantId: "",
  gender: "undisclosed",
  email: "",
  phone: "",
  registrationStatus: "pending",
};

interface ParticipantFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: ParticipantFormValues) => Promise<void> | void;
  editing?: Participant | null;
  /** Existing IDs in the group, to enforce uniqueness. */
  existingIds: string[];
  submitting?: boolean;
}

export function ParticipantFormModal({
  open,
  onClose,
  onSubmit,
  editing,
  existingIds,
  submitting,
}: ParticipantFormModalProps) {
  const [values, setValues] = useState<ParticipantFormValues>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof ParticipantFormValues, string>>>({});

  useEffect(() => {
    if (open) {
      setValues(
        editing
          ? {
              fullName: editing.fullName,
              participantId: editing.participantId,
              gender: editing.gender,
              email: editing.email ?? "",
              phone: editing.phone ?? "",
              registrationStatus: editing.registrationStatus,
            }
          : EMPTY
      );
      setErrors({});
    }
  }, [open, editing]);

  const set = <K extends keyof ParticipantFormValues>(
    key: K,
    value: ParticipantFormValues[K]
  ) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (values.fullName.trim().length < 2) {
      next.fullName = "Full name is required.";
    }
    const id = values.participantId.trim().toUpperCase();
    if (!id) {
      next.participantId = "Participant ID is required.";
    } else if (
      existingIds.includes(id) &&
      (!editing || editing.participantId.toUpperCase() !== id)
    ) {
      next.participantId = `ID “${id}” is already used in this group.`;
    }
    if (values.email && !isEmail(values.email)) {
      next.email = "Enter a valid email address.";
    }
    if (values.phone && !/^[+\d][\d\s\-()]{6,19}$/.test(values.phone.trim())) {
      next.phone = "Enter a valid phone number.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit(values);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.fullName}` : "Add participant"}
      description={
        editing
          ? "Update the participant's details. Unchanged fields keep their current values."
          : "Add someone to the group. Email and phone are optional."
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input
          label="Full name"
          required
          placeholder="e.g. Sara Bekele"
          value={values.fullName}
          error={errors.fullName}
          onChange={(e) => set("fullName", e.target.value)}
        />
        <Input
          label="Participant ID"
          required
          placeholder="e.g. FAM-007"
          value={values.participantId}
          error={errors.participantId}
          hint="A unique identifier within the group."
          onChange={(e) => set("participantId", e.target.value)}
        />
        <Select
          label="Gender"
          required
          options={GENDER_OPTIONS}
          value={values.gender}
          onChange={(e) => set("gender", e.target.value as Gender)}
          hint="Used for matching preferences in a later phase."
        />
        <Input
          label="Email (optional)"
          type="email"
          placeholder="sara@example.com"
          value={values.email}
          error={errors.email}
          onChange={(e) => set("email", e.target.value)}
        />
        <Input
          label="Phone (optional)"
          type="tel"
          placeholder="+251 91 123 4567"
          value={values.phone}
          error={errors.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
        {editing && editing.registrationStatus !== "admin" && (
          <Select
            label="Registration status"
            options={EDIT_REGISTRATION_OPTIONS}
            value={values.registrationStatus === "registered" ? "registered" : "pending"}
            onChange={(e) => set("registrationStatus", e.target.value as RegistrationStatus)}
            hint="Only registered participants are included in the draw."
          />
        )}
        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? "Save changes" : "Add participant"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
