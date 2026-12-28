import { cn } from "@/lib/utils";

export const GROUP_AVATARS = [
  { id: "tree", label: "Cozy pine tree" },
  { id: "gift", label: "Wrapped gift" },
  { id: "santa", label: "Santa hat" },
  { id: "snowflake", label: "Soft snowflake" },
  { id: "star", label: "Little star" },
  { id: "reindeer", label: "Friendly reindeer" },
  { id: "cheers", label: "Clinking glasses" },
  { id: "candle", label: "Warm candle" },
  { id: "scarf", label: "Winter scarf" },
  { id: "cookie", label: "Christmas cookie" },
] as const;

export type GroupAvatarId = (typeof GROUP_AVATARS)[number]["id"];

const AVATAR_IDS = new Set<string>(GROUP_AVATARS.map((avatar) => avatar.id));

// Legacy emoji values may still live in mock localStorage or old API payloads.
const LEGACY_AVATAR_MAP: Record<string, GroupAvatarId> = {
  "\u{1F384}": "tree",
  "\u{1F385}": "santa",
  "\u{1F381}": "gift",
  "\u{2744}\u{FE0F}": "snowflake",
  "\u{2B50}": "star",
  "\u{1F98C}": "reindeer",
  "\u{1F942}": "cheers",
  "\u{1F56F}\u{FE0F}": "candle",
  "\u{1F9E3}": "scarf",
  "\u{1F36A}": "cookie",
};

export function normalizeGroupAvatar(value: string | null | undefined): GroupAvatarId {
  if (!value) return "gift";
  if (AVATAR_IDS.has(value)) return value as GroupAvatarId;
  return LEGACY_AVATAR_MAP[value] ?? "gift";
}

export function getGroupAvatarLabel(value: string | null | undefined): string {
  const id = normalizeGroupAvatar(value);
  return GROUP_AVATARS.find((avatar) => avatar.id === id)?.label ?? "Wrapped gift";
}

interface GroupAvatarProps {
  avatar?: string | null;
  className?: string;
  /** Provide a title when the avatar conveys meaning on its own. */
  title?: string;
}

function Backdrop({ tone }: { tone: string }) {
  return (
    <>
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="18"
        fill="#F8F3EA"
        stroke="#E4D8C6"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="33" r="23" fill={tone} />
      <circle cx="50" cy="14" r="5" fill="#FFFFFF" opacity="0.35" />
      <circle cx="14" cy="52" r="7" fill="#FFFFFF" opacity="0.22" />
    </>
  );
}

function TreeArt() {
  return (
    <>
      <Backdrop tone="#E7EEE5" />
      <path
        d="M32 7 l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"
        fill="#D2B078"
      />
      <rect x="29" y="47" width="6" height="9" rx="2" fill="#A98B6B" />
      <path d="M32 14 L42 27 H22 Z" fill="#8FA997" />
      <path d="M32 22 L47 39 H17 Z" fill="#789582" />
      <path d="M32 32 L52 50 H12 Z" fill="#5F806B" />
      <circle cx="26" cy="35" r="1.8" fill="#E4CCA0" />
      <circle cx="38" cy="41" r="1.8" fill="#C98D8D" />
      <circle cx="30" cy="45" r="1.8" fill="#F1E4C7" />
      <circle cx="40" cy="31" r="1.5" fill="#F1E4C7" />
    </>
  );
}

function GiftArt() {
  return (
    <>
      <Backdrop tone="#F2E5E5" />
      <rect x="14" y="30" width="36" height="24" rx="5" fill="#B56B74" />
      <rect x="12" y="23" width="40" height="9" rx="4.5" fill="#9E4A57" />
      <rect x="29" y="23" width="6" height="31" fill="#F6EDE0" />
      <path
        d="M32 23 C27 13 17 15 20 20 C22 23 27 23 32 23 Z"
        fill="#F6EDE0"
      />
      <path
        d="M32 23 C37 13 47 15 44 20 C42 23 37 23 32 23 Z"
        fill="#F6EDE0"
      />
      <circle cx="32" cy="23" r="3.2" fill="#D8B78A" />
      <circle cx="22" cy="41" r="1.4" fill="#DFA4AB" />
      <circle cx="42" cy="44" r="1.4" fill="#DFA4AB" />
    </>
  );
}

