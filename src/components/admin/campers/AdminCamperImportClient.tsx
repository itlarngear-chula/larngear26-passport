"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Download,
  FileSpreadsheet,
  Info,
  Upload,
  Users,
} from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminButton, AdminPageHeader } from "@/components/admin/ui";
import {
  useAdminImportBatch,
  useAdminImportCommit,
  useAdminImportPreview,
} from "@/hooks/useAdminCampers";
import { useNotify } from "@/hooks/useNotify";
import {
  AdminApiError,
  getAdminErrorMessage,
  translateImportRowError,
  type AdminImportCommitResponse,
  type AdminImportPreviewResponse,
} from "@/types/admin";
import {
  buildImportErrorReportCsv,
  inspectCsvClientMeta,
  MAX_CSV_ROWS,
  validateCsvFileMeta,
  type ParsedCsvClientMeta,
} from "./camper-admin-helpers";

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: ReadonlyArray<{ step: WizardStep; label: string }> = [
  { step: 1, label: "อัปโหลดไฟล์" },
  { step: 2, label: "ตรวจคอลัมน์" },
  { step: 3, label: "ตรวจผล (ยังไม่บันทึก)" },
  { step: 4, label: "ผลลัพธ์" },
];

const SAMPLE_CSV_TEMPLATE =
  "\uFEFFlg_id,first_name,last_name,nickname,house\r\nLG26-0001,สมชาย,ใจดี,ชาย,บ้าน 1\r\nLG26-0002,สมหญิง,ใจงาม,หญิง,บ้าน 2\r\n";

