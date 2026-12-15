"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { Heart, X } from "lucide-react";
import {
  describeAuthError,
  logInWithEmail,
  logInWithGoogle,
  normalizeNigerianPhone,
  saveContactNumbers,
  saveDeliveryAddress,
  saveNearestBusStop,
  saveState,
  sendPasswordReset,
  signUpWithEmail,
} from "@/lib/firebase/account";
import { useAccountStore, type AuthView } from "@/lib/store/account-store";
import { NIGERIAN_STATES } from "@/lib/constants/nigeria-states";
import { EMPTY_ABOUT_YOU, aboutYouPartError } from "@/lib/registration/about-you";
import { AboutYouFields, type AboutYouDraft } from "@/components/ui/AboutYouFields";
import { Stepper, StepNav } from "@/components/ui/Stepper";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";

const TITLES: Record<AuthView, string> = {
  login: "Log in to save your likes",
  signup: "Create your account",
  reset: "Reset your password",
  phone: "One more step",
};

const SIGNUP_STEPS = [{ title: "Name" }, { title: "Contact" }, { title: "Delivery" }, { title: "Password" }];
const LAST_SIGNUP_STEP = SIGNUP_STEPS.length - 1;

export function AuthModal() {
  const open = useAccountStore((s) => s.authOpen);
  const view = useAccountStore((s) => s.authView);
  const user = useAccountStore((s) => s.user);
  const closeAuth = useAccountStore((s) => s.closeAuth);
  const openAuth = useAccountStore((s) => s.openAuth);
  const finishSignIn = useAccountStore((s) => s.finishSignIn);
  const signupEmail = useAccountStore((s) => s.signupEmail);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-label={TITLES[view]}
    >
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#ECE8E1] bg-surface p-7 shadow-xl">
        <button
          type="button"
          onClick={closeAuth}
          aria-label="Close"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full text-[#6E6A63] hover:bg-[#F7F5F2]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 fill-red-600 text-red-600" />
          <h2 className="font-sans text-lg font-extrabold text-[#111111]">{TITLES[view]}</h2>
        </div>

        {view === "login" && (
          <LoginView
            onSuccess={finishSignIn}
            onSignup={() => openAuth("signup")}
            onReset={() => openAuth("reset")}
          />
        )}
        {view === "signup" && (
          <SignupView
            initialEmail={signupEmail}
            onSuccess={(newUser) => finishSignIn(newUser, { welcome: true })}
            onLogin={() => openAuth("login")}
          />
        )}
        {view === "reset" && <ResetView onBack={() => openAuth("login")} />}
        {view === "phone" && user && (
          <PhoneView
            uid={user.uid}
            onSaved={() => {
              void finishSignIn(user);
              closeAuth();
            }}
          />
        )}
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
      {message}
    </p>
  );
}

function GoogleButton({ onSuccess, disabled }: { onSuccess: (user: User) => Promise<void>; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setBusy(true);
    try {
      const user = await logInWithGoogle();
      await onSuccess(user);
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy || disabled}
        className="mt-5 flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#DED9D0] bg-white text-xs font-semibold text-[#111111] transition hover:border-[#111111] disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.6 4-5.5 4-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
        </svg>
        {busy ? "Connecting…" : "Continue with Google"}
      </button>
      <ErrorBox message={error} />
    </>
  );
}

function Divider() {
  return (
    <div className="mt-5 flex items-center gap-3 text-[10px] font-semibold tracking-wider text-[#9E9990] uppercase">
      <span className="h-px flex-1 bg-[#ECE8E1]" />
      or
      <span className="h-px flex-1 bg-[#ECE8E1]" />
    </div>
  );
}

/** Dropdown of the 36 states and the FCT. Used at sign-up and when a customer has no state yet. */
export function StateSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <select
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={inputClass}
    >
      <option value="">Select your state</option>
      {NIGERIAN_STATES.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-xs font-semibold text-[#111111]">
      {label}
      {children}
    </label>
  );
}

