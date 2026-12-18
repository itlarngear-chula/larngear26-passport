"use client";

import { ChevronLeft } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { DEPARTMENT_OPTIONS, departmentLabel } from "@/config/departments";
import { useCompleteOnboarding, useProfile } from "@/hooks/useProfile";
import { toProfileFormErrors } from "@/lib/api/camper";
import { cn } from "@/lib/cn";
import { PROFILE_LIMITS, type CamperProfileResponse } from "@/types/camper";
import {
  SETUP_STEPS,
  draftStorageKey,
  firstInvalidStep,
  initialSetupState,
  isSetupField,
  localizeFieldError,
  parseDraft,
  stepForErrors,
  toOnboardingInput,
  validateStep,
  type SetupFieldErrors,
  type SetupStep,
  type SetupValues,
} from "./setup-form";

const STEP_COPY: Record<SetupStep, { title: string; description: string }> = {
  name: {
    title: "ตั้งชื่อที่จะแสดง",
    description: "ชื่อนี้จะแสดงให้เพื่อนในบ้านเห็น",
  },
  department: {
    title: "ภาคที่อยากเข้า",
    description: "ยังไม่แน่ใจก็เลือก “ยังไม่ทราบ” ได้",
  },
  review: {
    title: "ตรวจสอบข้อมูล",
    description: "ตรวจสอบให้เรียบร้อยก่อนเริ่มใช้งานพาสปอร์ต",
  },
};

function readDraft(camperId: string) {
  try {
    return parseDraft(localStorage.getItem(draftStorageKey(camperId)));
  } catch {
    return null; // Storage blocked (e.g. private mode): start fresh.
  }
}

function writeDraft(camperId: string, value: unknown) {
  try {
    const key = draftStorageKey(camperId);
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Resume is best effort.
  }
}

/** /setup: the first-time setup steps. OnboardingGate loads the profile. */
export function SetupFlow() {
  const { data } = useProfile();
  if (!data) return null;
  return <SetupSteps data={data} />;
}

function SetupSteps({ data }: { data: CamperProfileResponse }) {
  const camperId = data.profile.id;
  const [initial] = useState(() =>
    initialSetupState(data.profile, readDraft(camperId)),
  );
  const [step, setStep] = useState<SetupStep>(initial.step);
  const [values, setValues] = useState<SetupValues>(initial.values);
  const [errors, setErrors] = useState<SetupFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const complete = useCompleteOnboarding();
  // Pending, or done and waiting for OnboardingGate to leave /setup.
  const busy = complete.isPending || complete.isSuccess;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);
  const stepIndex = SETUP_STEPS.indexOf(step);

  // Resume: keep the draft in step with what's on screen.
  useEffect(() => {
    if (!complete.isSuccess) writeDraft(camperId, { step, values });
  }, [camperId, step, values, complete.isSuccess]);

  // New step: move focus to its heading so screen readers announce it.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  function update<K extends keyof SetupValues>(key: K, value: SetupValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function goTo(next: SetupStep) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  async function submit() {
    // Should not happen from the UI, but a resumed draft could be stale.
    const invalid = firstInvalidStep(values);
    if (invalid) {
      setErrors(validateStep(invalid, values));
      return goTo(invalid);
    }

    try {
      await complete.mutateAsync(toOnboardingInput(values));
      writeDraft(camperId, null);
      toast.success("ตั้งค่าโปรไฟล์เรียบร้อย ยินดีต้อนรับ!");
      // OnboardingGate sees onboardingCompleted and leaves /setup.
    } catch (err) {
      const result = toProfileFormErrors(err);
      const fieldErrors: SetupFieldErrors = {};
      // An error on a field this flow has no input for goes above the button.
      let otherError: string | null = null;
      for (const [field, message] of Object.entries(result.fieldErrors)) {
        if (!message) continue;
        if (isSetupField(field))
          fieldErrors[field] = localizeFieldError(field, message);
        else otherError ??= message;
      }
      setErrors(fieldErrors);
      setFormError(result.formError ?? otherError);
      const target = stepForErrors(fieldErrors);
      if (target) goTo(target);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    if (busy) return;

    if (step === "review") return void submit();

    const stepErrors = validateStep(step, values);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      // Focus the invalid input so its message is read out.
      const field = Object.keys(stepErrors)[0];
      document.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
      return;
    }
    goTo(SETUP_STEPS[stepIndex + 1]);
  }

  const copy = STEP_COPY[step];

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={busy}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-6 pb-16 md:flex-none md:py-16"
    >
      <div className="flex items-center gap-2">
        <IconButton
          label="ย้อนกลับ"
          icon={<ChevronLeft />}
          onClick={() => {
            setFormError(null);
            goTo(SETUP_STEPS[stepIndex - 1]);
          }}
          disabled={busy}
          // Keep the header height on step 1, where there is no back.
          className={cn(stepIndex === 0 && "invisible")}
        />
        <StepProgress current={stepIndex} />
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-th-h1 text-background-900 outline-none"
        >
          {copy.title}
        </h1>
        <p className="text-body-lg text-background-900/70">
          {copy.description}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4">
        {step === "name" && (
          <TextField
            data-field="displayName"
            label="ชื่อที่จะแสดง"
            placeholder={data.profile.nickname ?? "เช่น น้องลานเกียร์"}
            hint={`ไม่เกิน ${PROFILE_LIMITS.displayNameMax} ตัวอักษร`}
            name="displayName"
            autoComplete="nickname"
            maxLength={PROFILE_LIMITS.displayNameMax}
            autoFocus
            value={values.displayName}
            onChange={(e) => update("displayName", e.target.value)}
            onClear={() => update("displayName", "")}
            error={errors.displayName}
            disabled={busy}
          />
        )}

        {step === "department" && (
          <SelectField
            data-field="department"
            label="ภาคที่อยากเข้า"
            placeholder="เลือกภาค"
            name="department"
            options={DEPARTMENT_OPTIONS}
            autoFocus
            value={values.department}
            onChange={(e) =>
              update("department", e.target.value as SetupValues["department"])
            }
            error={errors.department}
            disabled={busy}
          />
        )}

        {step === "review" && (
          <Review
            values={values}
            houseName={data.house?.name ?? null}
            onEdit={goTo}
            disabled={busy}
          />
        )}

        {formError && (
          <p role="alert" className="text-body-sm text-status-error">
            {formError}
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={busy}
        className="mt-auto w-full md:mt-10"
        variant={step === "review" ? "ctaNavy" : "navy"}
      >
        {step !== "review"
          ? "ถัดไป"
          : busy
            ? "กำลังบันทึก…"
            : "ยืนยันและเริ่มใช้งาน"}
      </Button>
    </form>
  );
}

