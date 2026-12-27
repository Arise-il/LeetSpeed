import { useLocation, useSearchParams } from "react-router-dom";
import { AlertCircle, X } from "lucide-react";
import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../layouts/AuthLayout";
import SignInForm from "../components/auth/SignInForm";

// Display only known, local messages, never arbitrary URL text.
function getOAuthErrorMessage(code: string | null): string | null {
  switch (code) {
    case null:
      return null;
    case "ACCOUNT_ALREADY_EXISTS":
      return "An account already exists with this email. Please sign in using your email and password.";
    case "ACCOUNT_RESTRICTED":
      return "This account is suspended or banned.";
    case "GOOGLE_AUTH_CANCELLED":
      return "Google sign-in was cancelled. You can try again.";
    case "GOOGLE_AUTH_FAILED":
    default:
      return "We couldn't complete your Google sign-in. Please try again.";
  }
}

export default function SignInPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const oauthError = import.meta.env.VITE_PUBLIC_DEMO === "true"
    ? null
    : getOAuthErrorMessage(searchParams.get("oauthError"));

  function dismissOAuthError() {
    const next = new URLSearchParams(searchParams);
    next.delete("oauthError");
    setSearchParams(next, { replace: true, state: location.state });
  }

  return (
    <AuthLayout
      title={
        <>
          Welcome <span className="text-brand">Back</span>
        </>
      }
      subtitle="Sign in to continue your typing journey."
    >
      <AuthCard mode="signin">
        {oauthError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-3 text-sm text-red-300"
          >
            <AlertCircle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">{oauthError}</p>
            <button
              type="button"
              onClick={dismissOAuthError}
              aria-label="Dismiss Google sign-in error"
              className="shrink-0 rounded p-0.5 hover:bg-red-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        )}
        <SignInForm />
      </AuthCard>
    </AuthLayout>
  );
}
