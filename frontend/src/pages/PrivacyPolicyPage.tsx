import { ShieldCheck } from "lucide-react";
import LegalPage from "../components/layout/LegalPage";

const sections = [
  {
    id: "introduction", title: "Introduction",
    content: <p>LeetSpeed is an educational multiplayer typing platform developed as part of the 42/1337 FT_TRANSCENDENCE project. This policy describes the information processed when you use the platform, why it is needed, and how you can raise privacy concerns.</p>,
  },
  {
    id: "information-we-collect", title: "Information we collect",
    content: <>
      <p>We process information needed to operate your account and the typing game:</p>
      <ul>
        <li><strong>Account information:</strong> username, email address, profile picture if provided, account status and authentication information. Password-based accounts store a password hash rather than the original password.</li>
        <li><strong>Google sign-in:</strong> if you choose Google, we receive account information needed for sign-in, including a Google account identifier, verified email address and display name.</li>
        <li><strong>Gameplay:</strong> typing input during multiplayer races, speed, accuracy, progress, results, rating and race history.</li>
        <li><strong>Social features:</strong> friendships, friend requests, room invitations, notifications, online status, private room settings, custom paragraphs and messages you send in room chat.</li>
        <li><strong>Technical information:</strong> connection and authentication events and diagnostic information used to operate and troubleshoot the service.</li>
      </ul>
      <p>Guest practice is available without creating an account. Avoid entering passwords, private messages or other sensitive information into custom typing paragraphs or chat.</p>
    </>,
  },
  {
    id: "how-we-use-information", title: "How we use your information",
    content: <ul>
      <li>Create and authenticate accounts, verify email addresses and handle password resets.</li>
      <li>Match players, run races, validate typing progress, calculate ratings and display statistics.</li>
      <li>Enable friendships, room invitations, chat and notifications.</li>
      <li>Maintain fair play, investigate technical problems and enforce account restrictions.</li>
    </ul>,
  },
  {
    id: "cookies-and-authentication", title: "Cookies and authentication",
    content: <>
      <p>LeetSpeed uses an HTTP-only refresh-token cookie to maintain your sign-in session and short-lived access tokens to authorize API requests and real-time connections. These are used for authentication, not advertising.</p>
      <p>Your browser may also store local application data, including cached room chat. Clearing site data can remove locally stored information and may sign you out, but does not delete records stored by the server.</p>
      <p>Google sign-in is optional. If you use it, Google processes information according to its own <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer" className="text-primary underline">Privacy Policy</a>.</p>
    </>,
  },
  {
    id: "visibility-and-sharing", title: "Information visibility and sharing",
    content: <>
      <p>Your username, avatar and rating can appear on leaderboards and in multiplayer features. Other signed-in users may be able to view profile information and race statistics. Accepted friends can see your online status. Room participants can see messages and custom typing content shared with them.</p>
      <p>Your email and authentication credentials are not intended for display in public profiles. Authorized administrators can access account information needed to manage the service. Hosting, email delivery and optional Google authentication involve the relevant service providers as necessary to operate these features.</p>
    </>,
  },
  {
    id: "storage-and-security", title: "Data storage and security",
    content: <>
      <p>Account records, race results, friendships and notifications are stored in the application's database. Profile pictures are stored by the application, while live race and connection data may be held temporarily in server memory. Room chat is transmitted to participants and may be cached in their browsers.</p>
      <p>We use password hashing, token-based authentication, access controls and server-side validation to help protect information. No system can guarantee absolute security. Keep your credentials private and sign out on shared devices.</p>
      <p>Stored records may remain after signing out. Retention depends on the deployment and its maintenance practices; a fixed automatic deletion period is not currently specified. Local copies and any backups may have different retention periods.</p>
    </>,
  },
  {
    id: "your-privacy-choices", title: "Your privacy choices",
    content: <>
      <p>You can manage your profile through available account features, remove friends, sign out and clear locally stored browser data. You may also ask the project maintainers about access to, correction of or deletion of your personal information, subject to applicable requirements and technical limitations.</p>
      <p>LeetSpeed does not currently promise a self-service account deletion tool. A request to the maintainers is not the same as automatic deletion.</p>
    </>,
  },
  {
    id: "contact-and-changes", title: "Contact and changes to this policy",
    content: <>
      <p>For questions about your personal information or privacy requests, contact the LeetSpeed project maintainers through the person or team that provided your access to this educational deployment. Do not include passwords or authentication tokens in your request.</p>
      <p>We may revise this policy when the application or its data practices change. The date at the top identifies the latest revision.</p>
    </>,
  },
];

export default function PrivacyPolicyPage() {
  return <LegalPage title="Privacy Policy" subtitle="Your privacy matters to us." icon={<ShieldCheck size={36} strokeWidth={1.6} />} sections={sections} related={{ to: "/terms-of-service", label: "Terms of Service" }} />;
}
