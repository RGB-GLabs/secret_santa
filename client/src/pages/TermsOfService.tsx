import { Scale } from "lucide-react";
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
    id: "acceptance",
    title: "Acceptance of These Terms",
    content: (
      <>
        <LegalP>
          These Terms and Conditions (also referred to as these “Terms”) govern your access to
          and use of the Secret Santa website, progressive web app, and related services
          (collectively, the “Service”).
        </LegalP>
        <LegalP>
          By creating an account, accepting the terms at registration, or otherwise using the
          Service, you agree to be bound by these Terms and our{" "}
          <LegalLink href="/privacy-policy">Privacy Policy</LegalLink>. If you do not agree,
          please do not use the Service.
        </LegalP>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Eligibility and Account Registration",
    content: (
      <>
        <LegalP>
          You must be at least 18 years old, or the age of majority in your jurisdiction, to
          create an account or use the Service. By using the Service, you represent that you
          meet this requirement.
        </LegalP>
        <LegalList
          items={[
            "You must provide accurate, current, and complete information when registering and keep it up to date.",
            "You are responsible for maintaining the confidentiality of your password and for all activity that occurs under your account.",
            "You must verify your email address where required and complete any payment verification steps shown in the app.",
            "You must notify us promptly if you believe your account has been accessed without your authorization.",
          ]}
        />
        <LegalP>
          We may refuse registration, suspend an account, or remove content if information
          provided is inaccurate, misleading, or violates these Terms.
        </LegalP>
      </>
    ),
  },
  {
    id: "service",
    title: "The Secret Santa Service",
    content: (
      <>
        <LegalP>
          Secret Santa helps groups organize gift exchanges. Depending on the features available
          to you, the Service may let you create and manage groups, invite participants, collect
          gift preferences, run a Secret Santa draw, view assignments, send anonymous messages,
          receive notifications, and submit optional registration or participation payments.
        </LegalP>
        <LegalList
          items={[
            "Group creators and administrators are responsible for the groups they create, the settings they choose, and the participants they invite or add.",
            "If you add or import information about other people, you confirm that you are authorized to share that information with the Service and with the relevant group.",
            "We are a technology platform for coordinating gift exchanges. We are not a party to any gift exchange, purchase, gift, or separate arrangement between participants.",
          ]}
        />
      </>
    ),
  },
  {
    id: "payments",
    title: "Payments and Verification",
    content: (
      <>
        <LegalP>
          Some features may require payment, as shown in the app. For example, registration may
          require a fee where enabled, and group organizers may choose to set an optional
          participation fee. Payments may be made using supported methods such as Telebirr or
          CBE and may be submitted for verification through Verify.ET or a related payment
          verification service.
        </LegalP>
        <LegalList
          items={[
            "You must submit only accurate, genuine payment references and receipts that belong to you and correspond to the required payment.",
            "Payments may remain pending until verification is completed. Verification results are determined by the applicable verification service and may take time or be rejected if details do not match.",
            "You are responsible for any fees, charges, exchange-rate differences, or delays charged by your bank, mobile wallet, payment provider, or verification provider.",
            "Except where required by applicable law or stated otherwise in the app, amounts paid are non-refundable. If you believe you were charged in error, contact us promptly.",
          ]}
        />
        <LegalCallout>
          The Service does not store your full bank or mobile-money credentials, and we do not
          control the availability, accuracy, or decisions of Telebirr, CBE, Verify.ET, or other
          third-party payment services.
        </LegalCallout>
      </>
    ),
  },
  {
    id: "draws",
    title: "Draws, Assignments, and Gift Exchanges",
    content: (
      <>
        <LegalP>
          When a group administrator runs a draw, the Service assigns each eligible participant
          a recipient according to the group’s settings and the matching rules available in the
          app. The matcher is designed to avoid self-draws and may consider options such as
          gender balance and fallback rules chosen by the organizer.
        </LegalP>
        <LegalList
          items={[
            "Draw results are final once completed, subject to any administrative correction needed to fix a technical error.",
            "Assignments may remain hidden until the reveal time or until the conditions configured by the group are met.",
            "We do not guarantee that any participant will be satisfied with a match, that a gift will be purchased or delivered, or that participants will follow group budgets and dates.",
          ]}
        />
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    content: (
      <>
        <LegalP>You agree to use the Service lawfully and respectfully. You must not:</LegalP>
        <LegalList
          items={[
            "Post, send, or share content that is unlawful, fraudulent, abusive, harassing, hateful, sexually exploitative, or harmful to others.",
            "Impersonate another person, misrepresent your identity, or misuse another participant’s information.",
            "Submit fake, duplicated, or manipulated payment references or receipts, or attempt to bypass payment verification or other security controls.",
            "Use the Service to send spam, solicitations, malware, or unauthorized advertising.",
            "Scrape, crawl, reverse-engineer, overload, or interfere with the Service or its infrastructure, except to the extent permitted by applicable law.",
            "Use automated tools to create accounts, send messages, or access data without our written permission.",
            "Attempt to access another user’s account, group, private preferences, messages, or payment information without authorization.",
          ]}
        />
      </>
    ),
  },
  {
    id: "content",
    title: "User Content and Gift Preferences",
    content: (
      <>
        <LegalP>
          You and other users may provide content such as group details, participant
          information, gift preferences, wishlists, dietary notes, messages, and payment
          references (“User Content”). You retain ownership of your User Content.
        </LegalP>
        <LegalP>
          To operate the Service, you grant us a non-exclusive, worldwide, royalty-free license
          to host, store, reproduce, display, transmit, and process your User Content solely as
          needed to provide and secure the Service, including sharing it with the relevant
          group members, organizers, assigned Secret Santa, or verification providers.
        </LegalP>
        <LegalList
          items={[
            "You are responsible for the accuracy and legality of the User Content you provide.",
            "Gift preferences are intended to be visible to your assigned Secret Santa (and may be visible to the group organizer or administrators where needed to operate the group).",
            "Do not include highly sensitive information in free-text fields. Any information you choose to share in a wishlist, chat, or group field may be seen by other people in that group.",
            "We may remove or restrict access to User Content that violates these Terms, the law, or the rights of others.",
          ]}
        />
      </>
    ),
  },
  {
    id: "anonymous-messaging",
    title: "Anonymous Messaging",
    content: (
      <>
        <LegalP>
          The app is designed to hide a giver’s identity from their recipient in the chat
          interface. However, “anonymous” refers to what other participants see in the app. The
          Service stores the accounts and assignment relationships associated with a
          conversation, and messages may be accessed by authorized administrators or service
          providers for safety, abuse prevention, maintenance, or legal compliance.
        </LegalP>
        <LegalP>
          You should not assume that messages are confidential from the Service, and you should
          not use chat to share information you do not want stored or reviewed. You are
          responsible for what you send and for how you treat others in conversations.
        </LegalP>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    content: (
      <>
        <LegalP>
          The Service, including its software, design, text, graphics, logos, and branding
          (including the Secret Santa name and gift logo), is owned by us or our licensors and is
          protected by applicable intellectual-property laws.
        </LegalP>
        <LegalP>
          We grant you a limited, personal, non-transferable, revocable license to use the
          Service for its intended purpose in accordance with these Terms. You may not copy,
          modify, distribute, sell, sublicense, or create derivative works from the Service or
          its branding without our prior written permission, except as allowed by law.
        </LegalP>
      </>
    ),
  },
  {
    id: "third-party-services",
    title: "Third-Party Services",
    content: (
      <>
        <LegalP>
          The Service relies on third-party providers to operate, including database and
          hosting providers, email delivery providers, payment services, and payment
          verification services such as Verify.ET. Your use of those services may also be
          subject to their own terms and privacy policies.
        </LegalP>
        <LegalP>
          We are not responsible for third-party services, content, availability, decisions, or
          security practices. We do not control payment networks, mobile-money providers, or
          verification outcomes.
        </LegalP>
      </>
    ),
  },
  {
    id: "availability",
    title: "Service Availability and Changes",
    content: (
      <>
        <LegalP>
          We work to keep Secret Santa available and useful, but the Service is provided on an
          “as available” basis. We may change, suspend, limit, or discontinue all or part of the
          Service, including features, group limits, or payment options, at any time.
        </LegalP>
        <LegalP>
          We do not guarantee that the Service will be uninterrupted, error-free, or free of
          harmful components, or that group content or messages will always be preserved.
          Please keep your own copies of information that is important to you.
        </LegalP>
      </>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers and Limitation of Liability",
    content: (
      <>
        <LegalP>
          To the fullest extent permitted by applicable law, the Service is provided “as is” and
          “as available” without warranties of any kind, whether express, implied, or statutory,
          including warranties of merchantability, fitness for a particular purpose, title, and
          non-infringement.
        </LegalP>
        <LegalP>
          We are not responsible for the conduct of group organizers or participants, the
          quality or delivery of gifts, the accuracy of gift preferences, or disputes between
          participants. To the fullest extent permitted by law, we will not be liable for any
          indirect, incidental, special, consequential, punitive, or exemplary damages, or for
          loss of data, profits, goodwill, or opportunities, arising out of or relating to your
          use of the Service.
        </LegalP>
        <LegalP>
          To the fullest extent permitted by law, our total aggregate liability for all claims
          arising out of or relating to the Service will not exceed the greater of (a) the total
          amount you paid to us for the Service during the twelve months before the event giving
          rise to the claim, or (b) ETB 500. Some jurisdictions do not allow certain limitations,
          so some of these limitations may not apply to you.
        </LegalP>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    content: (
      <LegalP>
        You agree to indemnify and hold harmless Secret Santa and its operators, service
        providers, and affiliates from claims, liabilities, damages, losses, and expenses
        (including reasonable legal fees) arising from your use of the Service, your User
        Content, your breach of these Terms, your violation of law or third-party rights, or
        information you upload about other participants without authorization.
      </LegalP>
    ),
  },
  {
    id: "termination",
    title: "Suspension and Termination",
    content: (
      <>
        <LegalP>
          You may stop using the Service at any time. To request deletion of your account,
          submit a request through the{" "}
          <LegalLink href={LEGAL_CONTACT_URL}>project support channel</LegalLink>.
        </LegalP>
        <LegalP>
          We may suspend, restrict, or terminate your access if we reasonably believe you have
          violated these Terms, engaged in fraud or abuse, created risk for other users or the
          Service, or where required by law. Where appropriate, we may remove content associated
          with an account. Provisions that by their nature should survive termination,
          including payment obligations, disclaimers, liability limits, and indemnity, will
          continue to apply.
        </LegalP>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to These Terms",
    content: (
      <LegalP>
        We may update these Terms from time to time. When we do, we will update the “Last
        updated” date on this page. If a change is material, we may provide additional notice
        in the app or by email where appropriate. Continued use of the Service after updated
        Terms take effect means you accept the updated Terms.
      </LegalP>
    ),
  },
  {
    id: "governing-law",
    title: "Governing Law and Disputes",
    content: (
      <>
        <LegalP>
          These Terms are governed by the laws of the Federal Democratic Republic of Ethiopia,
          without regard to conflict-of-law principles.
        </LegalP>
        <LegalP>
          If you have a concern or dispute with us, please contact us first so we can try to
          resolve it informally. If a dispute cannot be resolved informally, it will be subject
          to the jurisdiction of the courts located in Addis Ababa, Ethiopia, unless applicable
          law requires otherwise.
        </LegalP>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact Us",
    content: (
      <>
        <LegalP>
          If you have questions about these Terms or need to notify us about a legal or safety
          issue, please reach out through the{" "}
          <LegalLink href={LEGAL_CONTACT_URL}>project support channel</LegalLink>.
        </LegalP>
      </>
    ),
  },
];

export default function TermsOfService() {
  return (
    <LegalPage
      title="Terms of Service"
      eyebrow="Terms & Conditions"
      intro="Clear ground rules for using Secret Santa, participating in gift exchanges, and submitting payments for verification."
      lastUpdated={LAST_UPDATED}
      icon={Scale}
      sections={sections}
    />
  );
}