function LoginView({
  onSuccess,
  onSignup,
  onReset,
}: {
  onSuccess: (user: User) => Promise<void>;
  onSignup: () => void;
  onReset: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await logInWithEmail(email, password);
      await onSuccess(user);
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <Field label="Email">
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="text-right">
          <button type="button" onClick={onReset} className="text-xs font-semibold text-[#111111] hover:underline">
            Forgot password?
          </button>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60"
        >
          {busy ? "Logging in…" : "Log In"}
        </button>
        <ErrorBox message={error} />
      </form>

      <Divider />
      <GoogleButton onSuccess={onSuccess} disabled={busy} />

      <p className="mt-6 text-center text-xs text-[#6E6A63]">
        New here?{" "}
        <button type="button" onClick={onSignup} className="font-semibold text-[#111111] hover:underline">
          Create an account
        </button>
      </p>
    </>
  );
}

/** Two-step sign-up: 1 About you (name, phone, WhatsApp, email) → 2 Delivery & password. */
function SignupView({
  initialEmail,
  onSuccess,
  onLogin,
}: {
  onSuccess: (user: User) => Promise<void>;
  onLogin: () => void;
  initialEmail: string;
}) {
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<AboutYouDraft>({ ...EMPTY_ABOUT_YOU, email: initialEmail, sameAsPhone: true });
  const [state, setState] = useState("");
  const [address, setAddress] = useState("");
  const [busStop, setBusStop] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Each step checks only its own fields, then moves on. The last step creates the account. */
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (step === 0 || step === 1) {
      const problem = aboutYouPartError(about, step === 0 ? "identity" : "contact");
      if (problem) {
        setError(problem);
        return;
      }
    }
    if (step === 2) {
      if (!state) {
        setError("Choose the state you live in.");
        return;
      }
      if (address.trim().length < 5) {
        setError("Enter your delivery address with a landmark.");
        return;
      }
      if (busStop.trim().length < 3) {
        setError("Enter the nearest bus stop to your address.");
        return;
      }
    }
    if (step < LAST_SIGNUP_STEP) {
      setStep(step + 1);
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    void create();
  }

  async function create() {
    const phone = normalizeNigerianPhone(about.phone);
    const whatsapp = normalizeNigerianPhone(about.sameAsPhone ? about.phone : about.whatsappNumber);
    if (!phone) {
      setStep(0);
      setError("Enter a valid Nigerian phone number, e.g. 08012345678.");
      return;
    }
    if (!whatsapp) {
      setStep(0);
      setError("Enter a valid WhatsApp number, e.g. 08012345678.");
      return;
    }
    if (!state) {
      setError("Choose the state you live in.");
      return;
    }
    if (address.trim().length < 5) {
      setError("Enter your delivery address with a landmark.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      const user = await signUpWithEmail({
        name: about.name,
        email: about.email,
        phone,
        whatsapp,
        state,
        address,
        nearestBusStop: busStop,
        password,
      });
      await onSuccess(user);
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-5">
        <Stepper steps={SIGNUP_STEPS} current={step} />
      </div>
      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {step === 0 && <AboutYouFields value={about} onChange={setAbout} part="identity" />}
        {step === 1 && <AboutYouFields value={about} onChange={setAbout} part="contact" />}

        {step === 2 && (
          <div className="space-y-5">
            <Field label="State">
              <StateSelect value={state} onChange={setState} />
            </Field>
            <Field label="Delivery address (street and landmark)">
              <input
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 14 Chime Avenue, near the petrol station"
                className={inputClass}
              />
              <span className="mt-1 block text-[11px] text-[#6E6A63]">We pre-fill this at checkout. You can change it for any order.</span>
            </Field>
            <Field label="Nearest bus stop">
              <input
                type="text"
                value={busStop}
                onChange={(e) => setBusStop(e.target.value)}
                placeholder="e.g. Chime Avenue bus stop"
                className={inputClass}
              />
            </Field>
          </div>
        )}

        {step === 3 && (
          <Field label="Password (at least 6 characters)">
            <input
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </Field>
        )}

        <ErrorBox message={error} />
        <StepNav
          onBack={step > 0 ? () => { setError(null); setStep(step - 1); } : undefined}
          nextLabel={step === LAST_SIGNUP_STEP ? "Create Account" : "Next"}
          busy={busy}
        />
      </form>

      <p className="mt-6 text-center text-xs text-[#6E6A63]">
        Already have an account?{" "}
        <button type="button" onClick={onLogin} className="font-semibold text-[#111111] hover:underline">
          Log in
        </button>
      </p>
    </>
  );
}

