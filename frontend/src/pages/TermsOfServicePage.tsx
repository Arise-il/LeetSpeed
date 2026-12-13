import { FileText } from "lucide-react";
import LegalPage from "../components/layout/LegalPage";

const sections = [
  {
    id: "acceptance", title: "Acceptance of terms",
    content: <p>LeetSpeed is an educational typing game developed as part of the 42/1337 FT_TRANSCENDENCE project. By using LeetSpeed, you agree to these rules. If you do not agree, please stop using the service. The Privacy Policy explains how information is processed.</p>,
  },
  {
    id: "account-responsibilities", title: "Account responsibilities",
    content: <ul>
      <li>Provide accurate account information and choose a username that does not impersonate another person.</li>
      <li>Protect your password and authentication credentials. Do not share or misuse another user's account.</li>
      <li>Use only accounts you are authorized to access, and sign out when using shared devices.</li>
    </ul>,
  },
  {
    id: "fair-play", title: "Fair play and competition",
    content: <>
      <p>Ranked Quick Races are intended to measure genuine typing performance. The following conduct is prohibited:</p>
      <ul>
        <li>Using bots, macros, scripts, automated typing or other tools to obtain an unfair advantage in competitive races.</li>
        <li>Manipulating progress, results, ratings or matchmaking, including through modified clients or falsified requests.</li>
        <li>Exploiting bugs to gain an advantage or deliberately disrupting other players' races.</li>
      </ul>
      <p>The server determines official results and rating changes. Rated Quick Races affect your rating under the game's rules; private room races are not rated. Connection loss or leaving a match may affect your result.</p>
    </>,
  },
  {
    id: "community", title: "Community guidelines",
    content: <ul>
      <li>Treat other players respectfully. Harassment, threats, discriminatory abuse and impersonation are prohibited.</li>
      <li>Do not spam friend requests, invitations, chat messages or other application features.</li>
      <li>Do not disclose another person's private information without permission.</li>
      <li>Do not attempt to access restricted resources, interfere with the service or bypass account restrictions.</li>
    </ul>,
  },
  {
    id: "user-content", title: "User-generated content",
    content: <>
      <p>You are responsible for content you provide, including usernames, profile pictures, custom paragraphs and room messages. Only submit content you have permission to use and share. Do not submit unlawful, abusive or harmful content.</p>
      <p>By submitting content, you allow LeetSpeed to store, process and display it as necessary to operate the requested features. This does not transfer ownership of your content to the project.</p>
    </>,
  },
  {
    id: "account-restrictions", title: "Account suspension and termination",
    content: <p>Project administrators may restrict or ban accounts that violate these terms or threaten the integrity of the service. Restrictions can prevent sign-in and access to protected features. If you believe a restriction was applied incorrectly, contact the project maintainers and explain the issue. Reinstatement is not automatic.</p>,
  },
  {
    id: "service-availability", title: "Service availability and limitations",
    content: <>
      <p>LeetSpeed is an educational project provided for typing practice and multiplayer competition. The service may be unavailable or interrupted because of maintenance, development changes, network failures or technical problems. We do not guarantee uninterrupted access or permanent availability of accounts, ratings or race history.</p>
      <p>Features and game rules may change as the project develops. The service is provided as available, subject to any rights and protections that cannot be excluded under applicable law.</p>
    </>,
  },
  {
    id: "changes", title: "Changes to these terms",
    content: <p>We may update these terms when features, rules or operating practices change. The revision date is displayed at the top of this page. Review the updated terms before continuing to use the service.</p>,
  },
  {
    id: "contact", title: "Contact us",
    content: <p>For questions about these terms, account restrictions or issues with the platform, contact the LeetSpeed project maintainers through the person or team that provided your access to this educational deployment. Never send your password or access tokens when requesting help.</p>,
  },
];

export default function TermsOfServicePage() {
  return <LegalPage title="Terms of Service" subtitle="Play fair. Respect others. Enjoy the race." icon={<FileText size={36} strokeWidth={1.6} />} sections={sections} related={{ to: "/privacy-policy", label: "Privacy Policy" }} />;
}
