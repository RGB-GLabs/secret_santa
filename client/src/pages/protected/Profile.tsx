import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  Heart,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Save,
  Settings,
  Trash2,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { GiftPreferencesForm } from "@/components/preferences/GiftPreferencesForm";
import { type Gender } from "@/types/participant";
import { USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { formatDate } from "@/lib/format";
import { isEmail } from "@/lib/utils";

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];

export default function Profile() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const uploadAvatar = useAuthStore((s) => s.uploadAvatar);
  const changePassword = useAuthStore((s) => s.changePassword);
  const logout = useAuthStore((s) => s.logout);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const navigate = useNavigate();

  const fileRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [gender, setGender] = useState<Gender>(user?.gender ?? "undisclosed");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatarUrl ?? null
  );
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [profileErrors, setProfileErrors] = useState<{
    fullName?: string;
    email?: string;
  }>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
      toast.error("Invalid file", "Please choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image too large", "Please choose an image under 2 MB.");
      return;
    }
    setPendingAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setPendingAvatarFile(null);
      toast.error("Could not read image", "Please choose another image file.");
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof profileErrors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = "Full name must be at least 2 characters.";
    }
    if (!isEmail(email)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    setProfileErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingProfile(true);
    try {
      let nextAvatarUrl = avatarUrl;

      if (pendingAvatarFile) {
        const uploadedUser = await uploadAvatar(pendingAvatarFile);
        nextAvatarUrl = uploadedUser.avatarUrl ?? null;
        setPendingAvatarFile(null);
        setAvatarUrl(nextAvatarUrl);
      }

      if (USE_MOCK_SERVICES) {
        await updateProfile({
          fullName,
          email,
          phone: phone.trim() || null,
          gender,
          avatarUrl: nextAvatarUrl,
        });
      } else {
        await updateProfile({
          fullName,
          ...(gender === "female" || gender === "male" ? { gender } : {}),
          avatarUrl: nextAvatarUrl,
        });
      }
      toast.success("Profile updated", "Your personal details have been saved.");
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Could not update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/\d/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      setPasswordError(
        "New password needs 8+ characters, upper, lower, number, and a special character."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (USE_MOCK_SERVICES) {
        toast.success("Password changed", "Your password has been updated.");
      } else {
        toast.success(
          "Password changed",
          "All active sessions were signed out. Please sign in with your new password."
        );
        navigate("/login");
      }
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Could not change password."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out", "You have been logged out.");
    navigate("/login");
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    toast.info("Signed out everywhere", "All active sessions have been revoked.");
    navigate("/login");
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7">
      <PageHeader
        title="Profile"
        subtitle="Manage your personal information, avatar, and account security."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/settings"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-beige-dark bg-white/70 px-4 text-sm font-medium text-charcoal transition-colors hover:bg-beige/50"
            >
              <Settings size={15} aria-hidden="true" />
              Settings
            </Link>
            <Button
              variant="outline"
              size="sm"
              icon={<LogOut size={15} />}
              onClick={handleLogout}
            >
              Sign out
            </Button>
            {!USE_MOCK_SERVICES && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogoutAll}
              >
                Sign out all
              </Button>
            )}
          </div>
        }
      />

      {/* Profile details form */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-charcoal">
                Personal details
              </h2>
              <p className="mt-0.5 text-xs text-charcoal-soft">
                Member since {formatDate(user.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={user.emailVerified ? "forest" : "beige"}>
                <CheckCircle2 size={12} aria-hidden="true" />
                {user.emailVerified ? "Verified email" : "Unverified"}
              </Badge>
              <Badge variant="outline" className="capitalize">
                {user.role}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
            {/* Avatar upload */}
            <div className="flex flex-wrap items-center gap-5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.fullName}
                  className="h-20 w-20 rounded-2xl border border-beige-dark object-cover shadow-soft"
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-forest font-display text-2xl font-semibold text-cream shadow-soft">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={handleAvatarUpload}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<Camera size={15} />}
                    onClick={() => fileRef.current?.click()}
                  >
                    Upload photo
                  </Button>
                  {avatarUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={15} />}
                      onClick={() => {
                        setAvatarUrl(null);
                        setPendingAvatarFile(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-charcoal-faint">
                  {USE_MOCK_SERVICES
                    ? "PNG, JPG, or WebP up to 2 MB. Stored locally in mock mode."
                    : "PNG, JPG, or WebP up to 2 MB. Uploaded securely to Cloudinary when you save."}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                required
                icon={<UserRound size={16} />}
                value={fullName}
                error={profileErrors.fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Email address"
                type="email"
                required
                icon={<Mail size={16} />}
                value={email}
                error={profileErrors.email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label="Phone number"
                type="tel"
                placeholder="+251 9XX XXX XXX"
                icon={<Phone size={16} />}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Select
                label="Gender"
                value={gender === "female" || gender === "male" ? gender : ""}
                options={[
                  ...(gender !== "female" && gender !== "male"
                    ? [{ value: "", label: "Select Female or Male" }]
                    : []),
                  ...GENDER_OPTIONS,
                ]}
                onChange={(e) => setGender(e.target.value as Gender)}
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                loading={savingProfile}
                icon={<Save size={16} />}
              >
                Save profile
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Password change */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <KeyRound size={18} className="text-wine" aria-hidden="true" />
            Change password
          </h2>
          <p className="mt-0.5 text-xs text-charcoal-soft">
            {USE_MOCK_SERVICES
              ? "Update your mock account password anytime."
              : "Update your account password. Existing sessions will be signed out."}
          </p>
        </CardHeader>
        <CardBody>
          <form onSubmit={handlePasswordChange} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <PasswordInput
                label="Current password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <PasswordInput
                label="New password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <PasswordInput
                label="Confirm new password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            {passwordError && (
              <p role="alert" className="text-xs font-medium text-wine">
                {passwordError}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="outline"
                loading={savingPassword}
              >
                Update password
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Gift preferences */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <Heart size={18} className="text-wine" aria-hidden="true" />
            Gift preferences
          </h2>
          <p className="mt-0.5 text-xs text-charcoal-soft">
            Shared privately with whichever Secret Santa is matched to gift you.
          </p>
        </CardHeader>
        <CardBody>
          <GiftPreferencesForm />
        </CardBody>
      </Card>
    </div>
  );
}