function SantaArt() {
  return (
    <>
      <Backdrop tone="#F1E2E2" />
      <path d="M17 25 C20 11 43 9 47 25 Z" fill="#9E4A57" />
      <path
        d="M18 39 C19 53 26 58 32 58 C38 58 45 53 46 39 C42 45 37 47 32 47 C27 47 22 45 18 39 Z"
        fill="#FBF6EE"
      />
      <circle cx="32" cy="36" r="13" fill="#EDCDB8" />
      <rect x="15" y="23" width="34" height="6" rx="3" fill="#FBF6EE" />
      <circle cx="48" cy="15" r="4" fill="#FBF6EE" />
      <circle cx="26" cy="35" r="1.5" fill="#5C4A43" />
      <circle cx="38" cy="35" r="1.5" fill="#5C4A43" />
      <circle cx="23" cy="39" r="2.2" fill="#E3B1A6" opacity="0.85" />
      <circle cx="41" cy="39" r="2.2" fill="#E3B1A6" opacity="0.85" />
      <circle cx="32" cy="38" r="2.4" fill="#D89A8E" />
      <path d="M27 43 Q32 40 37 43 Q35 46 32 45 Q29 46 27 43 Z" fill="#FBF6EE" />
    </>
  );
}

function SnowflakeArt() {
  const branch = (
    <>
      <path d="M32 11 V55" />
      <path d="M32 20 l-5 -4 M32 20 l5 -4" />
      <path d="M32 46 l-5 4 M32 46 l5 4" />
      <path d="M32 28 l-4 -3 M32 28 l4 -3" />
      <path d="M32 38 l-4 3 M32 38 l4 3" />
    </>
  );
  return (
    <>
      <Backdrop tone="#E5EBEF" />
      <g
        fill="none"
        stroke="#7E99A8"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g>{branch}</g>
        <g transform="rotate(60 32 33)">{branch}</g>
        <g transform="rotate(120 32 33)">{branch}</g>
      </g>
      <circle cx="32" cy="33" r="4.5" fill="#F8F3EA" stroke="#7E99A8" strokeWidth="2.2" />
    </>
  );
}

function StarArt() {
  return (
    <>
      <Backdrop tone="#F0E9D9" />
      <polygon
        points="32,9 39,24 55,26 43,37 47,53 32,45 17,53 21,37 9,26 25,24"
        fill="#CDAE74"
        stroke="#B5925C"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="27" cy="32" r="1.5" fill="#6B5B45" />
      <circle cx="37" cy="32" r="1.5" fill="#6B5B45" />
      <path
        d="M28.5 37 Q32 40 35.5 37"
        fill="none"
        stroke="#6B5B45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="23" cy="35" r="1.8" fill="#E8B7AD" opacity="0.8" />
      <circle cx="41" cy="35" r="1.8" fill="#E8B7AD" opacity="0.8" />
    </>
  );
}

function ReindeerArt() {
  return (
    <>
      <Backdrop tone="#EFE7DD" />
      <g
        fill="none"
        stroke="#9B7A5A"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M24 24 C22 18 18 15 16 9 M21 17 L15 18 M22 20 L17 23" />
        <path d="M40 24 C42 18 46 15 48 9 M43 17 L49 18 M42 20 L47 23" />
      </g>
      <ellipse cx="18" cy="30" rx="5" ry="8" fill="#B88F6B" transform="rotate(-28 18 30)" />
      <ellipse cx="46" cy="30" rx="5" ry="8" fill="#B88F6B" transform="rotate(28 46 30)" />
      <ellipse cx="18" cy="30" rx="2.3" ry="4.5" fill="#E1C1B2" transform="rotate(-28 18 30)" />
      <ellipse cx="46" cy="30" rx="2.3" ry="4.5" fill="#E1C1B2" transform="rotate(28 46 30)" />
      <ellipse cx="32" cy="37" rx="16" ry="15" fill="#C79F79" />
      <ellipse cx="32" cy="45" rx="10" ry="7.5" fill="#E8D2BA" />
      <circle cx="26" cy="34" r="1.6" fill="#5C4A43" />
      <circle cx="38" cy="34" r="1.6" fill="#5C4A43" />
      <circle cx="32" cy="42.5" r="3.6" fill="#A65F5F" />
      <circle cx="22" cy="39" r="1.9" fill="#E7B3A8" opacity="0.85" />
      <circle cx="42" cy="39" r="1.9" fill="#E7B3A8" opacity="0.85" />
    </>
  );
}

