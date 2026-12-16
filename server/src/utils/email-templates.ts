export interface BrandedEmailContent {
  subject: string;
  text: string;
  html: string;
}

const BRAND_COLORS = {
  wine: "#922F3E",
  wineDark: "#7A2634",
  forest: "#315C49",
  cream: "#F6F2EA",
  beige: "#E7D8C6",
  beigeBorder: "#D8C4A9",
  charcoal: "#252923",
  charcoalSoft: "#565B52",
  charcoalFaint: "#8B9085",
  white: "#FFFFFF",
} as const;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBrandedLayout(params: {
  preheader: string;
  eyebrow: string;
  heading: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  ctaColor: string;
  calloutText: string;
  footerNote: string;
}): string {
  const safePreheader = escapeHtml(params.preheader);
  const safeEyebrow = escapeHtml(params.eyebrow);
  const safeHeading = escapeHtml(params.heading);
  const safeCtaLabel = escapeHtml(params.ctaLabel);
  const safeCtaUrl = escapeHtml(params.ctaUrl);
  const safeCallout = escapeHtml(params.calloutText);
  const safeFooter = escapeHtml(params.footerNote);

  const paragraphsHtml = params.bodyParagraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:${BRAND_COLORS.charcoalSoft};">${escapeHtml(paragraph)}</p>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeHeading}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${BRAND_COLORS.cream};font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:${BRAND_COLORS.charcoal};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${safePreheader}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${BRAND_COLORS.cream};padding:36px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;">
            <!-- Header Logo matching Secret Santa navbar -->
            <tr>
              <td align="center" style="padding:0 0 24px 0;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td valign="middle" style="padding-right:10px;">
                      <div style="width:40px;height:40px;line-height:40px;text-align:center;border-radius:12px;background-color:${BRAND_COLORS.wine};color:${BRAND_COLORS.cream};font-size:20px;box-shadow:0 2px 10px rgba(37,41,35,0.12);">
                        &#127873;
                      </div>
                    </td>
                    <td valign="middle">
                      <span style="font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:${BRAND_COLORS.charcoal};">
                        Secret&nbsp;Santa
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Card -->
            <tr>
              <td style="background-color:${BRAND_COLORS.white};border:1px solid ${BRAND_COLORS.beigeBorder};border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(37,41,35,0.08);">
                <!-- Festive top accent strip -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td width="50%" style="height:5px;background-color:${BRAND_COLORS.wine};font-size:0;line-height:0;">&nbsp;</td>
                    <td width="50%" style="height:5px;background-color:${BRAND_COLORS.forest};font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:36px 32px 32px 32px;">
                  <tr>
                    <td>
                      <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${BRAND_COLORS.forest};">
                        ${safeEyebrow}
                      </p>
                      <h1 style="margin:0 0 18px 0;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:700;color:${BRAND_COLORS.charcoal};">
                        ${safeHeading}
                      </h1>
                      ${paragraphsHtml}

                      <!-- Primary CTA Button -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 24px 0;">
                        <tr>
                          <td align="center" style="border-radius:12px;background-color:${params.ctaColor};">
                            <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:600;color:${BRAND_COLORS.cream};text-decoration:none;border-radius:12px;">
                              ${safeCtaLabel}
                            </a>
                          </td>
                        </tr>
                      </table>

                      <!-- Warm Cream/Beige Callout Box -->
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${BRAND_COLORS.cream};border-left:4px solid ${BRAND_COLORS.forest};border-radius:10px;">
                        <tr>
                          <td style="padding:14px 16px;font-size:13px;line-height:1.55;color:${BRAND_COLORS.charcoal};">
                            ${safeCallout}
                          </td>
                        </tr>
                      </table>

                      <!-- Fallback plain URL -->
                      <p style="margin:22px 0 0 0;font-size:12px;line-height:1.6;color:${BRAND_COLORS.charcoalFaint};word-break:break-all;">
                        Button being shy? Copy and paste this link into your browser:<br />
                        <a href="${safeCtaUrl}" style="color:${BRAND_COLORS.wine};text-decoration:underline;">${safeCtaUrl}</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="padding:22px 16px 0 16px;">
                <p style="margin:0 0 6px 0;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:13px;color:${BRAND_COLORS.wine};font-weight:600;">
                  Make this Christmas a little more magical.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:${BRAND_COLORS.charcoalFaint};">
                  ${safeFooter}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildVerificationEmail(params: {
  firstName: string;
  verificationUrl: string;
  expiresInHours: number;
}): BrandedEmailContent {
  return {
    subject: "Your sleigh ticket is here — verify your Secret Santa email",
    text: [
      `Hey ${params.firstName}!`,
      "",
      "Santa's elves just finished wrapping up your Secret Santa account.",
      "Confirm your email address using the link below so you can join gift exchanges, drop wishlist hints, and keep the surprises rolling:",
      "",
      params.verificationUrl,
      "",
      `Heads up: this festive link stays magical for ${params.expiresInHours} hours.`,
      "Didn't sign up for Secret Santa? No coal from us — you can safely ignore this email.",
      "",
      "— The Secret Santa Workshop",
    ].join("\n"),
    html: renderBrandedLayout({
      preheader: "Confirm your email to unlock Secret Santa gift exchanges and festive surprises.",
      eyebrow: "Nice List Confirmation",
      heading: `You're almost in, ${params.firstName}!`,
      bodyParagraphs: [
        "Santa's elves just finished wrapping up your Secret Santa account — and it's looking pretty festive.",
        "Tap the button below to verify your email address so you can join gift exchanges, share your wishlist clues, and chat anonymously with your match (no peeking, no spoilers!).",
      ],
      ctaLabel: "Unwrap & Verify Email",
      ctaUrl: params.verificationUrl,
      ctaColor: BRAND_COLORS.wine,
      calloutText: `This verification link stays active for ${params.expiresInHours} hours before turning back into a pumpkin.`,
      footerNote:
        "Didn't create a Secret Santa account? No coal from us — you can safely ignore this email.",
    }),
  };
}

export function buildPasswordResetEmail(params: {
  firstName: string;
  resetUrl: string;
  expiresInMinutes: number;
}): BrandedEmailContent {
  return {
    subject: "Password buried in wrapping paper? Let's reset it",
    text: [
      `Hey ${params.firstName}!`,
      "",
      "Happens to the best elves — looks like your Secret Santa password got lost under some wrapping paper.",
      "Use the link below to pick a fresh password and jump right back into your gift exchanges:",
      "",
      params.resetUrl,
      "",
      `For your sleigh's safety, this link expires in ${params.expiresInMinutes} minutes and will sign out any older sessions.`,
      "Didn't ask for a password reset? Ignore this email — your gifts and secrets are still safe.",
      "",
      "— The Secret Santa Workshop",
    ].join("\n"),
    html: renderBrandedLayout({
      preheader: "Pick a fresh password and jump right back into your Secret Santa exchanges.",
      eyebrow: "Workshop Security Check",
      heading: `Happens to the best elves, ${params.firstName}!`,
      bodyParagraphs: [
        "Looks like your password got buried somewhere under the wrapping paper and ribbon.",
        "Click the button below to choose a strong new password and get right back to planning your holiday surprises.",
      ],
      ctaLabel: "Pick a Fresh Password",
      ctaUrl: params.resetUrl,
      ctaColor: BRAND_COLORS.forest,
      calloutText: `This reset link expires in ${params.expiresInMinutes} minutes. Once updated, any older logged-in sessions will automatically be signed out for safety.`,
      footerNote:
        "Didn't request a password reset? You can safely ignore this email — your account and gift picks remain untouched.",
    }),
  };
}

export function buildNotificationEmail(params: {
  title: string;
  message: string;
  actionUrl: string;
}): BrandedEmailContent {
  return {
    subject: params.title,
    text: [
      params.title,
      "",
      params.message,
      "",
      `Open Secret Santa: ${params.actionUrl}`,
      "",
      "— The Secret Santa Workshop",
    ].join("\n"),
    html: renderBrandedLayout({
      preheader: params.message,
      eyebrow: "Secret Santa Update",
      heading: params.title,
      bodyParagraphs: [params.message],
      ctaLabel: "Open Secret Santa",
      ctaUrl: params.actionUrl,
      ctaColor: BRAND_COLORS.wine,
      calloutText:
        "Log in to your Secret Santa account to view group details, messages, or next steps.",
      footerNote:
        "You are receiving this email because you participate in a Secret Santa gift exchange.",
    }),
  };
}