export function AdminCamperImportClient() {
  const notify = useNotify();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewMutation = useAdminImportPreview();
  const commitMutation = useAdminImportCommit();

  const [step, setStep] = useState<WizardStep>(1);
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [csvMeta, setCsvMeta] = useState<ParsedCsvClientMeta | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [previewResult, setPreviewResult] =
    useState<AdminImportPreviewResponse | null>(null);
  const [commitResult, setCommitResult] =
    useState<AdminImportCommitResponse | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const batchDetailQuery = useAdminImportBatch(
    step === 3 && previewResult && previewResult.summary.invalid === 0
      ? previewResult.batchId
      : null,
  );

  const resetWizard = () => {
    setStep(1);
    setFileName("");
    setCsvText("");
    setCsvMeta(null);
    setFileError(null);
    setUpdateExisting(false);
    setPreviewResult(null);
    setCommitResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "lg26-campers-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const loadFile = async (file: File) => {
    const metaErr = validateCsvFileMeta({ name: file.name, size: file.size });
    if (metaErr) {
      setFileError(metaErr);
      return;
    }
    try {
      const text = await file.text();
      const parsed = inspectCsvClientMeta(text);
      if (parsed.headers.length === 0) {
        setFileError("ไม่พบหัวคอลัมน์ในไฟล์ CSV กรุณาตรวจสอบไฟล์");
        return;
      }
      setFileError(null);
      setFileName(file.name);
      setCsvText(text);
      setCsvMeta(parsed);
      setPreviewResult(null);
      setStep(2);
    } catch {
      setFileError("ไม่สามารถอ่านไฟล์ได้ กรุณาตรวจสอบว่าเป็นไฟล์ UTF-8 CSV");
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void loadFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const handleRunPreview = async () => {
    if (!csvText || !fileName) return;
    try {
      const res = await previewMutation.mutateAsync({
        csvText,
        options: { fileName, updateExisting },
      });
      setPreviewResult(res);
      setStep(3);
      if (res.summary.invalid > 0) {
        notify.warning(`พบปัญหา ${res.summary.invalid} แถว`, {
          description: "กรุณาแก้ไขไฟล์แล้วอัปโหลดตรวจสอบใหม่อีกครั้ง",
        });
      }
    } catch (error) {
      notify.error("ตรวจสอบไฟล์ไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  const handleDownloadErrors = () => {
    const errors = previewResult?.summary.errors ?? [];
    if (errors.length === 0) return;
    const csv = buildImportErrorReportCsv(errors);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `import-errors-${fileName || "report.csv"}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify.success("ดาวน์โหลดรายงานแถวที่มีปัญหาแล้ว");
  };

  const handleCommit = async () => {
    if (!previewResult || previewResult.summary.invalid > 0) return;
    try {
      const res = await commitMutation.mutateAsync(previewResult.batchId);
      setCommitResult(res);
      setStep(4);
      const importedCount = res.summary.created + res.summary.updated;
      notify.success(`นำเข้าผู้เข้าค่ายเรียบร้อยแล้ว ${importedCount} คน`);
    } catch (error) {
      if (
        error instanceof AdminApiError &&
        error.code === "IMPORT_PREVIEW_STALE"
      ) {
        notify.warning("ข้อมูลในระบบเปลี่ยนไประหว่างรอตรวจสอบ", {
          description: "กรุณากดตรวจสอบไฟล์ใหม่อีกครั้งก่อนยืนยัน",
        });
        setStep(2);
        return;
      }
      notify.error("นำเข้าข้อมูลไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  const summary = previewResult?.summary;
  const requiresNewPreview =
    batchDetailQuery.data?.review?.requiresNewPreview === true;
  const totalWillWrite =
    (summary?.created ?? 0) + (summary?.updated ?? 0);

  return (
    <AdminPermissionGate permission="campers.import">
      <div className="space-y-6">
        <AdminPageHeader
          title="นำเข้าผู้เข้าค่ายจาก CSV"
          subtitle={
            fileName
              ? `${fileName}${csvMeta ? ` · ${csvMeta.rowCount.toLocaleString()} แถว · ไม่เกิน ${MAX_CSV_ROWS.toLocaleString()} แถวต่อไฟล์` : ""}`
              : `รองรับไฟล์ UTF-8 CSV สูงสุด 1 MB และไม่เกิน ${MAX_CSV_ROWS.toLocaleString()} แถวต่อไฟล์`
          }
          actions={
            step < 4 ? (
              <Link
                href="/admin/campers"
                className="inline-flex h-10 items-center rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-4 text-sm font-semibold text-[var(--admin-ink)] hover:bg-[var(--admin-surface-subtle)]"
              >
                ยกเลิก
              </Link>
            ) : null
          }
        />

        {/* 4-Step Progress Stepper */}
        <ol
          aria-label="ขั้นตอนการนำเข้าไฟล์ CSV"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-5 py-4"
        >
          {STEP_LABELS.map((item, idx) => {
            const isDone = step > item.step || step === 4;
            const isCurrent = step === item.step && step < 4;
            return (
              <li
                key={item.step}
                aria-current={isCurrent ? "step" : undefined}
                className="flex flex-1 items-center gap-2.5"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isDone || isCurrent
                      ? "bg-[var(--admin-primary)] text-[var(--admin-primary-ink)]"
                      : "bg-[var(--admin-surface-hover)] text-[var(--admin-ink-muted)]"
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    item.step
                  )}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isDone || isCurrent
                      ? "text-[var(--admin-ink)]"
                      : "text-[var(--admin-ink-faint)]"
                  }`}
                >
                  {item.label}
                </span>
                {idx < STEP_LABELS.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className={`hidden h-0.5 flex-1 rounded sm:block ${
                      step > item.step
                        ? "bg-[var(--admin-primary)]"
                        : "bg-[var(--admin-border)]"
                    }`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>

        {/* STEP 1: Upload */}
        {step === 1 ? (
          <section className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
                isDragging
                  ? "border-[var(--admin-primary)] bg-[var(--admin-primary-soft)]"
                  : "border-[var(--admin-border-strong)] bg-[var(--admin-surface-subtle)]"
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]"
              >
                <FileSpreadsheet className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-base font-bold text-[var(--admin-ink)]">
                ลากไฟล์ CSV มาวางที่นี่ หรือเลือกจากเครื่อง
              </h2>
              <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                คอลัมน์ที่รองรับ: <code className="font-mono">lg_id</code>{" "}
                (จำเป็น), <code className="font-mono">first_name</code>,{" "}
                <code className="font-mono">last_name</code>,{" "}
                <code className="font-mono">nickname</code>,{" "}
                <code className="font-mono">house</code>
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="sr-only"
                id="admin-csv-file-input"
              />

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <AdminButton
                  variant="primary"
                  leftIcon={<Upload className="h-4 w-4" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  เลือกไฟล์ CSV
                </AdminButton>
                <AdminButton
                  variant="secondary"
                  leftIcon={<Download className="h-4 w-4" />}
                  onClick={handleDownloadTemplate}
                >
                  ดาวน์โหลดไฟล์ตัวอย่าง
                </AdminButton>
              </div>

              {fileError ? (
                <p
                  role="alert"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--admin-danger)]"
                >
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{fileError}</span>
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* STEP 2: Column Check & Options */}
        {step === 2 && csvMeta ? (
          <section className="space-y-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--admin-ink)]">
                  ตรวจคอลัมน์ของไฟล์ {fileName}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--admin-ink-muted)]">
                  พบทั้งหมด {csvMeta.rowCount.toLocaleString()} แถวข้อมูล
                </p>
              </div>
              <AdminButton variant="secondary" size="sm" onClick={resetWizard}>
                เปลี่ยนไฟล์
              </AdminButton>
            </div>

            <div className="flex flex-wrap gap-2">
              {csvMeta.headers.map((header) => (
                <span
                  key={header}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                    header === "lg_id"
                      ? "border-[var(--admin-success-border)] bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
                      : "border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-[var(--admin-ink)]"
                  }`}
                >
                  {header}
                </span>
              ))}
            </div>

            {!csvMeta.hasLgId ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--admin-danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  ไม่พบคอลัมน์ <code className="font-mono">lg_id</code>{" "}
                  กรุณาเพิ่มคอลัมน์นี้แล้วอัปโหลดไฟล์ใหม่
                </span>
              </div>
            ) : null}

            {csvMeta.exceedsRowLimit ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--admin-danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  ไฟล์มีมากกว่า {MAX_CSV_ROWS.toLocaleString()} แถว กรุณาแบ่งไฟล์ก่อนอัปโหลด
                </span>
              </div>
            ) : null}

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-4 py-3 text-sm">
              <input
                type="checkbox"
                checked={updateExisting}
                onChange={(e) => setUpdateExisting(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--admin-border-strong)] accent-[var(--admin-primary)]"
              />
              <span>
                <strong className="font-semibold text-[var(--admin-ink)]">
                  อัปเดตข้อมูลคนที่มีอยู่แล้ว
                </strong>{" "}
                <span className="text-xs text-[var(--admin-ink-muted)]">
                  (ปิดไว้เป็นค่าเริ่มต้น ระบบไม่ลบใครออกจากไฟล์นี้)
                </span>
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--admin-border-subtle)] pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs text-[var(--admin-ink-muted)]">
                <Info className="h-4 w-4" aria-hidden="true" />
                <span>ยังไม่มีข้อมูลถูกบันทึกจนกว่าจะกดยืนยันในขั้นถัดไป</span>
              </p>
              <AdminButton
                variant="primary"
                disabled={
                  !csvMeta.hasLgId ||
                  csvMeta.exceedsRowLimit ||
                  csvMeta.rowCount === 0 ||
                  previewMutation.isPending
                }
                onClick={() => void handleRunPreview()}
              >
                {previewMutation.isPending
                  ? "กำลังตรวจสอบไฟล์…"
                  : "ตรวจสอบผล (Dry-run)"}
              </AdminButton>
            </div>
          </section>
        ) : null}

        {/* STEP 3: Dry-run Preview & Confirmation (matches Image #5) */}
        {step === 3 && summary ? (
          <section className="space-y-4">
            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-[var(--admin-border)] border-t-4 border-t-[var(--admin-success)] bg-[var(--admin-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
                  เพิ่มใหม่
                </p>
                <p className="mt-1 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {summary.created.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                  จะสร้างบัญชีใหม่
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--admin-border)] border-t-4 border-t-[var(--admin-primary)] bg-[var(--admin-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
                  มีข้อมูลเปลี่ยน
                </p>
                <p className="mt-1 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {summary.updated.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                  {summary.updateExisting
                    ? "จะอัปเดตตามไฟล์"
                    : "ไม่ได้เปิดโหมดอัปเดต"}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--admin-border)] border-t-4 border-t-[var(--admin-ink-faint)] bg-[var(--admin-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
                  ไม่เปลี่ยน
                </p>
                <p className="mt-1 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {summary.unchanged.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                  ข้าม ไม่มีอะไรต่าง
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--admin-border)] border-t-4 border-t-[var(--admin-danger)] bg-[var(--admin-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
                  มีปัญหา
                </p>
                <p className="mt-1 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {summary.invalid.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                  ต้องแก้ก่อนยืนยันนำเข้า
                </p>
              </div>
            </div>

            {requiresNewPreview ? (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] px-4 py-3 text-xs font-semibold text-[var(--admin-warning)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  ข้อมูลผู้เข้าค่ายในระบบเปลี่ยนแปลงหลังการตรวจสอบ
                  กรุณากดอัปโหลดและตรวจสอบไฟล์ใหม่อีกครั้ง
                </span>
              </div>
            ) : null}

            {/* Row-Level Errors Table */}
            {summary.errors.length > 0 ? (
              <div className="overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-border-subtle)] px-5 py-3.5">
                  <h2 className="text-sm font-bold text-[var(--admin-ink)]">
                    แถวที่มีปัญหา {summary.errors.length.toLocaleString()} แถว
                  </h2>
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={handleDownloadErrors}
                  >
                    ดาวน์โหลดรายงาน
                  </AdminButton>
                </div>

                <div className="max-h-80 overflow-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[var(--admin-border-subtle)] bg-[var(--admin-surface-subtle)] text-left text-xs font-semibold text-[var(--admin-ink-muted)]">
                        <th className="px-5 py-2.5">แถว</th>
                        <th className="px-5 py-2.5">คอลัมน์</th>
                        <th className="px-5 py-2.5">ปัญหา</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border-subtle)]">
                      {summary.errors.map((err, idx) => (
                        <tr key={`${err.row}-${err.field}-${idx}`}>
                          <td className="px-5 py-3 font-mono text-xs text-[var(--admin-ink-muted)]">
                            {err.row}
                          </td>
                          <td className="px-5 py-3">
                            <code className="rounded bg-[var(--admin-surface-hover)] px-2 py-0.5 font-mono text-xs text-[var(--admin-ink)]">
                              {err.field}
                            </code>
                          </td>
                          <td className="px-5 py-3 text-xs font-medium text-[var(--admin-danger)]">
                            {translateImportRowError(err)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {/* Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-5 py-4">
              <p className="inline-flex items-center gap-1.5 text-xs text-[var(--admin-ink-muted)]">
                <Info className="h-4 w-4" aria-hidden="true" />
                <span>ยังไม่มีข้อมูลถูกบันทึก จนกว่าจะกดยืนยัน</span>
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <AdminButton
                  variant="secondary"
                  leftIcon={<Upload className="h-4 w-4" />}
                  onClick={resetWizard}
                >
                  อัปโหลดไฟล์ใหม่
                </AdminButton>
                <AdminButton
                  variant="primary"
                  leftIcon={<Check className="h-4 w-4" />}
                  disabled={
                    summary.invalid > 0 ||
                    requiresNewPreview ||
                    totalWillWrite === 0 ||
                    commitMutation.isPending
                  }
                  onClick={() => void handleCommit()}
                >
                  {commitMutation.isPending
                    ? "กำลังนำเข้า…"
                    : `ยืนยันนำเข้า ${totalWillWrite.toLocaleString()} คน`}
                </AdminButton>
              </div>
            </div>
          </section>
        ) : null}

        {/* STEP 4: Result Summary (matches Image #4) */}
        {step === 4 && commitResult ? (
          <section className="flex flex-col items-center justify-center rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-6 py-16 text-center">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
            >
              <Check className="h-7 w-7" />
            </span>

            <h2 className="mt-5 text-xl font-extrabold text-[var(--admin-ink)]">
              นำเข้าเสร็จแล้ว{" "}
              {(
                commitResult.summary.created + commitResult.summary.updated
              ).toLocaleString()}{" "}
              คน
            </h2>

            <p className="mt-2 text-xs text-[var(--admin-ink-muted)]">
              เพิ่มใหม่ {commitResult.summary.created.toLocaleString()} คน ·
              อัปเดต {commitResult.summary.updated.toLocaleString()} คน ·
              ไม่เปลี่ยน {commitResult.summary.unchanged.toLocaleString()} แถว ·
              บันทึกใน Audit log แล้ว
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <AdminButton variant="secondary" onClick={resetWizard}>
                นำเข้าไฟล์อื่นเพิ่ม
              </AdminButton>
              <Link
                href="/admin/campers"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--admin-primary)] px-5 text-sm font-semibold text-[var(--admin-primary-ink)] transition hover:bg-[var(--admin-primary-hover)]"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>ไปที่รายชื่อผู้เข้าค่าย</span>
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </AdminPermissionGate>
  );
}
