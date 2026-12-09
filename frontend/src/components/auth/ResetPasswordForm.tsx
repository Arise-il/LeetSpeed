import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { resetPassword } from "../../services/authApi";
import { ApiError, getErrorMessage } from "../../services/apiError";
import { useToast } from "../../hooks/useToast";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { showToast } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || invalid) return;
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await resetPassword({ token, newPassword: password });
      setPassword("");
      setConfirmation("");
      showToast({ kind: "success", title: "Password reset", message: "Sign in with your new password." });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setInvalid(err instanceof ApiError && ["INVALID_RESET_TOKEN", "RESET_TOKEN_EXPIRED"].includes(err.code));
    } finally {
      setLoading(false);
    }
  }

  if (invalid) return (
    <div className="space-y-4 text-center">
      <p role="alert" className="text-red-300">{error}</p>
      <Link to="/forgot-password" replace className="text-brand underline">Request a new reset link</Link>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {[
        { id: "new-password", label: "New password", value: password, set: setPassword },
        { id: "confirm-password", label: "Confirm password", value: confirmation, set: setConfirmation },
      ].map(field => (
        <div key={field.id}>
          <label htmlFor={field.id} className="mb-2 block text-[18px] font-semibold text-foreground">{field.label}</label>
          <div className="flex h-[50px] w-full items-center gap-3 rounded-[17.5px] border border-foreground bg-border px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
            <Lock size={18} className="shrink-0 text-foreground/75" aria-hidden="true" />
            <input id={field.id} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder={field.id === "new-password" ? "Enter your new password" : "Confirm your new password"} required disabled={loading} value={field.value} onChange={e => { field.set(e.target.value); setError(""); }} className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/60" />
          </div>
        </div>
      ))}
      <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} className="flex items-center gap-2 text-sm text-brand">
        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />} {showPassword ? "Hide passwords" : "Show passwords"}
      </button>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={loading} className="h-[50px] w-full rounded-[17.5px] bg-brand font-semibold text-primary-foreground disabled:opacity-50">{loading ? "Resetting..." : "Reset Password"}</button>
    </form>
  );
}
