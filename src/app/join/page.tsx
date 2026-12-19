"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, KeyRound, Loader2, QrCode } from "lucide-react";
import { AccountFrame } from "../../components/auth/AccountFrame";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";

function inviteToken(value: string) {
  try {
    const path = value.startsWith("/") ? value : new URL(value).pathname;
    return path.match(/^\/join\/([^/?#]{1,64})\/?(?:[?#].*)?$/)?.[1];
  } catch {
    return undefined;
  }
}

export default function JoinPage() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function findProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const input = value.trim();
    const token = inviteToken(input);
    if (token) {
      router.push(`/join/${token}`);
      return;
    }
    if (!/^[A-Z]{1,3}-\d{8}$/i.test(input)) {
      setError("Enter a property code like SBH-47293810 or paste the invite link from your owner.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/join/by-code?code=${encodeURIComponent(input.toUpperCase())}`);
      const result = await response.json();
      if (!response.ok || !result.token) {
        setError(result.error ?? "Property not found. Please check the code.");
        return;
      }
      router.push(`/join/${encodeURIComponent(result.token)}`);
    } catch {
      setError("Could not find your property. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AccountFrame mode="tenant">
      <div className="account-heading">
        <h1>Join a property</h1>
        <p>Find your property to create your tenant account.</p>
      </div>
      <form onSubmit={findProperty} className="account-form" noValidate>
        <div className="account-field">
          <Label htmlFor="code-input">Property code or invite link</Label>
          <div className="account-input">
            <KeyRound aria-hidden="true" />
            <Input id="code-input" placeholder="SBH-47293810 or paste a link" value={value}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} required
              aria-invalid={!!error} aria-describedby={error ? "invite-error" : undefined}
              onChange={(event) => { setValue(event.target.value); setError(""); }} />
          </div>
          {error && <p role="alert" className="field-error" id="invite-error">{error}</p>}
        </div>
        <Button className="account-submit" type="submit" disabled={loading}>
          {loading ? <><Loader2 className="animate-spin" /> Finding property…</> : <>Find property <ArrowRight /></>}
        </Button>
      </form>
      <div className="mt-6 flex gap-3 rounded-xl bg-muted/70 p-4 text-[13px] leading-relaxed text-muted-foreground">
        <QrCode className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>Ask your property owner for a code or invite link. You can also scan the property’s QR code with your phone.</p>
      </div>
      <p className="account-footer">Already registered? <Link href="/login">Sign in</Link></p>
      <p className="account-footer !mt-1">Manage a property? <Link href="/register">Join as owner</Link></p>
    </AccountFrame>
  );
}
