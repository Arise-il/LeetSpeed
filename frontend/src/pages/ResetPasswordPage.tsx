import { Link, useSearchParams } from "react-router-dom";
import AuthLayout from "../layouts/AuthLayout";
import AuthCard from "../components/auth/AuthCard";
import ResetPasswordForm from "../components/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  return (
    <AuthLayout title={<>Reset your <span className="text-brand">password</span></>} subtitle="Create a new password for your account.">
      <AuthCard mode="standalone">
        {token ? <ResetPasswordForm key={token} token={token} /> : (
          <div className="space-y-4 text-center">
            <p role="alert" className="text-red-300">This password reset link is missing its token.</p>
            <Link to="/forgot-password" className="text-brand underline">Request a new reset link</Link>
          </div>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
