
import { useState, type SubmitEventHandler } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";

export default function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();

    console.log("Sign In form submitted");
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
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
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

      {/* Forgot password */}
      <div className="text-right">
        <Link
          to="/forgot-password"
          className="text-sm text-brand hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Forgot password?
        </Link>
      </div>

      {/* Submit button */}
      <button
        type="submit"
        className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[17.5px] bg-brand text-[18px] font-semibold text-primary-foreground transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Sign in
        <ArrowRight size={20} />
      </button>
    </form>
  );
}