function CheersArt() {
  return (
    <>
      <Backdrop tone="#EFE8DD" />
      <g fill="none" stroke="#B89666" strokeWidth="2.2" strokeLinecap="round">
        <path d="M21 35 V47 M15 48 H27" />
        <path d="M43 35 V47 M37 48 H49" />
      </g>
      <path
        d="M11 20 Q21 16 30 20 Q29 32 21 35 Q13 32 11 20 Z"
        fill="#E8D4AE"
        stroke="#C6A574"
        strokeWidth="2"
      />
      <path
        d="M53 20 Q43 16 34 20 Q35 32 43 35 Q51 32 53 20 Z"
        fill="#EBCFCF"
        stroke="#C99A9A"
        strokeWidth="2"
      />
      <path
        d="M15 23 Q21 21 27 23"
        fill="none"
        stroke="#D2B078"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M37 23 Q43 21 49 23"
        fill="none"
        stroke="#D2A3A3"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g fill="none" stroke="#D2B078" strokeWidth="1.8" strokeLinecap="round">
        <path d="M32 7 V13" />
        <path d="M26 9 L29 14" />
        <path d="M38 9 L35 14" />
      </g>
    </>
  );
}

function CandleArt() {
  return (
    <>
      <Backdrop tone="#F0E8D8" />
      <circle cx="32" cy="20" r="12" fill="#F3E4C2" opacity="0.75" />
      <path d="M32 24 V28" stroke="#8B7A66" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M32 9 C38 16 38 22 32 25 C26 22 26 16 32 9 Z" fill="#CFA25C" />
      <path d="M32 14 C35 18 35 21 32 23 C29 21 29 18 32 14 Z" fill="#F4E4B8" />
      <rect
        x="23"
        y="27"
        width="18"
        height="26"
        rx="5"
        fill="#F6EBD9"
        stroke="#D8C4A9"
        strokeWidth="1.5"
      />
      <path
        d="M26 28 Q26 34 29 34 Q31 34 30 28"
        fill="#F6EBD9"
        stroke="#D8C4A9"
        strokeWidth="1.2"
      />
      <rect x="18" y="51" width="28" height="5" rx="2.5" fill="#B8A88F" />
      <path d="M25 37 H29 M35 42 H39" stroke="#E3D1B8" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

function ScarfArt() {
  return (
    <>
      <Backdrop tone="#F1E4E4" />
      <path d="M36 30 L45 29 L48 49 Q43 52 39 50 Z" fill="#98525E" />
      <g transform="rotate(-6 32 24)">
        <rect x="13" y="18" width="38" height="13" rx="6.5" fill="#A85C68" />
        <g stroke="#F6EDE0" strokeWidth="4" strokeLinecap="round">
          <path d="M23 21 V28" />
          <path d="M32 21 V28" />
          <path d="M41 21 V28" />
        </g>
      </g>
      <path d="M25 29 L38 32 L36 54 Q31 57 26 54 Z" fill="#B96F79" />
      <path
        d="M27 37 L37 39 M27 44 L36 46"
        stroke="#F6EDE0"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g stroke="#D2B078" strokeWidth="1.8" strokeLinecap="round">
        <path d="M28 55 V59" />
        <path d="M31 56 V59" />
        <path d="M34 56 V59" />
      </g>
    </>
  );
}

function CookieArt() {
  return (
    <>
      <Backdrop tone="#EFE7DB" />
      <circle cx="32" cy="33" r="19" fill="#D7B388" stroke="#C39C6E" strokeWidth="2" />
      <circle cx="23" cy="25" r="2.5" fill="#8C6A4F" />
      <circle cx="39" cy="23" r="2.2" fill="#8C6A4F" />
      <circle cx="42" cy="36" r="2.6" fill="#8C6A4F" />
      <circle cx="24" cy="40" r="2.4" fill="#8C6A4F" />
      <circle cx="33" cy="45" r="2" fill="#8C6A4F" />
      <circle cx="30" cy="32" r="1.5" fill="#6F5643" />
      <circle cx="37" cy="32" r="1.5" fill="#6F5643" />
      <path
        d="M29.5 37 Q33 40 36.5 37"
        fill="none"
        stroke="#6F5643"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="26" cy="35" r="1.7" fill="#E7B3A8" opacity="0.7" />
      <circle cx="40" cy="34" r="1.7" fill="#E7B3A8" opacity="0.7" />
    </>
  );
}

function renderArt(id: GroupAvatarId) {
  switch (id) {
    case "tree":
      return <TreeArt />;
    case "santa":
      return <SantaArt />;
    case "snowflake":
      return <SnowflakeArt />;
    case "star":
      return <StarArt />;
    case "reindeer":
      return <ReindeerArt />;
    case "cheers":
      return <CheersArt />;
    case "candle":
      return <CandleArt />;
    case "scarf":
      return <ScarfArt />;
    case "cookie":
      return <CookieArt />;
    case "gift":
    default:
      return <GiftArt />;
  }
}

export function GroupAvatar({ avatar, className, title }: GroupAvatarProps) {
  const id = normalizeGroupAvatar(avatar);
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("h-full w-full", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {renderArt(id)}
    </svg>
  );
}
