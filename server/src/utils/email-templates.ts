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

function renderLogo(logoUrl?: string): string {
  if (!logoUrl) {
    return "";
  }

  return `<td valign="middle" style="padding-right:10px;">
    <img
      src="${escapeHtml(logoUrl)}"
      width="44"
      height="44"
      alt=""
      style="display:block;width:44px;height:44px;border:0;border-radius:12px;outline:none;text-decoration:none;"
    />
  </td>`;
}

function renderBrandedLayout(params: {
  logoUrl?: string;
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
        `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.7;color:${BRAND_COLORS.charcoalSoft};">${escapeHtml(paragraph)}</p>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light only" />
    <meta name="supported-color-schemes" content="light only" />
    <title>${safeHeading}</title>
    <style>
      @media (max-width: 600px) {
        .email-shell {
          padding: 20px 12px !important;
        }
        .email-card-content {
          padding: 28px 22px 26px 22px !important;
        }
        .email-heading {
          font-size: 25px !important;
        }
        .email-button {
          display: block !important;
          padding: 14px 18px !important;
        }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;width:100%;background-color:${BRAND_COLORS.cream};font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND_COLORS.charcoal};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">
      ${safePreheader}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${BRAND_COLORS.cream}" style="background-color:${BRAND_COLORS.cream};">
      <tr>
        <td align="center" class="email-shell" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;">
            <!-- Brand header matching the app navbar -->
            <tr>
              <td align="center" style="padding:0 0 22px 0;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto;">
                  <tr>
                    ${renderLogo(params.logoUrl)}
                    <td valign="middle">
                      <span style="font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:23px;font-weight:700;letter-spacing:-0.02em;color:${BRAND_COLORS.charcoal};">
                        Secret&nbsp;Santa
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main card -->
            <tr>
              <td bgcolor="${BRAND_COLORS.white}" style="background-color:${BRAND_COLORS.white};border:1px solid ${BRAND_COLORS.beigeBorder};border-radius:22px;overflow:hidden;">
                <!-- Wine + forest accent strip -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td width="50%" height="5" bgcolor="${BRAND_COLORS.wine}" style="height:5px;background-color:${BRAND_COLORS.wine};font-size:0;line-height:0;">&nbsp;</td>
                    <td width="50%" height="5" bgcolor="${BRAND_COLORS.forest}" style="height:5px;background-color:${BRAND_COLORS.forest};font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td class="email-card-content" style="padding:38px 38px 34px 38px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
                        <tr>
                          <td bgcolor="${BRAND_COLORS.cream}" style="background-color:${BRAND_COLORS.cream};border:1px solid ${BRAND_COLORS.beige};border-radius:999px;padding:6px 12px;font-size:11px;font-weight:700;letter-spacing:0.09em;line-height:1.3;text-transform:uppercase;color:${BRAND_COLORS.forest};">
                            ${safeEyebrow}
                          </td>
                        </tr>
                      </table>

                      <h1 class="email-heading" style="margin:0 0 18px 0;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:30px;line-height:1.22;font-weight:700;letter-spacing:-0.02em;color:${BRAND_COLORS.charcoal};">
                        ${safeHeading}
                      </h1>
                      ${paragraphsHtml}

                      <!-- Primary CTA -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 24px 0;">
                        <tr>
                          <td align="center" bgcolor="${params.ctaColor}" style="border-radius:12px;background-color:${params.ctaColor};box-shadow:0 6px 16px rgba(37,41,35,0.14);">
                            <a class="email-button" href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;letter-spacing:0.01em;line-height:1.2;color:${BRAND_COLORS.cream};text-decoration:none;border-radius:12px;">
                              ${safeCtaLabel}
                            </a>
                          </td>
                        </tr>
                      </table>

                      <!-- Helpful callout -->
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${BRAND_COLORS.cream}" style="background-color:${BRAND_COLORS.cream};border:1px solid ${BRAND_COLORS.beige};border-left:4px solid ${BRAND_COLORS.forest};border-radius:12px;">
                        <tr>
                          <td style="padding:14px 16px;">
                            <p style="margin:0 0 5px 0;font-size:10px;font-weight:700;letter-spacing:0.12em;line-height:1.4;text-transform:uppercase;color:${BRAND_COLORS.forest};">
                              Good to know
                            </p>
                            <p style="margin:0;font-size:13.5px;line-height:1.6;color:${BRAND_COLORS.charcoal};">
                              ${safeCallout}
                            </p>
                          </td>
                        </tr>
                      </table>

                      <!-- Plain URL fallback -->
                      <p style="margin:22px 0 0 0;padding:18px 0 0 0;border-top:1px solid #EFE7DB;font-size:12px;line-height:1.65;color:${BRAND_COLORS.charcoalFaint};word-break:break-all;">
                        Button not working? Copy and paste this link into your browser:<br />
                        <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="color:${BRAND_COLORS.wine};text-decoration:underline;">${safeCtaUrl}</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="padding:24px 16px 0 16px;">
                <p style="margin:0 0 8px 0;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:15px;line-height:1.4;font-weight:600;color:${BRAND_COLORS.wine};">
                  Make this Christmas a little more magical.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:${BRAND_COLORS.charcoalFaint};">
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
  logoUrl?: string;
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
      logoUrl: params.logoUrl,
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
  logoUrl?: string;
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
      logoUrl: params.logoUrl,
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
  logoUrl?: string;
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
      logoUrl: params.logoUrl,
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
