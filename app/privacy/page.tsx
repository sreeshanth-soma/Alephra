import type { Metadata } from "next";
import Link from "next/link";
import { LegalNote, LegalPage, LegalSection } from "@/components/public/legal";

export const metadata: Metadata = { title: "Privacy Policy | Alephra" };

// 15 Dec 2026: the AI provider (Azure OpenAI, not Google Gemini), where search vectors and files are kept (our
// database, not Pinecone or Vercel Blob), Google sign-in scopes and the Calendar link were corrected to match the code.
const LAST_UPDATED = "December 15, 2026";
const CONTACT_EMAIL = "sreeshanthsoma@gmail.com";
const SECURITY_EMAIL = CONTACT_EMAIL;

export default function PrivacyPolicy() {
  return (
    <LegalPage title="Privacy Policy" updated={LAST_UPDATED}>
      <LegalNote title="Our privacy commitment">
        <p>
          Alephra (the “Service”) is in an early-access pilot that helps people interpret medical information. We only collect the data we
          need to run the product, store it in a managed PostgreSQL database we control, and never sell personal information. We are not yet
          HIPAA-certified, so please do not upload data you are not comfortable sharing with us and the processors listed below.
        </p>
      </LegalNote>

      <LegalSection title="Information we collect">
        <h3>Personal information</h3>
        <ul>
          <li>Name, email address, Google account identifier, and profile photo provided through Google OAuth sign-in.</li>
          <li>Support messages, feedback, or bug reports that you send us directly (email, Discord, GitHub).</li>
          <li>Device-level settings such as theme preference that may sync across sessions.</li>
        </ul>
        <h3>Health information</h3>
        <ul>
          <li>Medical reports, prescriptions, and laboratory data that you upload or enter manually.</li>
          <li>Vitals, reminders, appointments, and medicines stored in your account.</li>
          <li>
            Voice questions and AI-generated responses when you use the multilingual voice agent (audio is sent to Sarvam AI for STT/TTS and
            deleted after processing unless you save transcripts).
          </li>
          <li>Report summaries, extracted data, and search vectors (embeddings) stored with each report in our database.</li>
        </ul>
        <h3>Technical information</h3>
        <ul>
          <li>Device, browser, and operating system metadata collected via standard HTTP headers.</li>
          <li>IP address, approximate region, and security telemetry captured by Vercel and our logging tools to prevent abuse.</li>
          <li>Diagnostic logs, crash traces, and performance metrics that help us debug.</li>
          <li>Local storage caches used to speed up offline access on your device (data stays on your browser unless you sync it).</li>
        </ul>
        <h3>Google Calendar</h3>
        <ul>
          <li>
            “Add to Google Calendar” opens Google Calendar in your browser with the reminder or appointment filled in, and you save it
            there. Alephra does not get access to your calendar.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How we use your information">
        <p>
          <strong>Primary purpose: deliver health insights.</strong> We process your information solely for delivering, maintaining, and
          improving the Service—you are always in control of your content and can delete it at any time.
        </p>
        <h3>Service delivery</h3>
        <ul>
          <li>Read and summarize uploaded files using OpenAI models hosted on Microsoft Azure (Azure OpenAI Service).</li>
          <li>
            Turn report content and your questions into search vectors (embeddings), also with Azure OpenAI, to answer follow-up questions.
          </li>
          <li>Facilitate multilingual voice interactions via Sarvam AI and text-to-speech providers.</li>
          <li>Store reminders, appointments, vitals, and medication data in our database so dashboards can render.</li>
          <li>Open Google Calendar with an event filled in when you choose “Add to Google Calendar”.</li>
        </ul>
        <h3>Service improvement</h3>
        <ul>
          <li>Monitor feature usage trends (aggregated/anonymized) to decide what to build next.</li>
          <li>Review error logs to diagnose outages or data-processing failures.</li>
          <li>Audit AI prompts and responses when you flag an issue so we can fix hallucinations.</li>
          <li>Test safety guardrails and security controls.</li>
        </ul>
        <h3>Communication</h3>
        <ul>
          <li>Send transactional emails (sign-in links, calendar alerts, alerts when a report finishes processing).</li>
          <li>Notify you about material changes to this Policy or the Terms of Service.</li>
          <li>Answer support requests and investigate abuse.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Data security and protection">
        <p>
          <strong>Healthcare-grade security (in progress).</strong> We encrypt data in transit (TLS 1.3) and at rest (PostgreSQL disk
          encryption). Alephra is not yet HIPAA certified, but we follow the same technical safeguards while we complete compliance
          readiness.
        </p>
        <h3>Technical safeguards</h3>
        <ul>
          <li>
            <strong>Encryption:</strong> TLS 1.3 enforced on every endpoint; secrets stored with platform-provided KMS.
          </li>
          <li>
            <strong>Access controls:</strong> Only two engineers have production database access; MFA enforced.
          </li>
          <li>
            <strong>Network segmentation:</strong> API routes run on Vercel serverless functions with ephemeral containers.
          </li>
          <li>
            <strong>Secure storage:</strong> Uploaded files are stored in our encrypted PostgreSQL database and are served only to the
            signed-in account that uploaded them.
          </li>
          <li>
            <strong>Monitoring:</strong> Automated alerts for unusual auth events.
          </li>
        </ul>
        <h3>Operational safeguards</h3>
        <ul>
          <li>Least-privilege access reviews every quarter.</li>
          <li>Security and privacy onboarding for each collaborator who can access production data.</li>
          <li>Documented incident-response plan that includes notifying affected users within 72 hours of a confirmed breach.</li>
          <li>Daily automated backups for PostgreSQL, which holds your records, uploaded files, and search vectors.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Data sharing and disclosure">
        <p>
          <strong>We do not sell personal data.</strong> We never sell, rent, or trade personal or health information for advertising.
          Sharing occurs only with processors who help us run the Service or when required by law.
        </p>
        <h3>Limited sharing scenarios</h3>
        <p>We may share your information only in these specific situations:</p>
        <ul>
          <li>
            <strong>AI providers:</strong> Azure OpenAI Service from Microsoft (reading reports, answers, and search vectors) and Sarvam AI
            (speech) receive the data you submit to fulfill your request.
          </li>
          <li>
            <strong>Infrastructure:</strong> Vercel (hosting) and managed PostgreSQL process encrypted data to keep the Service online.
          </li>
          <li>
            <strong>Vector search:</strong> Search vectors (embeddings) derived from your reports are stored with each report in our
            database and are deleted when you remove the report.
          </li>
          <li>
            <strong>Sign-in:</strong> Google OAuth is used to sign you in.
          </li>
          <li>
            <strong>Legal or safety:</strong> We may disclose data if required by applicable law, regulation, or government request, or to
            protect someone’s safety.
          </li>
          <li>
            <strong>Business transfer:</strong> If we materially change ownership, we will notify you before your data moves to a new
            controller.
          </li>
        </ul>
        <h3>Google integration</h3>
        <ul>
          <li>Sign-in asks Google only for your name, email address, and profile photo.</li>
          <li>You can revoke Alephra’s access at any time through your Google security settings.</li>
          <li>
            Google’s{" "}
            <Link href="https://policies.google.com/privacy" target="_blank" rel="noopener">
              Privacy Policy
            </Link>{" "}
            governs their handling of your data.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Your privacy rights">
        <p>
          Depending on where you live, you may have rights to access, delete, or restrict the processing of your personal information. We
          extend these controls to every user, regardless of jurisdiction.
        </p>
        <h3>Access and portability</h3>
        <ul>
          <li>Export your reports, transcripts, and calendar data via in-app export or by emailing us.</li>
          <li>Request a full account export (JSON/CSV) by contacting {CONTACT_EMAIL}.</li>
          <li>Ask for details about how we processed your information.</li>
        </ul>
        <h3>Control and correction</h3>
        <ul>
          <li>Edit account details, medications, reminders, and reports directly in the app.</li>
          <li>Revoke Google permissions at any time from your Google account.</li>
          <li>Opt out of emails by using unsubscribe links or contacting us.</li>
        </ul>
        <h3>Deletion and restriction</h3>
        <ul>
          <li>Delete a single report from its page, or your entire account and everything in it from the account menu.</li>
          <li>Request that we pause processing of specific data categories.</li>
          <li>Object to automated processing that meaningfully affects you.</li>
        </ul>
        <h3>Transparency and support</h3>
        <ul>
          <li>Ask questions about this policy at any time.</li>
          <li>File complaints with your local regulator if we fail to resolve an issue.</li>
          <li>Receive a response within 30 days (or faster when required by law).</li>
        </ul>
      </LegalSection>

      <LegalSection title="Data retention">
        <p>We retain information only as long as needed to provide the Service or comply with legal obligations:</p>
        <ul>
          <li>
            <strong>Account and health data:</strong> Stored until you delete it or your account is inactive for 18 months; we will notify
            you before removal.
          </li>
          <li>
            <strong>Uploaded files:</strong> Deleted immediately when you remove them or 30 days after account deletion.
          </li>
          <li>
            <strong>Voice recordings:</strong> Sarvam AI deletes audio after generating transcripts; we keep transcripts only if you save
            them.
          </li>
          <li>
            <strong>Embeddings and vector data:</strong> Deleted automatically when the source document is removed.
          </li>
          <li>
            <strong>Audit logs:</strong> Retained for up to 180 days to detect abuse, unless a longer period is required to satisfy legal
            obligations.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="International data transfers">
        <p>
          We are based in India and operate infrastructure primarily in the United States and European Union through Vercel and cloud
          database vendors. When we transfer data across borders we use:
        </p>
        <ul>
          <li>Standard Contractual Clauses (SCCs) for EU/UK personal data processed in the US.</li>
          <li>Data Processing Agreements with every processor named in this policy.</li>
          <li>Encryption and minimization to limit what leaves your region.</li>
          <li>Periodic reviews of our vendors to ensure they meet our privacy standards.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Children’s privacy">
        <p>
          <strong>Age restriction: 18+.</strong> Alephra is designed for adults 18 and older. We do not knowingly collect personal
          information from children under 18, and the Service should not be used to manage pediatric records.
        </p>
        <p>
          If we learn that a child’s data is present, we will delete it immediately and disable the associated account. Please contact us if
          you believe a minor has provided information.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this Privacy Policy">
        <p>
          We may update this Privacy Policy when we ship new features, onboard new processors, or need to comply with legal requirements.
          When that happens we will:
        </p>
        <ul>
          <li>Email the address linked to your account when there are material updates.</li>
          <li>Post a banner or in-app modal summarizing the key changes.</li>
          <li>Update the “Last updated” date and archive prior versions for reference.</li>
        </ul>
        <p>
          Continued use of the Service after a notice period means you accept the updated Policy. If you disagree, you can delete your
          account at any time.
        </p>
      </LegalSection>

      <LegalSection title="Contact our privacy team">
        <p>Questions about privacy, data protection, or this document? We’re a small team and will personally respond to every request:</p>
        <ul>
          <li>
            <strong>Email:</strong> {CONTACT_EMAIL}
          </li>
          <li>
            <strong>Security incidents:</strong> {SECURITY_EMAIL}
          </li>
          <li>
            <strong>Discord:</strong>{" "}
            <Link href="https://discord.gg/c3jtPPVh" target="_blank" rel="noopener">
              Alephra Community
            </Link>
          </li>
          <li>
            <strong>GitHub issues:</strong>{" "}
            <Link href="https://github.com/yourusername/alephra-phase1/issues" target="_blank" rel="noopener">
              github.com/yourusername/alephra-phase1
            </Link>
          </li>
        </ul>
        <p>
          We operate remotely from India; if you need a mailing address for regulatory reasons, email us and we will provide the appropriate
          contact within 5 business days.
        </p>
        <p>
          <strong>Response time:</strong> We answer privacy and deletion requests within 30 days (sooner where local law requires).
        </p>
      </LegalSection>
    </LegalPage>
  );
}
