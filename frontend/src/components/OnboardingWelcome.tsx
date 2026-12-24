"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiCheckLine,
  RiEyeLine,
  RiEyeOffLine,
  RiKey2Line,
  RiLeafLine,
  RiLockPasswordLine,
  RiMapPin2Line,
  RiPlantLine,
  RiSeedlingLine,
  RiUser3Line,
  RiUserSmileLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { InputOtp } from "@/components/base/input-otp/input-otp";
import { Select, SelectItem } from "@/components/base/select/select";
import {
  applyWorkspaceSnapshot,
  checkIdentifierAvailable,
  loginFarmerAccount,
  resetPasswordWithPin,
} from "@/lib/auth";
import { useAppStore, type MonitoredBase } from "@/store";
import { cx } from "@/utils/cx";

const KabiMascot = dynamic(() => import("./KabiMascot"), {
  ssr: false,
  loading: () => (
    <div className="relative h-28 w-24">
      <Image src="/kabi-green.svg" alt="Kabi" fill priority className="object-contain p-1" />
    </div>
  ),
});

export type OnboardingSeed = {
  step: 1 | 2 | 3;
  farmerName: string;
  identifier: string;
  password: string;
  pin: string;
  fieldName: string;
  crop?: MonitoredBase["crop"];
  stage: NonNullable<MonitoredBase["stage"]>;
  waterAccess: NonNullable<MonitoredBase["waterAccess"]>;
};

const STAGE_OPTIONS: Record<NonNullable<MonitoredBase["stage"]>, string> = {
  growing: "Growing",
  planning: "Planning to plant",
  "near-harvest": "Near harvest",
  harvested: "Harvested",
  unknown: "Not sure",
};

const WATER_OPTIONS: Record<NonNullable<MonitoredBase["waterAccess"]>, string> = {
  rainfed: "Rainfed",
  irrigated: "Irrigated",
  limited: "Limited water",
  unknown: "Not sure",
};

const CROP_CARDS: Array<{
  id: MonitoredBase["crop"] | "undecided";
  title: string;
  subtitle: string;
}> = [
  { id: "corn", title: "Corn", subtitle: "Mais" },
  { id: "cabbage", title: "Cabbage", subtitle: "Repolyo" },
  { id: "potato", title: "Potato", subtitle: "Patatas" },
  { id: "carrot", title: "Carrot", subtitle: "Karot" },
  { id: "mixed", title: "Mixed crops", subtitle: "Intercropped" },
  { id: "undecided", title: "Other / Not set", subtitle: "Decide later" },
];

export function OnboardingProgressHeader({
  step,
  totalSteps = 4,
  onBack,
  backLabel = "Back",
}: {
  step?: number;
  totalSteps?: number;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <header className="mx-auto flex w-full max-w-[500px] items-center justify-between gap-3 px-4 pt-[max(14px,env(safe-area-inset-top))] pb-2">
      {onBack ? (
        <button
          type="button"
          data-haptic
          onClick={onBack}
          aria-label={backLabel}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-border-button-default bg-background-inner-default text-text-primary transition-colors hover:bg-background-secondary-hover"
        >
          <RiArrowLeftSLine className="size-6" aria-hidden />
        </button>
      ) : (
        <span className="size-11 shrink-0" aria-hidden />
      )}

      {step !== undefined ? (
        <div
          role="progressbar"
          aria-label={`Onboarding step ${step} of ${totalSteps}`}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={step}
          className="grid w-full max-w-[200px] grid-cols-4 gap-1.5"
        >
          {Array.from({ length: totalSteps }, (_, idx) => {
            const reached = idx + 1 <= step;
            return (
              <span
                key={idx}
                className={cx(
                  "h-1.5 rounded-full transition-colors duration-300",
                  reached ? "bg-[var(--kabaw-green)]" : "bg-border-button-default",
                )}
              />
            );
          })}
        </div>
      ) : (
        <span className="flex-1" />
      )}

      <span className="size-11 shrink-0" aria-hidden />
    </header>
  );
}

