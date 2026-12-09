import { motion } from "motion/react";
import { Ghost, MessageCircleHeart, Send, ShieldCheck } from "lucide-react";

const conversation = [
  {
    from: "giver" as const,
    text: "What's something you've always wanted?",
    time: "7:42 PM",
  },
  {
    from: "recipient" as const,
    text: "Honestly? A really good pair of wool socks. And a cookbook.",
    time: "7:51 PM",
  },
  {
    from: "giver" as const,
    text: "Noted. Your Secret Santa has excellent taste in people.",
    time: "7:53 PM",
  },
];

export function AnonymousMessaging() {
  return (
    <section
      className="border-y border-beige-dark/50 bg-charcoal py-20 text-cream sm:py-24"
      aria-labelledby="messaging-heading"
    >
      <div className="section-container grid items-center gap-14 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-beige">
            Anonymous messaging
          </p>
          <h2
            id="messaging-heading"
            className="text-balance mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Ask the questions that make gifts personal — without giving yourself away
          </h2>
          <p className="mt-4 text-base leading-relaxed text-cream/75">
            Your Secret Santa can message you directly, but their identity stays
            sealed until the reveal. Givers get better gift ideas; recipients
            get gifts they actually want.
          </p>
          <ul className="mt-8 space-y-4">
            {[
              {
                icon: ShieldCheck,
                text: "Identities are protected — messages never reveal the giver",
              },
              {
                icon: Ghost,
                text: "Chat as “Your Secret Santa”, reply as yourself",
              },
              {
                icon: MessageCircleHeart,
                text: "Perfect for nudging wishlists, sizes, and allergies",
              },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream/10 text-beige">
                  <Icon size={16} aria-hidden="true" />
                </span>
                <p className="text-sm leading-relaxed text-cream/80">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Chat mock */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55 }}
          className="mx-auto w-full max-w-md"
          aria-label="Example of an anonymous conversation"
        >
          <div className="rounded-3xl border border-cream/15 bg-cream/[0.06] p-5 shadow-card sm:p-6">
            <header className="flex items-center gap-3 border-b border-cream/10 pb-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-wine text-cream">
                <Ghost size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-cream">Your Secret Santa</p>
                <p className="text-xs text-cream/50">Identity hidden until the reveal</p>
              </div>
            </header>

            <div className="space-y-3 py-5">
              {conversation.map((message, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.2 + i * 0.35 }}
                  className={message.from === "giver" ? "flex justify-start" : "flex justify-end"}
                >
                  <div
                    className={
                      message.from === "giver"
                        ? "max-w-[80%] rounded-2xl rounded-tl-md bg-wine/90 px-4 py-2.5"
                        : "max-w-[80%] rounded-2xl rounded-tr-md bg-forest/90 px-4 py-2.5"
                    }
                  >
                    <p className="text-sm leading-relaxed text-cream">{message.text}</p>
                    <p className="mt-1 text-right text-[10px] text-cream/60">{message.time}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <footer className="flex items-center gap-3 rounded-xl border border-cream/15 bg-cream/[0.06] px-4 py-2.5">
              <p className="flex-1 text-sm text-cream/40">Reply to your Secret Santa…</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-wine/80 text-cream">
                <Send size={14} aria-hidden="true" />
              </span>
            </footer>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
