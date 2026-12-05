import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/authClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BoxArrowInRight as LogIn, Envelope as Mail, Lock, ArrowRepeat as Loader2 } from "react-bootstrap-icons";
import AuthLayout from "@/components/AuthLayout";
import OAuthOptions from "@/components/OAuthOptions";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useLanguage } from "@/contexts/LanguageContext";
import { withBase } from "@/lib/withBase";
import { IS_NATIVE } from "@/native/useIsNative";
import PasswordInput from "@/components/PasswordInput";

export default function Login() {
    const { t, language } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOAuthLoading] = useState(null);
  // Post-login destination (e.g. the MCP OAuth consent page sends users here
  // with returnTo so the grant flow can resume). Same-origin paths only.
  const returnTo = safeReturnTo();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await base44.auth.loginViaEmailPassword(email, password);
    window.location.href = withBase(returnTo);
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider) => {
    setError("");
    setOAuthLoading(provider);
    const names = { google: "Google", apple: "Apple", facebook: "Facebook", azure: "Microsoft" };
    try {
      await base44.auth.loginWithProvider(provider, returnTo);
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

  return (
    <AuthLayout
      icon={LogIn}
      title={t("Welcome back")}
      subtitle={t("Log in to your account")}
      footer={
        <>
          {t("Don't have an account?")}{" "}
          <Link
            to={"/register" + (returnTo !== "/dashboard" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
            className="text-primary font-medium hover:underline"
          >
            {t("Create one")}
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
              inputMode="email"
              autoCapitalize="none"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("Password")}</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              {t("Forgot password?")}
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <PasswordInput
              id="password"
              
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading || Boolean(oauthLoading)}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("Logging in...")}
            </>
          ) : (
            t("Log in")
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
