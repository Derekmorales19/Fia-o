import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/authClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PersonPlus as UserPlus, Envelope as Mail, Lock, ArrowRepeat as Loader2 } from "react-bootstrap-icons";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import AuthLayout from "@/components/AuthLayout";
import OAuthOptions from "@/components/OAuthOptions";
import { toast } from "@/components/ui/use-toast";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useLanguage } from "@/contexts/LanguageContext";
import { withBase } from "@/lib/withBase";

import PasswordInput from "@/components/PasswordInput";
import { IS_NATIVE } from "@/native/useIsNative";
export default function Register() {
    const { t, language } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOAuthLoading] = useState(null);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const result = await base44.auth.register({ email, password });
      if (result?.needsVerification === false) {
     window.location.href = withBase(safeReturnTo());
        return;
      }
      setShowOtp(true);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setLoading(true);
    try {
      await base44.auth.verifyOtp({ email, otpCode });
      // verifyOtp() ya establece la sesión de Supabase.
      window.location.href = withBase(safeReturnTo());
    } catch (err) {
      setError(err.message || "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    try {
      await base44.auth.resendOtp(email);
      toast({
        title: t("Code sent"),
        description: t("Check your email for the new code."),
      });
    } catch (err) {
      setError(err.message || "Failed to resend code");
    }
  };

  const handleOAuth = async (provider) => {
    setError("");
    setOAuthLoading(provider);
    const names = { google: "Google", apple: "Apple", facebook: "Facebook", azure: "Microsoft" };
    try {
      await base44.auth.loginWithProvider(provider, safeReturnTo());
    } catch (err) {
      const message = String(err?.message || "");
      if (/unsupported provider|provider.*(not enabled|disabled)/i.test(message)) {
        const name = names[provider] || provider;
        setError(language === "es"
          ? "El acceso con " + name + " aún no está habilitado. Actívalo en Supabase, en Authentication > Sign In / Providers."
          : "Sign-in with " + name + " is not enabled yet. Enable it in Supabase under Authentication > Sign In / Providers.");
      } else {
        setError(message || (language === "es" ? "No se pudo iniciar el acceso. Inténtalo de nuevo." : "Could not start sign-in. Try again."));
      }
    } finally {
      setOAuthLoading(null);
    }
  };

  if (showOtp) {
    return (
      <AuthLayout
        icon={Mail}
        title={t("Verify your email")}
        subtitle={t(`We sent a code to ${email}`)}
      >
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {t(error)}
          </div>
        )}
        <div className="flex justify-center mb-6">
          <InputOTP
            maxLength={6}
            value={otpCode}
            onChange={setOtpCode}
            autoFocus
            autoComplete="one-time-code"
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button
          className="w-full h-12 font-medium"
          onClick={handleVerify}
          disabled={loading || otpCode.length < 6}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("Verifying...")}
            </>
          ) : (
            t("Verify")
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground mt-4">
          {t("Didn't receive the code?")}{" "}
          <button onClick={handleResend} className="text-primary font-medium hover:underline">
            {t("Resend")}
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title={t("Create your account")}
      subtitle={t("Sign up to get started")}
      footer={
        <>
          {t("Already have an account?")}{" "}
          <Link
            to={"/login" + (safeReturnTo() !== "/dashboard" ? "?returnTo=" + encodeURIComponent(safeReturnTo()) : "")}
            className="text-primary font-medium hover:underline"
          >
            {t("Log in")}
          </Link>
        </>
      }
    >
      <OAuthOptions onSelect={handleOAuth} loadingProvider={oauthLoading || (loading ? "email" : null)} />

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">{language === "es" ? "o con tu correo" : "or with email"}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {t(error)}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t("Email")}</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus={!IS_NATIVE}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("Password")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <PasswordInput
              id="password"
              
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{t("Confirm Password")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <PasswordInput
              id="confirm"
              
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading || Boolean(oauthLoading)}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("Creating account...")}
            </>
          ) : (
            t("Create account")
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
