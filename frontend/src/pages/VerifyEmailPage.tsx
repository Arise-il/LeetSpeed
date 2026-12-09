import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { MailCheck, CircleCheck } from "lucide-react";
import AuthLayout from "../layouts/AuthLayout";
import AuthCard from "../components/auth/AuthCard";
import AuthEmailForm from "../components/auth/AuthEmailForm";
import { verifyEmail } from "../services/authApi";
import { ApiError, getErrorMessage } from "../services/apiError";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const token = params.get("token") ?? "";
  const email = typeof location.state?.email === "string" ? location.state.email : "";
  return (
    <AuthLayout title={<>Email <span className="text-brand">verification</span></>} subtitle="Activate your LeetSpeed account.">
      <AuthCard mode="standalone">
        {token ? <VerifyToken key={token} token={token} /> : <AuthEmailForm mode="verify" initialEmail={email} />}
      </AuthCard>
    </AuthLayout>
  );
}

function VerifyToken({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState("");

  async function handleVerify() {
    if (loading || success || invalid) return;
    setLoading(true);
    setError("");
    try {
      await verifyEmail({ token });
      setSuccess(true);
    } catch (err) {
      setError(getErrorMessage(err));
      setInvalid(err instanceof ApiError && ["INVALID_VERIFICATION_TOKEN", "VERIFICATION_TOKEN_EXPIRED"].includes(err.code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 text-center">
      {success ? <CircleCheck size={48} className="mx-auto text-brand" aria-hidden="true" /> : <MailCheck size={48} className="mx-auto text-brand" aria-hidden="true" />}
      <h2 className="text-xl font-semibold">{success ? "Email verified!" : invalid ? "Verification link unavailable" : "Verify your email address"}</h2>
      {success && <p role="status" className="text-sm text-muted-foreground">Your account is ready. Sign in to start your typing journey.</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {success ? <Link to="/login" replace className="block rounded-[17.5px] bg-brand p-3 font-semibold text-primary-foreground">Continue to Sign In</Link> : invalid ? <Link to="/verify-email" replace className="block rounded-[17.5px] bg-brand p-3 font-semibold text-primary-foreground">Request a new link</Link> : <button type="button" disabled={loading} onClick={() => void handleVerify()} className="h-[50px] w-full rounded-[17.5px] bg-brand font-semibold text-primary-foreground disabled:opacity-50">{loading ? "Verifying..." : "Verify Email"}</button>}
    </div>
  );
}
