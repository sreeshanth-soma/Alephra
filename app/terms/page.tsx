import type { Metadata } from "next";
import Link from "next/link";
import { LegalNote, LegalPage, LegalSection } from "@/components/public/legal";

export const metadata: Metadata = { title: "Terms of Service | Alephra" };

// 15 Dec 2026: the service description and third-party list were corrected to match the code (Azure OpenAI, not
// Google Gemini; no Pinecone; Google Calendar by link; Care replaced the care plan).
const LAST_UPDATED = "December 15, 2026";
const CONTACT_EMAIL = "sreeshanthsoma@gmail.com";

export default function TermsOfService() {
  return (
    <LegalPage title="Terms of Service" updated={LAST_UPDATED}>
      <LegalNote lead title="Important medical disclaimer">
        <p>
          Alephra is an experimental AI companion that helps you understand personal medical information. We do not provide medical care,
          diagnoses, or prescriptions, and the Service is not certified as a medical device. All clinical decisions must be made by licensed
          professionals who can evaluate your specific situation.
        </p>
      </LegalNote>

      <LegalSection title="1. Acceptance of terms">
        <p>
          By accessing or using Alephra (the “Service”), including via web, mobile, or API, you acknowledge that you have read, understand,
          and agree to be bound by these Terms and by our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not use the
          Service. You may only use Alephra where doing so is lawful.
        </p>
        <p>
          These Terms are between you and the Alephra maintainers (currently the Alephra Phase 1 team). We may update them from time to time
          following the process described below.
        </p>
      </LegalSection>

      <LegalSection title="2. Description of service">
        <p>Alephra is an AI-powered healthcare companion that currently offers:</p>
        <ul>
          <li>Medical report uploads, reading, and summarization powered by Azure OpenAI Service.</li>
          <li>Multilingual voice input/output processed through Sarvam AI and browser speech tools.</li>
          <li>Medicine lists, reminders, appointments, vitals logging, and charts of your results over time.</li>
          <li>Links that add reminders and appointments to Google Calendar (optional), and shareable report links.</li>
          <li>Contextual chat and Q&amp;A about your own records, using search vectors (embeddings) stored in our database.</li>
        </ul>
        <p>The Service supplements—not replaces—your relationship with licensed healthcare professionals.</p>
      </LegalSection>

      <LegalSection title="3. Medical disclaimer">
        <LegalNote title="Not a medical device or professional medical advice">
          <p>
            Alephra is not cleared or approved by the FDA, CDSCO, EMA, or any other regulator. Output may be incorrect, incomplete, or
            outdated. Never delay or avoid seeking professional medical advice because of something you read inside Alephra.
          </p>
        </LegalNote>
        <ul>
          <li>Always consult a licensed clinician who can consider your full medical history.</li>
          <li>Contact local emergency services immediately if you believe you are experiencing a medical emergency.</li>
          <li>Use outputs for education and preparation—not diagnosis or treatment.</li>
          <li>Report incorrect or unsafe responses via in-app feedback so we can improve safeguards.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. User responsibilities">
        <p>You agree to:</p>
        <ul>
          <li>Provide accurate information about yourself and only upload content that you have the right to share.</li>
          <li>Use the Service solely for personal, non-commercial health-management purposes unless you obtain our written consent.</li>
          <li>Keep your account credentials secure and notify us immediately of any unauthorized access.</li>
          <li>Respect intellectual property rights and all applicable laws, including privacy laws covering other people’s data.</li>
          <li>Refrain from probing or testing the Service for vulnerabilities except through our coordinated disclosure process.</li>
          <li>Report bugs, safety issues, or abusive behavior via {CONTACT_EMAIL} or GitHub issues.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Privacy and data protection">
        <p>
          Your use of Alephra is subject to our <Link href="/privacy">Privacy Policy</Link>, which explains what we collect, why, and how to
          exercise your rights. By using the Service you consent to those practices.
        </p>
        <p>
          <strong>Health data security.</strong> We encrypt data in transit and at rest, limit engineer access, and review processors
          regularly. Alephra is not yet HIPAA certified; you are responsible for validating whether the Service meets your compliance needs.
        </p>
      </LegalSection>

      <LegalSection title="6. Intellectual property">
        <p>
          The Service, including text, graphics, UI components, and source code, is owned by the Alephra contributors and protected by
          intellectual-property laws.
        </p>
        <p>
          You retain ownership of the content you upload. You grant us a limited, revocable, worldwide license to host, process, transform,
          and transmit that content solely to provide and improve the Service. We may use aggregated and de-identified data to improve
          quality, provided it cannot reasonably identify you.
        </p>
      </LegalSection>

      <LegalSection title="7. Limitation of liability">
        <LegalNote title="Important limitation">
          <p>
            To the maximum extent permitted by applicable law, Alephra and its contributors are not liable for indirect, incidental,
            special, consequential, exemplary, or punitive damages—or any loss of data, profit, or goodwill—arising from or related to your
            use of the Service.
          </p>
        </LegalNote>
        <p>
          The Service is provided “as is,” without warranties of any kind—express or implied—including merchantability, fitness for a
          particular purpose, quiet enjoyment, accuracy, or non-infringement. We do not warrant uninterrupted availability or that defects
          will be corrected.
        </p>
      </LegalSection>

      <LegalSection title="8. Termination">
        <p>
          We may suspend or terminate your account immediately (with notice when feasible) if we believe you violated these Terms,
          compromised security, uploaded unlawful content, or engaged in abusive behavior.
        </p>
        <p>
          You may delete your account at any time from the account menu in the app or by emailing {CONTACT_EMAIL}. Termination does not relieve you of
          obligations incurred before the effective date.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes to terms">
        <p>
          We may update these Terms when we release new features, onboard new processors, or respond to legal requirements. We will notify
          you via email or in-app notice before material changes take effect. Continued use after the effective date means you accept the
          updated Terms.
        </p>
      </LegalSection>

      <LegalSection title="10. Third-party services and open source">
        <p>Alephra relies on external APIs and infrastructure. By using the Service you also agree to the terms and privacy notices of:</p>
        <ul>
          <li>Google OAuth (sign-in) and Google Calendar (when you add an event to it).</li>
          <li>Microsoft Azure OpenAI Service (reading reports, answers, and embeddings).</li>
          <li>Sarvam AI and browser speech APIs (speech recognition and synthesis).</li>
          <li>Vercel (hosting, logging, analytics) and a managed PostgreSQL database.</li>
        </ul>
        <p>
          The Service includes open-source components licensed by their respective authors. Those licenses govern your use of those
          components. If a conflict exists between these Terms and an open-source license, the open-source license controls for that
          component.
        </p>
      </LegalSection>

      <LegalSection title="11. Governing law and dispute resolution">
        <p>
          These Terms are governed by the laws of India, without regard to conflict-of-law principles. If you access the Service from
          another jurisdiction you are responsible for complying with local laws.
        </p>
        <p>
          We prefer to resolve disputes amicably. Please contact us first so we can try to work things out. If we cannot, any dispute must
          be brought in the courts located in Hyderabad, Telangana, India, and you consent to their jurisdiction.
        </p>
      </LegalSection>

      <LegalSection title="Contact information">
        <p>Questions about these Terms, notices of infringement, or security concerns can be sent to:</p>
        <ul>
          <li>
            <strong>Email:</strong> {CONTACT_EMAIL}
          </li>
          <li>
            <strong>Discord:</strong>{" "}
            <Link href="https://discord.gg/c3jtPPVh" target="_blank" rel="noopener">
              Alephra Community
            </Link>
          </li>
          <li>
            <strong>GitHub:</strong>{" "}
            <Link href="https://github.com/sreeshanth-soma/Alephra/issues" target="_blank" rel="noopener">
              Open an issue
            </Link>
          </li>
        </ul>
        <p>
          We operate as a remote-first team in India. If you require a physical mailing address for legal correspondence, email us and we
          will provide the appropriate contact details.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
