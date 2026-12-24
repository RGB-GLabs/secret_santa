import { ShieldCheck } from "lucide-react";
import {
  LEGAL_CONTACT_URL,
  LegalCallout,
  LegalLink,
  LegalList,
  LegalPage,
  LegalP,
  type LegalSection,
} from "./Legal";

const LAST_UPDATED = "December 24, 2026";

const sections: LegalSection[] = [
  {
    id: "overview",
    title: "Overview",
    content: (
      <>
        <LegalP>
          This Privacy Policy explains how Secret Santa (“Secret Santa,” “we,” “us,” or “our”)
          collects, uses, shares, and protects personal information when you use our website,
          progressive web app, and related services (the “Service”).
        </LegalP>
        <LegalP>
          This policy applies to information we process when you create an account, join or
          manage a gift exchange group, set gift preferences, send messages, receive
          notifications, or submit payment information for verification. It does not apply to
          third-party services that have their own privacy policies.
        </LegalP>
        <LegalP>
          By using the Service, you acknowledge that your information will be handled as
          described in this Privacy Policy. If you do not agree, please do not use the Service.
        </LegalP>
      </>
    ),
  },
  {
    id: "information-we-collect",
    title: "Information We Collect",
    content: (
      <>
        <LegalP>We collect information in the following categories:</LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Account and profile information.</strong>{" "}
          When you register, we collect your name, email address, and password. Passwords are
          stored in hashed form, not as plain text. We also store account status information
          such as whether your email is verified, your role, and your registration payment
          status. If you choose to add a profile picture or other optional profile details, we
          store those as well.
        </LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Group and participant information.</strong>{" "}
          We collect the groups you create or join, group names and descriptions, budgets,
          important dates, invitation details, membership roles, and registration or payment
          statuses. Group organizers may add or import participant details such as names, email
          addresses, optional phone numbers, and optional gender information. If you are added
          to a group by an organizer, we receive that information from the organizer.
        </LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Gift preferences and wishlist details.</strong>{" "}
          You may provide information such as favorite colors, hobbies, gift categories, gift
          ideas, items you would prefer not to receive, dietary or allergy notes, sizes, and
          delivery hints. This information is intended to be shared with your assigned Secret
          Santa (and may be accessible to group organizers or administrators where needed to
          operate the group).
        </LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Messages, assignments, and notifications.</strong>{" "}
          We store assignments and reveals associated with your groups, messages sent through
          anonymous chat, message timestamps and read status, and notifications created for you,
          including whether a notification email was sent. The chat interface masks a giver’s
          identity from their recipient, but the Service stores the underlying account and
          assignment relationship as described below.
        </LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Payment information.</strong> If you
          submit a registration or group participation payment, we may collect the payment
          method (such as Telebirr or CBE), payment amount and currency, transaction reference,
          optional receipt image or file, verification status, rejection reason, verification
          notes, and related timestamps. We do not collect or store full bank account
          credentials or mobile-money PINs. Payment and verification providers may process
          information needed to confirm a payment.
        </LegalP>
        <LegalP>
          <strong className="font-semibold text-charcoal">Technical and usage information.</strong>{" "}
          Our servers and hosting providers may automatically log technical information such as
          IP address, browser and device type, request times, pages or endpoints accessed,
          error and security logs, and general usage information needed to operate and protect
          the Service.
        </LegalP>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How We Use Information",
    content: (
      <>
        <LegalP>We use personal information to:</LegalP>
        <LegalList
          items={[
            "Create, verify, and manage your account and sign-in sessions.",
            "Operate groups, invitations, participant lists, Gift Preferences, draws, assignments, and reveal timing.",
            "Enable anonymous messaging between a giver and recipient and deliver notifications about groups, draws, messages, and payments.",
            "Submit payment references or receipts for verification, display verification outcomes, and help prevent fraud or duplicate payments.",
            "Send transactional emails such as email verification, password reset, invitation, draw, payment, and chat notification emails.",
            "Maintain security, investigate abuse or misconduct, enforce our Terms, and comply with legal obligations.",
            "Provide support, diagnose bugs, and improve the reliability and usability of the Service.",
          ]}
        />
        <LegalP>
          We do not use your personal information for third-party behavioral advertising, and
          we do not sell your personal information.
        </LegalP>
      </>
    ),
  },
  {
    id: "legal-bases",
    title: "Legal Bases for Processing",
    content: (
      <>
        <LegalP>
          Depending on where you live and how you use the Service, we process personal
          information on one or more of the following bases:
        </LegalP>
        <LegalList
          items={[
            "Performance of a contract — processing needed to provide the Service and operate your account.",
            "Consent — where you choose to provide optional information, receive certain communications, or where consent is required by law.",
            "Legitimate interests — protecting the Service, preventing fraud and abuse, improving features, and communicating about your account, provided those interests are not overridden by your rights.",
            "Legal obligations — retaining or disclosing information when required by law or valid legal process.",
          ]}
        />
      </>
    ),
  },
  {
    id: "sharing",
    title: "How We Share Information",
    content: (
      <>
        <LegalP>
          We share information only for the purposes described in this policy and with the
          following categories of recipients:
        </LegalP>
        <LegalList
          items={[
            "Within your group: group organizers and administrators can see group settings and participant information needed to manage the exchange, such as names, contact details, registration or payment status, and group membership. Other participants may see information needed to take part in the exchange.",
            "Your assigned Secret Santa: gift preferences and wishlist details you provide are intended to be shown to the person assigned to give you a gift, and to group administrators where needed to operate the Service.",
            "Messaging recipients: the content of a chat message is visible to the participant or participants in that conversation, while the underlying account relationship remains stored in our systems.",
            "Service providers: we use trusted third parties for database hosting and storage (such as Supabase), backend hosting (such as Render), email delivery (such as Brevo), frontend hosting, and payment verification (such as Verify.ET). These providers process information on our behalf or to provide their services.",
            "Legal and safety reasons: we may disclose information if we believe it is necessary to comply with law, respond to lawful requests, prevent fraud or abuse, protect the safety of users or the public, or enforce our Terms.",
            "Business changes: if the Service is involved in a merger, acquisition, reorganization, or sale of assets, information may be transferred as part of that transaction, subject to appropriate safeguards.",
          ]}
        />
        <LegalP>
          We do not sell personal information. Payment services such as Telebirr, CBE, and
          Verify.ET process payment data under their own terms and privacy practices.
        </LegalP>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies, Local Storage, and Offline Caching",
    content: (
      <>
        <LegalP>
          We use limited browser storage to keep you signed in and make the Service work
          reliably:
        </LegalP>
        <LegalList
          items={[
            "Authentication cookies, including an HTTP-only refresh-token cookie and a CSRF-protection cookie, used to keep your session secure and let you refresh or sign out.",
            "Browser local storage or similar storage used for interface preferences, mock/demo data where enabled, and temporary app state.",
            "Service-worker and browser caches used by the installable progressive web app to support faster loading and offline behavior.",
          ]}
        />
        <LegalP>
          We do not use third-party advertising cookies or cross-site behavioral tracking on the
          Service. If you block or clear cookies or browser storage, parts of the Service such as
          sign-in or offline features may not work correctly.
        </LegalP>
      </>
    ),
  },
  {
    id: "retention",
    title: "How Long We Keep Information",
    content: (
      <>
        <LegalP>
          We keep personal information for as long as your account is active or as needed to
          provide the Service. Retention periods vary based on the type of information and the
          reason it was collected:
        </LegalP>
        <LegalList
          items={[
            "Account and group information is generally retained while your account remains active and as needed for group operation.",
            "Messages, notifications, and gift preferences are retained until deleted or no longer needed, subject to group and account cleanup.",
            "Verification, payment, and transaction records may be retained longer where needed for accounting, fraud prevention, dispute resolution, or legal compliance.",
            "Expired or used security tokens are retained only as needed for security and audit purposes.",
            "Server logs, backups, and security records are retained for a limited period and may persist until overwritten or deleted through routine backup rotation.",
          ]}
        />
        <LegalP>
          When you request deletion of your account, we will delete or anonymize personal
          information that we are not required or permitted to keep. Some information may remain
          in backups for a period or in records needed for legal, fraud-prevention, or
          accounting reasons, and group records may be retained or reassigned where needed to
          keep a group functioning.
        </LegalP>
      </>
    ),
  },
  {
    id: "security",
    title: "How We Protect Information",
    content: (
      <>
        <LegalP>
          We use reasonable administrative, technical, and organizational safeguards designed to
          protect personal information. These include hashing passwords, storing authentication
          tokens in hashed form, using encrypted HTTPS connections, limiting administrative
          access, and relying on established hosting and infrastructure providers.
        </LegalP>
        <LegalP>
          No method of transmission or storage is completely secure, and we cannot guarantee
          that unauthorized access, loss, or misuse will never occur. If you believe your
          account or information has been compromised, contact us immediately and change your
          password if you can still sign in.
        </LegalP>
      </>
    ),
  },
  {
    id: "international-transfers",
    title: "International Data Transfers",
    content: (
      <LegalP>
        We and our service providers may process and store information in countries other than
        the country where you live, including where our database, hosting, email, or payment
        verification providers operate. Where required by law, we use appropriate safeguards
        for these transfers. By using the Service, you understand that your information may be
        processed in locations where data-protection laws may differ from those in your
        jurisdiction.
      </LegalP>
    ),
  },
  {
    id: "your-rights",
    title: "Your Privacy Rights",
    content: (
      <>
        <LegalP>
          Depending on applicable law, you may have the right to request access to your personal
          information, correct inaccurate information, request deletion, restrict or object to
          certain processing, receive a portable copy of information you provided, or withdraw
          consent where processing is based on consent.
        </LegalP>
        <LegalP>
          You can update much of your profile information directly in the app. To make another
          privacy request, please reach out through the{" "}
          <LegalLink href={LEGAL_CONTACT_URL}>project support channel</LegalLink>. We may need to
          verify your identity before acting on a request. We will respond within a reasonable
          period and as required by applicable law.
        </LegalP>
        <LegalCallout>
          Deleting your account may not automatically delete group content created by an
          organizer or information retained for legal, security, or payment-record reasons. You
          may also have the right to lodge a complaint with your local data-protection authority.
        </LegalCallout>
      </>
    ),
  },
  {
    id: "children",
    title: "Children’s Privacy",
    content: (
      <LegalP>
        The Service is not directed to children under 18, and we do not knowingly collect
        personal information from children under 18. If you believe a child has provided us
        with personal information, please contact us and we will take appropriate steps to
        delete it.
      </LegalP>
    ),
  },
  {
    id: "third-parties",
    title: "Third-Party Services",
    content: (
      <>
        <LegalP>
          The Service relies on third-party providers and may link to or integrate with
          third-party services such as payment methods, Verify.ET, email providers, and hosting
          platforms. Those services are operated by third parties and have their own privacy
          policies and terms. We are not responsible for their privacy practices, and we
          encourage you to review their policies before providing information to them.
        </LegalP>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to This Privacy Policy",
    content: (
      <LegalP>
        We may update this Privacy Policy from time to time to reflect changes to the Service,
        legal requirements, or our practices. When we make changes, we will update the “Last
        updated” date at the top of this page. If changes are material, we may provide
        additional notice in the app or by email where appropriate. Please review this page
        periodically.
      </LegalP>
    ),
  },
  {
    id: "contact",
    title: "Contact Us",
    content: (
      <>
        <LegalP>
          If you have questions about this Privacy Policy, want to exercise your privacy
          rights, or have a security or privacy concern, please reach out through the{" "}
          <LegalLink href={LEGAL_CONTACT_URL}>project support channel</LegalLink>.
        </LegalP>
      </>
    ),
  },
];

export default function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy Policy"
      eyebrow="Privacy & Data"
      intro="How Secret Santa collects, uses, shares, and protects your information when you organize gift exchanges, chat with your match, and verify payments."
      lastUpdated={LAST_UPDATED}
      icon={ShieldCheck}
      sections={sections}
    />
  );
}