function KabiBadge({ mode }: { mode: "thinking" | "proud" | "welcome" }) {
  return (
    <div className="mx-auto flex size-[72px] items-center justify-center overflow-hidden rounded-[22px] border border-border-button-default bg-background-inner-default shadow-[0_10px_28px_rgba(0,0,0,0.24)] ring-1 ring-[var(--kabaw-green)]/20">
      <KabiMascot mode={mode} headOnly label="Kabi" className="size-16" />
    </div>
  );
}

export default function OnboardingWelcome({
  initialSeed,
  onSeedChange,
  onContinueToMap,
}: {
  initialSeed: OnboardingSeed;
  onSeedChange: (seed: OnboardingSeed) => void;
  onContinueToMap: (seed: OnboardingSeed) => void;
}) {
  const setToastMessage = useAppStore((s) => s.setToastMessage);

  const [view, setView] = useState<"onboarding" | "signin" | "reset">("onboarding");
  const [step, setStep] = useState<1 | 2 | 3>(initialSeed.step);

  // Onboarding state
  const [farmerName, setFarmerName] = useState(initialSeed.farmerName);
  const [identifier, setIdentifier] = useState(initialSeed.identifier);
  const [password, setPassword] = useState(initialSeed.password);
  const [pin, setPin] = useState(initialSeed.pin);
  const [fieldName, setFieldName] = useState(initialSeed.fieldName);
  const [crop, setCrop] = useState<MonitoredBase["crop"]>(initialSeed.crop);
  const [stage, setStage] = useState<NonNullable<MonitoredBase["stage"]>>(initialSeed.stage);
  const [waterAccess, setWaterAccess] = useState<NonNullable<MonitoredBase["waterAccess"]>>(
    initialSeed.waterAccess,
  );

  // Visibility & async status
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepError, setStepError] = useState("");
  const [accountTaken, setAccountTaken] = useState(false);

  // Sign-in & 4-digit PIN reset state
  const [authId, setAuthId] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [resetPin, setResetPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const fieldShellClass =
    "h-12 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5";
  const inputTextClass = "text-[16px]";
  const selectTriggerClass =
    "h-12 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5 text-[15px] shadow-none hover:bg-background-secondary-hover";
  const selectPopoverClass =
    "z-[12050] rounded-2xl bg-background-primary-default/98 backdrop-blur-2xl shadow-[0_16px_44px_rgba(0,0,0,0.38)]";

  const snapshotSeed = (nextStep: 1 | 2 | 3): OnboardingSeed => ({
    step: nextStep,
    farmerName: farmerName.trim(),
    identifier: identifier.trim(),
    password,
    pin,
    fieldName: fieldName.trim(),
    crop,
    stage,
    waterAccess,
  });

  const goStep = (nextStep: 1 | 2 | 3) => {
    setStepError("");
    setAccountTaken(false);
    setStep(nextStep);
    onSeedChange(snapshotSeed(nextStep));
  };

  const handleStep1Submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!farmerName.trim()) return;
    goStep(2);
  };

  const handleStep2Submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanId = identifier.trim().toLowerCase();
    if (cleanId.length < 3) {
      setStepError("Enter an email or username with at least 3 characters.");
      return;
    }
    if (password.length < 6) {
      setStepError("Password must be at least 6 characters.");
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setStepError("Enter all 4 digits of your recovery PIN.");
      return;
    }

    setBusy(true);
    setStepError("");
    setAccountTaken(false);
    try {
      const available = await checkIdentifierAvailable(cleanId);
      if (!available) {
        setAccountTaken(true);
        setStepError("An account with this email or username already exists.");
        return;
      }
      goStep(3);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : "Unable to verify account availability.");
    } finally {
      setBusy(false);
    }
  };

  const handleStep3Submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = snapshotSeed(3);
    onSeedChange(next);
    onContinueToMap(next);
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authId.trim() || !authPassword) return;
    setBusy(true);
    setAuthError("");
    try {
      const { account, workspace } = await loginFarmerAccount({
        identifier: authId,
        password: authPassword,
      });
      applyWorkspaceSnapshot(account, workspace);
      setToastMessage({
        type: "success",
        title: `Welcome back, ${account.name}`,
        text: "Your farm workspace is ready.",
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  const handlePinReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authId.trim() || !/^\d{4}$/.test(resetPin) || newPassword.length < 6) return;
    setBusy(true);
    setAuthError("");
    try {
      const { account, workspace } = await resetPasswordWithPin({
        identifier: authId,
        pin: resetPin,
        newPassword,
      });
      applyWorkspaceSnapshot(account, workspace);
      setToastMessage({
        type: "success",
        title: "Password reset complete",
        text: `Signed in as ${account.name}.`,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Incorrect email/username or 4-digit recovery PIN.",
      );
    } finally {
      setBusy(false);
    }
  };

  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((prev) => !prev)}
      aria-label={showPassword ? "Hide password" : "Show password"}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-text-tertiary transition-colors hover:text-text-primary"
    >
      {showPassword ? <RiEyeOffLine className="size-4.5" /> : <RiEyeLine className="size-4.5" />}
    </button>
  );

  // -------------------------------------------------------------------------
  // Sign-In & 4-Digit PIN Password Reset Views
  // -------------------------------------------------------------------------
  if (view === "signin") {
    const canSignIn = authId.trim().length >= 3 && authPassword.length >= 1 && !busy;
    return (
      <div className="flex min-h-dvh w-full flex-col bg-background-full text-text-primary">
        <OnboardingProgressHeader
          onBack={() => {
            setAuthError("");
            setView("onboarding");
          }}
          backLabel="Back to onboarding"
        />

        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-4 pt-2 pb-6">
          <div className="flex flex-col items-center text-center">
            <KabiBadge mode="welcome" />
            <h1 className="mt-4 text-[28px] leading-[1.12] font-bold tracking-[-0.03em] text-text-primary sm:text-[32px]">
              Welcome back
            </h1>
            <p className="mt-1.5 max-w-[34ch] text-[15px] leading-relaxed text-text-secondary">
              Sign in to open your saved fields, local forecasts, and Sentinel-2 readings.
            </p>
          </div>

          <form
            id="kabaw-signin-form"
            onSubmit={handleSignIn}
            className="mt-6 flex flex-col gap-4 rounded-[26px] border border-border-button-default bg-background-inner-default p-4 shadow-card sm:p-5"
          >
            <Input
              label="Email or username"
              placeholder="e.g. juan@farm.ph"
              autoComplete="username"
              value={authId}
              onChange={setAuthId}
              leadingIcon={RiUser3Line}
              fieldClassName={fieldShellClass}
              inputClassName={inputTextClass}
            />

            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={authPassword}
              onChange={setAuthPassword}
              leadingIcon={RiLockPasswordLine}
              trailingAddon={passwordToggle}
              fieldClassName={fieldShellClass}
              inputClassName={inputTextClass}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setResetPin("");
                  setNewPassword("");
                  setView("reset");
                }}
                className="cursor-pointer text-[13px] font-medium text-[var(--kabaw-green)] hover:underline"
              >
                Forgot password? Reset with 4-digit PIN
              </button>
            </div>

            {authError && (
              <p
                role="alert"
                className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] font-medium text-red-400"
              >
                {authError}
              </p>
            )}
          </form>
        </main>

        <footer className="sticky bottom-0 z-10 mx-auto w-full max-w-[460px] bg-gradient-to-t from-background-full via-background-full/95 to-transparent px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          <Button
            type="submit"
            form="kabaw-signin-form"
            variant="primary"
            size="medium"
            trailingIcon={RiArrowRightLine}
            disabled={!canSignIn}
            data-haptic
            className="min-h-[52px] w-full rounded-full! text-[16px] font-semibold"
          >
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </footer>
      </div>
    );
  }

  if (view === "reset") {
    const canReset =
      authId.trim().length >= 3 && /^\d{4}$/.test(resetPin) && newPassword.length >= 6 && !busy;
    return (
      <div className="flex min-h-dvh w-full flex-col bg-background-full text-text-primary">
        <OnboardingProgressHeader
          onBack={() => {
            setAuthError("");
            setView("signin");
          }}
          backLabel="Back to sign in"
        />

        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-4 pt-2 pb-6">
          <div className="flex flex-col items-center text-center">
            <KabiBadge mode="thinking" />
            <h1 className="mt-4 text-[28px] leading-[1.12] font-bold tracking-[-0.03em] text-text-primary sm:text-[32px]">
              Reset password
            </h1>
            <p className="mt-1.5 max-w-[36ch] text-[15px] leading-relaxed text-text-secondary">
              Enter your email or username and the 4-digit recovery PIN you set during onboarding.
            </p>
          </div>

          <form
            id="kabaw-reset-form"
            onSubmit={handlePinReset}
            className="mt-6 flex flex-col gap-4 rounded-[26px] border border-border-button-default bg-background-inner-default p-4 shadow-card sm:p-5"
          >
            <Input
              label="Email or username"
              placeholder="e.g. juan@farm.ph"
              autoComplete="username"
              value={authId}
              onChange={setAuthId}
              leadingIcon={RiUser3Line}
              fieldClassName={fieldShellClass}
              inputClassName={inputTextClass}
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-body-2-medium text-text-primary">4-digit recovery PIN</span>
                <span className="inline-flex items-center gap-1 text-caption-1-regular text-text-tertiary">
                  <RiKey2Line className="size-3.5 text-[var(--kabaw-green)]" aria-hidden />
                  4 digits
                </span>
              </div>
              <InputOtp
                length={4}
                value={resetPin}
                onChange={setResetPin}
                aria-label="4-digit recovery PIN"
                className="justify-center gap-3 py-0.5 [&_input]:size-14 [&_input]:rounded-2xl [&_input]:bg-background-secondary-default"
              />
            </div>

            <Input
              label="New password"
              type={showPassword ? "text" : "password"}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
              leadingIcon={RiLockPasswordLine}
              trailingAddon={passwordToggle}
              fieldClassName={fieldShellClass}
              inputClassName={inputTextClass}
            />

            {authError && (
              <p
                role="alert"
                className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] font-medium text-red-400"
              >
                {authError}
              </p>
            )}
          </form>
        </main>

        <footer className="sticky bottom-0 z-10 mx-auto w-full max-w-[460px] bg-gradient-to-t from-background-full via-background-full/95 to-transparent px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          <Button
            type="submit"
            form="kabaw-reset-form"
            variant="primary"
            size="medium"
            leadingIcon={RiCheckLine}
            disabled={!canReset}
            data-haptic
            className="min-h-[52px] w-full rounded-full! text-[16px] font-semibold"
          >
            {busy ? "Resetting…" : "Reset password & Sign in"}
          </Button>
        </footer>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Mandatory 4-Step iOS Onboarding (Steps 1–3 here; Step 4 is Map Pinning)
  // -------------------------------------------------------------------------
  const step1Valid = farmerName.trim().length >= 1;
  const step2Valid =
    identifier.trim().length >= 3 && password.length >= 6 && /^\d{4}$/.test(pin) && !busy;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background-full text-text-primary">
      <OnboardingProgressHeader
        step={step}
        totalSteps={4}
        onBack={step > 1 ? () => goStep((step - 1) as 1 | 2) : undefined}
        backLabel="Previous step"
      />

      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-4 pt-2 pb-6">
        <AnimatePresence mode="wait" initial={false}>
          {step === 1 && (
            <motion.div
              key="ios-step-1"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col"
            >
              <div className="flex flex-col items-center text-center">
                <div className="flex size-[108px] items-center justify-center rounded-[30px] border border-border-button-default bg-background-inner-default shadow-[0_14px_40px_rgba(0,0,0,0.3)] ring-1 ring-[var(--kabaw-green)]/20">
                  <KabiMascot mode="welcome" label="Kabi" className="h-24 w-24" />
                </div>
                <h1 className="mt-5 text-[28px] leading-[1.12] font-bold tracking-[-0.03em] text-text-primary sm:text-[32px]">
                  Hi, I’m Kabi. What’s your name?
                </h1>
                <p className="mt-2 max-w-[34ch] text-[15px] leading-relaxed text-text-secondary">
                  Let’s personalize your daily farm forecast and Sentinel-2 dashboard.
                </p>
              </div>

              <form
                id="onboarding-step-1"
                onSubmit={handleStep1Submit}
                className="mt-7 rounded-[26px] border border-border-button-default bg-background-inner-default p-4 shadow-card sm:p-5"
              >
                <Input
                  label="Your name"
                  placeholder="e.g. Juan"
                  autoComplete="given-name"
                  maxLength={60}
                  autoFocus
                  value={farmerName}
                  onChange={setFarmerName}
                  leadingIcon={RiUserSmileLine}
                  fieldClassName={fieldShellClass}
                  inputClassName={inputTextClass}
                />
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="ios-step-2"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col"
            >
              <div className="flex flex-col items-center text-center">
                <KabiBadge mode="thinking" />
                <h1 className="mt-4 text-[26px] leading-[1.14] font-bold tracking-[-0.03em] text-text-primary sm:text-[30px]">
                  Create your account, {farmerName.trim()}
                </h1>
                <p className="mt-1.5 max-w-[38ch] text-[15px] leading-relaxed text-text-secondary">
                  Set a password and a 4-digit recovery PIN so you can reset your password anytime.
                </p>
              </div>

              <form
                id="onboarding-step-2"
                onSubmit={handleStep2Submit}
                className="mt-5 flex flex-col gap-4 rounded-[26px] border border-border-button-default bg-background-inner-default p-4 shadow-card sm:p-5"
              >
                <Input
                  label="Email or username"
                  placeholder="e.g. juan@farm.ph or juan_bukidnon"
                  autoComplete="username"
                  maxLength={120}
                  value={identifier}
                  onChange={(val) => {
                    setIdentifier(val);
                    if (stepError) setStepError("");
                    if (accountTaken) setAccountTaken(false);
                  }}
                  leadingIcon={RiUser3Line}
                  fieldClassName={fieldShellClass}
                  inputClassName={inputTextClass}
                />

                <Input
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  maxLength={128}
                  value={password}
                  onChange={(val) => {
                    setPassword(val);
                    if (stepError) setStepError("");
                  }}
                  leadingIcon={RiLockPasswordLine}
                  trailingAddon={passwordToggle}
                  hint="Minimum 6 characters."
                  fieldClassName={fieldShellClass}
                  inputClassName={inputTextClass}
                />

                <div className="flex flex-col gap-2 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body-2-medium text-text-primary">
                      4-digit recovery PIN
                    </span>
                    <span className="inline-flex items-center gap-1 text-caption-1-regular text-text-tertiary">
                      <RiKey2Line className="size-3.5 text-[var(--kabaw-green)]" aria-hidden />
                      For password reset
                    </span>
                  </div>
                  <InputOtp
                    length={4}
                    value={pin}
                    onChange={(val) => {
                      setPin(val);
                      if (stepError) setStepError("");
                    }}
                    aria-label="4-digit password recovery PIN"
                    className="justify-center gap-3 py-0.5 [&_input]:size-14 [&_input]:rounded-2xl [&_input]:bg-background-secondary-default"
                  />
                </div>

                {stepError && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] font-medium text-red-400"
                  >
                    <span>{stepError}</span>
                    {accountTaken && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthId(identifier.trim());
                          setAuthError("");
                          setView("signin");
                        }}
                        className="cursor-pointer font-semibold text-[var(--kabaw-green)] underline"
                      >
                        Sign in instead
                      </button>
                    )}
                  </div>
                )}
              </form>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="ios-step-3"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col"
            >
              <div className="flex flex-col items-center text-center">
                <KabiBadge mode="proud" />
                <h1 className="mt-4 text-[26px] leading-[1.14] font-bold tracking-[-0.03em] text-text-primary sm:text-[30px]">
                  What are you growing?
                </h1>
                <p className="mt-1.5 max-w-[38ch] text-[15px] leading-relaxed text-text-secondary">
                  Name your first field and pick its crop details before pinning it on the map.
                </p>
              </div>

              <form
                id="onboarding-step-3"
                onSubmit={handleStep3Submit}
                className="mt-5 flex flex-col gap-4 rounded-[26px] border border-border-button-default bg-background-inner-default p-4 shadow-card sm:p-5"
              >
                <Input
                  label="Field name"
                  placeholder={`e.g. ${farmerName.trim() || "Miarayon"} Corn Field`}
                  maxLength={60}
                  value={fieldName}
                  onChange={setFieldName}
                  leadingIcon={RiMapPin2Line}
                  fieldClassName={fieldShellClass}
                  inputClassName={inputTextClass}
                />

                <div className="flex flex-col gap-2">
                  <span className="text-body-2-medium text-text-primary">Primary crop</span>
                  <div
                    role="radiogroup"
                    aria-label="Primary crop"
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                  >
                    {CROP_CARDS.map((item) => {
                      const isUndecided = item.id === "undecided";
                      const selected = isUndecided ? crop === undefined : crop === item.id;
                      const Icon =
                        item.id === "corn" || item.id === "mixed"
                          ? RiPlantLine
                          : item.id === "cabbage"
                            ? RiLeafLine
                            : RiSeedlingLine;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          data-haptic
                          onClick={() =>
                            setCrop(isUndecided ? undefined : (item.id as MonitoredBase["crop"]))
                          }
                          className={cx(
                            "flex min-h-[58px] cursor-pointer flex-col items-start justify-center rounded-2xl border px-3 py-2 text-left transition-colors",
                            selected
                              ? "border-[var(--kabaw-green)] bg-status-lime-background text-[var(--kabaw-green)]"
                              : "border-border-button-default bg-background-secondary-default text-text-primary hover:bg-background-secondary-hover",
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-1.5">
                            <span className="truncate text-[14px] font-semibold">{item.title}</span>
                            <Icon
                              className={cx(
                                "size-4 shrink-0",
                                selected ? "text-[var(--kabaw-green)]" : "text-text-tertiary",
                              )}
                              aria-hidden
                            />
                          </div>
                          <span
                            className={cx(
                              "truncate text-[12px]",
                              selected ? "text-[var(--kabaw-green)]/85" : "text-text-tertiary",
                            )}
                          >
                            {item.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* BoardUI Select Dropdowns (zero native HTML <select>) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Growth stage"
                    selectedKey={stage}
                    onSelectionChange={(key) => {
                      if (key) setStage(String(key) as NonNullable<MonitoredBase["stage"]>);
                    }}
                    triggerClassName={selectTriggerClass}
                    popoverClassName={selectPopoverClass}
                  >
                    {Object.entries(STAGE_OPTIONS).map(([id, label]) => (
                      <SelectItem key={id} id={id}>
                        {label}
                      </SelectItem>
                    ))}
                  </Select>

                  <Select
                    label="Water supply"
                    selectedKey={waterAccess}
                    onSelectionChange={(key) => {
                      if (key)
                        setWaterAccess(String(key) as NonNullable<MonitoredBase["waterAccess"]>);
                    }}
                    triggerClassName={selectTriggerClass}
                    popoverClassName={selectPopoverClass}
                  >
                    {Object.entries(WATER_OPTIONS).map(([id, label]) => (
                      <SelectItem key={id} id={id}>
                        {label}
                      </SelectItem>
                    ))}
                  </Select>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom-Anchored Full-Width Pill CTA */}
      <footer className="sticky bottom-0 z-10 mx-auto flex w-full max-w-[480px] flex-col items-center gap-3 bg-gradient-to-t from-background-full via-background-full/95 to-transparent px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
        {step === 1 && (
          <>
            <Button
              type="submit"
              form="onboarding-step-1"
              variant="primary"
              size="medium"
              trailingIcon={RiArrowRightLine}
              disabled={!step1Valid}
              data-haptic
              className="min-h-[52px] w-full rounded-full! text-[16px] font-semibold"
            >
              Continue
            </Button>
            <button
              type="button"
              onClick={() => {
                setAuthError("");
                setView("signin");
              }}
              className="cursor-pointer py-1 text-[14px] font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              Already have an account?{" "}
              <span className="font-semibold text-[var(--kabaw-green)]">Sign in</span>
            </button>
          </>
        )}

        {step === 2 && (
          <Button
            type="submit"
            form="onboarding-step-2"
            variant="primary"
            size="medium"
            trailingIcon={RiArrowRightLine}
            disabled={!step2Valid}
            data-haptic
            className="min-h-[52px] w-full rounded-full! text-[16px] font-semibold"
          >
            {busy ? "Checking…" : "Continue"}
          </Button>
        )}

        {step === 3 && (
          <Button
            type="submit"
            form="onboarding-step-3"
            variant="primary"
            size="medium"
            trailingIcon={RiArrowRightLine}
            data-haptic
            className="min-h-[52px] w-full rounded-full! text-[16px] font-semibold"
          >
            Continue to map
          </Button>
        )}
      </footer>
    </div>
  );
}