function StepProgress({ current }: { current: number }) {
  const total = SETUP_STEPS.length;
  return (
    <div className="flex flex-1 flex-col gap-1">
      <p className="text-caption text-background-900/70">
        ขั้นตอนที่ {current + 1} จาก {total}
      </p>
      <div aria-hidden className="flex gap-1.5">
        {SETUP_STEPS.map((s, i) => (
          <span
            key={s}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              i <= current ? "bg-neon-navy" : "bg-plain-sky/60",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function Review({
  values,
  houseName,
  onEdit,
  disabled,
}: {
  values: SetupValues;
  houseName: string | null;
  onEdit: (step: SetupStep) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {houseName && (
        <p className="bg-house-soft text-house-on-soft text-caption self-start rounded-full px-3 py-1">
          บ้าน {houseName}
        </p>
      )}

      <dl className="bg-base-white border-plain-sky divide-plain-sky flex flex-col divide-y rounded-lg border">
        <ReviewRow
          label="ชื่อที่จะแสดง"
          onEdit={() => onEdit("name")}
          disabled={disabled}
        >
          {values.displayName.trim()}
        </ReviewRow>
        <ReviewRow
          label="ภาคที่อยากเข้า"
          onEdit={() => onEdit("department")}
          disabled={disabled}
        >
          {values.department === "" ? "—" : departmentLabel(values.department)}
        </ReviewRow>
      </dl>
    </div>
  );
}

function ReviewRow({
  label,
  children,
  onEdit,
  disabled,
}: {
  label: string;
  children: ReactNode;
  onEdit: () => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <dt className="text-caption text-background-900/60">{label}</dt>
        <dd className="text-input text-base-black break-words">{children}</dd>
      </div>
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        aria-label={`แก้ไข${label}`}
        className="text-button text-neon-blue focus-visible:outline-neon-cyan shrink-0 rounded px-2 py-1 underline-offset-2 hover:underline focus-visible:outline-2 disabled:opacity-50"
      >
        แก้ไข
      </button>
    </div>
  );
}
