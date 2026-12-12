import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";
import { hasClerkConfiguration } from "@/lib/clerk-config";
import { DashboardConfigurationRequired } from "@/components/dashboard/dashboard-access-state";
import { BrandSymbol } from "@/components/brand/brand-symbol";

export const metadata = { title: "Task Poster sign in | UniWorkSL" };

export default function SignInPage() {
  if (!hasClerkConfiguration()) return <DashboardConfigurationRequired />;
  return <main id="main-content" className="sign-in-page">
    <div className="sign-in-panel">
      <Link href="/" className="brand-lockup sign-in-brand" aria-label="UniWorkSL home">
        <BrandSymbol className="brand-mark" /><span className="brand-wordmark">UniWorkSL</span>
      </Link>
      <div className="sign-in-intro">
        <p className="eyebrow">TASK POSTER WORKSPACE</p>
        <h1>Welcome back</h1>
        <p>Sign in with Google to manage your tasks and connect with students.</p>
      </div>
      <div className="sign-in-clerk"><SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" appearance={{ elements: {
        rootBox: { width: "100%" },
        cardBox: { width: "100%", boxShadow: "none" },
        card: { background: "transparent", border: "none", boxShadow: "none", padding: 0 },
        header: { display: "none" },
      } }} /></div>
      <Link href="/" className="sign-in-back"><ArrowLeft size={15} aria-hidden="true" /> Back to UniWorkSL</Link>
    </div>
  </main>;
}
