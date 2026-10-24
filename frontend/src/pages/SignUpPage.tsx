import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../layouts/AuthLayout";
import SignUpForm from "../components/auth/SignUpForm";

export default function SignUpPage() {
  return (
    <AuthLayout
      title={
        <>
          Join <span className="text-brand">the race</span>
        </>
      }
      subtitle="Create you account and start typing race"
    >
      <AuthCard mode="signup">
        <SignUpForm/>
      </AuthCard>
    </AuthLayout>
  );
}
