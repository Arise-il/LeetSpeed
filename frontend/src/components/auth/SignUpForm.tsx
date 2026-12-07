import { useState, type SubmitEventHandler } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  UserRound,
} from "lucide-react";
import { signup, signin } from "../../services/authApi";
import { useAuth } from "../../context/AuthContext";
import { ApiError, getErrorMessage } from "../../services/apiError";

type Field = "username" | "email" | "password";
type FieldErrors = Partial<Record<Field, string>>;

export default function SignUpForm() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [accountCreated, setAccountCreated] = useState(false);

  function clearFieldError(field: Field) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setError(null);
  }

  const navigate = useNavigate();

  const { login } = useAuth();

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError(null);
    setFieldErrors({});

    const credentials = {
      email: email.trim(),
      password,
    };

    let created = accountCreated;
    try {
      if (!created) {
        await signup({
          username: username.trim(),
          ...credentials,
        });
        created = true;
        setAccountCreated(true);
      }

      const tokens = await signin(credentials);
      login(tokens.accessToken);
      navigate("/", { replace: true });
    } catch (err) {
      if (created) {
        setError("Your account was created, but sign-in failed. Try again or use the Sign In page.");
      } else if (err instanceof ApiError && err.code === "USERNAME_ALREADY_TAKEN") {
        setFieldErrors({ username: getErrorMessage(err) });
      } else if (err instanceof ApiError && err.code === "EMAIL_ALREADY_REGISTERED") {
        setFieldErrors({ email: getErrorMessage(err) });
      } else if (err instanceof ApiError && err.code === "CONFLICT") {
        // The backend doesn't specify which field conflicts.
        setError("This username or email is already in use. Please try different details.");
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

  const labelStyle = "mb-2 block text-[18px] font-semibold text-foreground";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Username */}
      <div>
        <label htmlFor="signup-username" className={labelStyle}>
          Username
        </label>

        <div className={inputContainer}>
          <UserRound
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground/75"
          />

          <input
            id="signup-username"
            name="username"
            type="text"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              clearFieldError("username");
            }}
            placeholder="Choose a username"
            autoComplete="username"
            required
            disabled={loading || accountCreated}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={fieldErrors.username ? "signup-username-error" : undefined}
            className={inputStyle}
          />
        </div>
        {fieldErrors.username && (
          <p id="signup-username-error" role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-300">
            <AlertCircle size={15} aria-hidden="true" />
            {fieldErrors.username}
          </p>
        )}
      </div>

      {/* Email */}
      <div>
        <label htmlFor="signup-email" className={labelStyle}>
          Email
        </label>

        <div className={inputContainer}>
          <Mail
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground/75"
          />

          <input
            id="signup-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={loading || accountCreated}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
            className={inputStyle}
          />
        </div>
        {fieldErrors.email && (
          <p id="signup-email-error" role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-300">
            <AlertCircle size={15} aria-hidden="true" />
            {fieldErrors.email}
          </p>
        )}
      </div>

      {/* Password */}
      <div>
        <label htmlFor="signup-password" className={labelStyle}>
          Password
        </label>

        <div className={inputContainer}>
          <Lock
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground/75"
          />

          <input
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
            }}
            placeholder="Enter your password"
            autoComplete="new-password"
            required
            disabled={loading || accountCreated}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "signup-password-error" : undefined}
            className={inputStyle}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/75 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="signup-password-error" role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-300">
            <AlertCircle size={15} aria-hidden="true" />
            {fieldErrors.password}
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300">
          <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="mt-7 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[17.5px] bg-brand text-[18px] font-semibold text-primary-foreground"
      >
        {loading ? "Please wait..." : accountCreated ? "Try signing in again" : "Create account"}
        {!loading && <ArrowRight size={20} />}
      </button>
    </form>
  );
}
