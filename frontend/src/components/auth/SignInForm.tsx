import { useState, type SubmitEventHandler } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";

import { signin } from "../../services/authApi";
import { ApiError, getErrorMessage } from "../../services/apiError";
import { useAuth } from "../../context/AuthContext";

export default function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [needsVerification, setNeedsVerification] = useState(false);
  const { login } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const from =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/") &&
    !location.state.from.startsWith("//")
      ? location.state.from
      : "/";

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError(null);
    setNeedsVerification(false);

    try {
      const tokens = await signin({
        email: email.trim(),
        password,
      });

      login(tokens.accessToken);

      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
        setError(getErrorMessage(err));
      } else if (
        err instanceof ApiError &&
        err.status === 401 &&
        (err.code === "UNAUTHENTICATED" || err.code === "INVALID_CREDENTIALS")
      ) {
        setError("Incorrect email or password. Please try again.");
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const inputContainer =
    "flex h-[50px] w-full items-center gap-3 rounded-[17.5px] border border-foreground bg-border px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30";

  const inputStyle =
    "min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/60";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Email */}
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-[18px] font-semibold text-foreground"
        >
          Email
        </label>

        <div className={inputContainer}>
          <Mail
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground/75"
          />

          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
              setNeedsVerification(false);
            }}
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={loading}
            className={inputStyle}
          />
        </div>
      </div>

      {/* Password */}
      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-[18px] font-semibold text-foreground"
        >
          Password
        </label>

        <div className={inputContainer}>
          <Lock
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground/75"
          />

          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
              setNeedsVerification(false);
            }}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            disabled={loading}
            aria-describedby={error ? "signin-error" : undefined}
            className={inputStyle}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/75 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {/* Forgot password */}
      <div className="text-right">
        <Link
          to="/forgot-password"
          className="text-sm text-brand hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Forgot password?
        </Link>
      </div>

      {/* Keep authentication errors close to the form, not in a toast. */}
      {error && (
        <div
          role="alert"
          id="signin-error"
          className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p>{error}</p>
            {needsVerification && (
              <Link to="/verify-email" state={{ email: email.trim() }} className="mt-2 inline-block text-brand underline">
                Resend verification email
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={loading}
        className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[17.5px] bg-brand text-[18px] font-semibold text-primary-foreground transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Signing in..." : "Sign in"}
        {!loading && <ArrowRight size={20} />}
      </button>
    </form>
  );
}
