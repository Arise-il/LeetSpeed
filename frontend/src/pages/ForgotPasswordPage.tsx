import { KeyRound } from "lucide-react";
import AuthLayout from "../layouts/AuthLayout";
import AuthCard from "../components/auth/AuthCard";
import AuthEmailForm from "../components/auth/AuthEmailForm";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout title={<>Forgot your <span className="text-brand">password?</span></>} subtitle="Let's get you back into the race.">
      <AuthCard mode="standalone">
        <KeyRound size={42} className="mx-auto mb-4 text-brand" aria-hidden="true" />
        <p className="mb-6 text-center text-sm text-muted-foreground">Enter your email address to request a password reset link.</p>
        <AuthEmailForm mode="reset" />
      </AuthCard>
    </AuthLayout>
  );
}
