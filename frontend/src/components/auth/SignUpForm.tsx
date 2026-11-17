import { useState, type SubmitEventHandler } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  UserRound,
} from "lucide-react";
import { signup, signin } from "../../services/authApi";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";

export default function SignUpForm() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  const { login } = useAuth();

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError(null);

    const credentials = {
      email: email.trim(),
      password,
    };

    try {
      await signup({
        username: username.trim(),
        ...credentials,
      });

      const tokens = await signin(credentials);

      login(tokens.accessToken);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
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
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Choose a username"
            autoComplete="username"
            required
            className={inputStyle}
          />
        </div>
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
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            className={inputStyle}
          />
        </div>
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
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="new-password"
            required
            className={inputStyle}
          />

          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/75 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="mt-7 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[17.5px] bg-brand text-[18px] font-semibold text-primary-foreground"
      >
        {loading ? "Creating account..." : "Create account"}
        {!loading && <ArrowRight size={20} />}
      </button>
    </form>
  );
}