function ResetView({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-5 space-y-4">
        <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          If an account exists for {email}, a reset link is on its way. Check your inbox and spam folder.
        </p>
        <button type="button" onClick={onBack} className="text-xs font-semibold text-[#111111] hover:underline">
          Back to log in
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <p className="text-xs text-[#6E6A63]">Enter your email and we will send you a link to reset your password.</p>
      <Field label="Email">
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send Reset Link"}
      </button>
      <ErrorBox message={error} />
      <button type="button" onClick={onBack} className="text-xs font-semibold text-[#111111] hover:underline">
        Back to log in
      </button>
    </form>
  );
}

/** Shown once after Google sign-in when the account has no phone, WhatsApp, state or address yet. */
function PhoneView({ uid, onSaved }: { uid: string; onSaved: () => void }) {
  const [phone, setPhone] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [state, setState] = useState("");
  const [address, setAddress] = useState("");
  const [busStop, setBusStop] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const normalized = normalizeNigerianPhone(phone);
    if (!normalized) {
      setError("Enter a valid Nigerian phone number, e.g. 08012345678.");
      return;
    }
    const normalizedWhatsapp = sameAsPhone ? normalized : normalizeNigerianPhone(whatsapp);
    if (!normalizedWhatsapp) {
      setError("Enter a valid WhatsApp number, e.g. 08012345678.");
      return;
    }
    if (!state) {
      setError("Choose the state you live in.");
      return;
    }
    if (address.trim().length < 5) {
      setError("Enter your delivery address with a landmark.");
      return;
    }
    if (busStop.trim().length < 3) {
      setError("Enter the nearest bus stop to your address.");
      return;
    }
    setBusy(true);
    try {
      await saveContactNumbers(uid, normalized, normalizedWhatsapp);
      await saveState(uid, state);
      await saveDeliveryAddress(uid, address);
      await saveNearestBusStop(uid, busStop);
      onSaved();
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <p className="text-xs text-[#6E6A63]">
        Add your phone and WhatsApp numbers so we can reach you about your orders.
      </p>
      <Field label="Phone number">
        <input
          type="tel"
          autoComplete="tel"
          required
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (sameAsPhone) setWhatsapp(e.target.value);
          }}
          placeholder="08012345678"
          className={inputClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs text-[#4D4942]">
        <input
          type="checkbox"
          checked={sameAsPhone}
          onChange={(e) => setSameAsPhone(e.target.checked)}
          className="h-4 w-4 accent-[#111111]"
        />
        My WhatsApp number is the same as my phone
      </label>
      {!sameAsPhone && (
        <Field label="WhatsApp number">
          <input
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="08012345678"
            className={inputClass}
          />
        </Field>
      )}
      <Field label="State">
        <StateSelect value={state} onChange={setState} />
      </Field>
      <Field label="Delivery address (street and landmark)">
        <input
          type="text"
          autoComplete="street-address"
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="e.g. 14 Chime Avenue, near the petrol station"
          className={inputClass}
        />
      </Field>
      <Field label="Nearest bus stop">
        <input
          type="text"
          value={busStop}
          onChange={(e) => setBusStop(e.target.value)}
          placeholder="e.g. Chime Avenue bus stop"
          className={inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save Details"}
      </button>
      <ErrorBox message={error} />
    </form>
  );
}
