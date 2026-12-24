import {
  MessageCircleHeart,
  UsersRound,
  Shuffle,
  Heart,
  CreditCard,
  Gift,
  Lock,
  type LucideIcon,
} from "lucide-react";

export interface FeatureItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const FEATURES: FeatureItem[] = [
  {
    icon: UsersRound,
    title: "Easy Group Management",
    description:
      "Create a group in seconds, invite participants by link or email, and keep everyone in one cozy place.",
  },
  {
    icon: Shuffle,
    title: "Smart Secret Santa Matching",
    description:
      "Our matcher shuffles everyone fairly, avoids self-draws, and respects exclusions you set.",
  },
  {
    icon: MessageCircleHeart,
    title: "Anonymous Messaging",
    description:
      "Ask your recipient about their wishes without ever revealing your identity.",
  },
  {
    icon: Heart,
    title: "Gift Preferences",
    description:
      "Participants share wishlists, sizes, and interests so every gift lands just right.",
  },
  {
    icon: Lock,
    title: "Secure Assignments",
    description:
      "Assignments are sealed until the reveal — no spoilers, no accidental leaks.",
  },
  {
    icon: CreditCard,
    title: "Simple Account Setup",
    description:
      "A one-time 30 ETB Telebirr registration fee keeps accounts authentic — creating and joining groups is completely free.",
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    icon: Gift,
    step: "01",
    title: "Create a Group",
    description:
      "Set up your gift exchange in under a minute. Name it, set a budget, invite your people.",
  },
  {
    icon: Shuffle,
    step: "02",
    title: "Draw Names",
    description:
      "Everyone gets a secret recipient. Assignments are sealed and can't be snooped.",
  },
  {
    icon: Heart,
    step: "03",
    title: "Share the Joy",
    description:
      "Discover gift preferences, chat anonymously, and exchange presents on the big day.",
  },
];

export const FAQ_ITEMS = [
  {
    question: "How does Secret Santa work?",
    answer:
      "Create a group, invite participants, and set a budget. When everyone has joined, the app secretly assigns each person a recipient to give a gift to. Nobody knows who has them — until the exchange!",
  },
  {
    question: "Can I create multiple groups?",
    answer:
      "Absolutely. You can run separate exchanges for family, friends, and coworkers, each with its own participants, budget, and rules.",
  },
  {
    question: "Can participants communicate anonymously?",
    answer:
      "Yes. Every participant can message their secret recipient anonymously to ask about wishes, sizes, or preferences — the identity of the giver is never revealed.",
  },
  {
    question: "Can I prevent someone from getting themselves?",
    answer:
      "The matcher guarantees nobody draws their own name. You can also add exclusions to keep certain pairings apart, like couples or siblings.",
  },
  {
    question: "Is creating or joining a group free?",
    answer:
      "Yes — creating groups, inviting friends, and running draws is completely free. New accounts only pay a one-time 30 ETB registration fee via Telebirr during signup.",
  },
  {
    question: "Can I use the application on my phone?",
    answer:
      "Yes — the experience is designed mobile-first, and it can be installed to your home screen as an app for quick access all season long.",
  },
];
