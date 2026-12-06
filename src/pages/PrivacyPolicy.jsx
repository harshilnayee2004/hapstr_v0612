import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
          <HapstrLogo to="/buyer-open-house" height={30} variant="pink" />
          <Link
            to="/buyer-open-house"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Back to HapSTR
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-10 sm:py-14">
        <div className="flex items-center gap-3 mb-8">
          <span className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary" />
          </span>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">Privacy Policy</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Last updated: September 8, 2026</p>
          </div>
        </div>

        <div className="prose prose-sm sm:prose-base max-w-none space-y-6 text-foreground/90">
          <p>
            HapSTR AI Inc. ("HapSTR," "we," "us," or "our") operates the HapSTR
            platform and related websites, applications, and services. This
            Privacy Policy explains how we collect, use, store, and protect
            information when you use our services, including when you connect
            your LinkedIn account to HapSTR.
          </p>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">1. Information We Collect</h2>
            <p>Depending on how you use HapSTR, we may collect:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Account information such as your name, email address, company, and professional information.</li>
              <li>Information you provide when creating or using a HapSTR account, workspace, property, listing, or other feature.</li>
              <li>LinkedIn information that you authorize us to access through LinkedIn's OAuth authorization process, such as your public profile information and email address, to the extent permitted by the permissions granted to our application.</li>
              <li>Technical information such as IP address, browser type, device information, and usage or diagnostic information.</li>
              <li>Communications and support requests you send to us.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">2. How We Use Information</h2>
            <p>We use information to:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Provide, operate, maintain, and improve HapSTR.</li>
              <li>Create and manage user accounts and workspaces.</li>
              <li>Authenticate users and provide features enabled through third-party integrations such as LinkedIn.</li>
              <li>Personalize the service and provide relevant product functionality.</li>
              <li>Communicate with users about accounts, product updates, security, and support.</li>
              <li>Detect, prevent, and address fraud, abuse, security incidents, and technical problems.</li>
              <li>Comply with applicable laws and enforce our agreements.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">3. LinkedIn Data</h2>
            <p>
              If you choose to connect LinkedIn to HapSTR, we access only the
              LinkedIn information and permissions that you authorize and that
              are available to our application. LinkedIn data is used to provide
              the functionality described to you at the time of authorization and
              in this Privacy Policy.
            </p>
            <p className="mt-2">
              We do not sell LinkedIn member data. We do not use LinkedIn data
              for purposes unrelated to the functionality of HapSTR without
              appropriate disclosure and, where required, consent.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">4. Data Sharing</h2>
            <p>
              We may share information with service providers that help us
              operate HapSTR, such as hosting, analytics, authentication,
              infrastructure, and customer-support providers. These providers
              are permitted to process information only as necessary to provide
              services to us.
            </p>
            <p className="mt-2">
              We may also disclose information when required by law, to protect
              the rights and safety of HapSTR or others, or in connection with a
              merger, acquisition, financing, reorganization, or sale of assets.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">5. Data Retention</h2>
            <p>
              We retain information for as long as reasonably necessary to
              provide our services, comply with legal obligations, resolve
              disputes, enforce agreements, and maintain legitimate business
              records. Where applicable, we delete or de-identify information
              when it is no longer needed.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">6. Your Choices and Rights</h2>
            <p>
              You may request access to, correction of, or deletion of personal
              information that HapSTR holds about you, subject to applicable
              law. You may also revoke a LinkedIn authorization through
              LinkedIn's account settings. Revoking authorization may prevent
              HapSTR from providing features that require LinkedIn access.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">7. Security</h2>
            <p>
              We use reasonable administrative, technical, and organizational
              safeguards designed to protect information against unauthorized
              access, disclosure, alteration, or destruction. No method of
              transmission or storage is completely secure.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">8. Third-Party Services</h2>
            <p>
              HapSTR may integrate with third-party services, including
              LinkedIn. Your use of those services is also subject to the third
              party's own terms and privacy policies. HapSTR does not control
              the privacy practices of third-party services.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">9. Children's Privacy</h2>
            <p>
              HapSTR is not directed to children under the age of 13, and we do
              not knowingly collect personal information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">10. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will post
              the updated version on this page and update the "Last updated"
              date above.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mt-8 mb-2">11. Contact Us</h2>
            <p>
              If you have questions about this Privacy Policy or want to request
              access, correction, or deletion of your information, please
              contact HapSTR AI Inc. through our website:
            </p>
            <p className="mt-2">
              <a
                href="https://hapstr.xyz"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-medium"
              >
                https://hapstr.xyz
              </a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}