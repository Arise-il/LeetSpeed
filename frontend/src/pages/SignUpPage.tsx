import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../layouts/AuthLayout";
import SignUpForm from "../components/auth/SignUpForm";

export default function SignUpPage() {
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  if (registeredEmail !== null) return (
    <AuthLayout title={<>Check your <span className="text-brand">email</span></>} subtitle="You're one step away from joining the race.">
      <AuthCard mode="standalone">
        <div className="space-y-4 text-center">
          <MailCheck size={48} className="mx-auto text-brand" aria-hidden="true" />
          <h2 className="text-xl font-semibold">Verify your email address</h2>
          <p className="text-sm text-muted-foreground">Open the verification link sent to <strong className="break-all text-foreground">{registeredEmail}</strong> to activate your account.</p>
          <Link to="/login" className="block rounded-[17.5px] bg-brand p-3 font-semibold text-primary-foreground">Back to Sign In</Link>
          <Link to="/verify-email" state={{ email: registeredEmail }} className="text-sm text-brand hover:underline">Didn't receive the email? Resend email</Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
  return (
    <AuthLayout title={<>Join <span className="text-brand">the race</span></>} subtitle="Create your account and start typing.">
      <AuthCard mode="signup"><SignUpForm onCreated={setRegisteredEmail} /></AuthCard>
    </AuthLayout>
  );
}
