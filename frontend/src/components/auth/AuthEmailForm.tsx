import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { forgotPassword, resendVerification } from "../../services/authApi";
import { getErrorMessage } from "../../services/apiError";

export default function AuthEmailForm({ mode, initialEmail = "" }: {
  mode: "reset" | "verify";
  initialEmail?: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const request = { email: email.trim() };
      if (mode === "reset") await forgotPassword(request);
      else await resendVerification(request);
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (sent) return (
    <div className="space-y-4 text-center">
      <Mail className="mx-auto text-brand" size={42} aria-hidden="true" />
      <h2 className="text-xl font-semibold text-foreground">Check your inbox</h2>
      <p role="status" className="text-sm text-muted-foreground">
        If an eligible account exists, a {mode === "reset" ? "password reset" : "verification"} link will be sent to your email.
      </p>
      <Link to="/login" className="block rounded-[17.5px] bg-brand p-3 font-semibold text-primary-foreground">Back to Sign In</Link>
      <button type="button" onClick={() => { setSent(false); setEmail(""); }} className="text-sm text-brand hover:underline">Try another email address</button>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label htmlFor="recovery-email" className="mb-2 block text-[18px] font-semibold text-foreground">Email</label>
      <div className="flex h-[50px] w-full items-center gap-3 rounded-[17.5px] border border-foreground bg-border px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
        <Mail size={18} aria-hidden="true" className="shrink-0 text-foreground/75" />
        <input id="recovery-email" type="email" autoComplete="email" required disabled={loading} value={email} onChange={e => { setEmail(e.target.value); setError(""); }} placeholder="you@example.com" className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/60" />
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={loading} className="h-[50px] w-full rounded-[17.5px] bg-brand font-semibold text-primary-foreground disabled:opacity-50">
        {loading ? "Sending..." : mode === "reset" ? "Send Reset Link" : "Resend Verification Email"}
      </button>
      <Link to="/login" className="block text-center text-sm text-brand hover:underline">Back to Sign In</Link>
    </form>
  );
}
