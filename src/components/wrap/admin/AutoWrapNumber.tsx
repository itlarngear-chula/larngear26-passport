/** Says that a slide's number comes from the database, not from this page. */
export function AutoBadge() {
  return (
    <span className="rounded-full border border-[var(--admin-success-border)] bg-[var(--admin-success-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-success)]">
      ปรับแบบ Auto
    </span>
  );
}

/** A Wrap number the Admin can see but not edit. */
export function AutoWrapNumber({
  label,
  source,
  value,
}: {
  label: string;
  /** Where the number comes from. */
  source: string;
  value: number | null;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-[var(--admin-ink-secondary)]">
        {label}
      </span>
      <input
        type="text"
        disabled
        value={
          value === null ? "ยังไม่มีข้อมูล" : value.toLocaleString("en-US")
        }
        className="text-body w-44 cursor-not-allowed rounded-lg border border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-surface-subtle)] px-3 py-1.5 font-semibold text-[var(--admin-ink)]"
      />
      <span className="text-xs text-[var(--admin-ink-muted)]">
        {value === null ? "สไลด์นี้จะไม่แสดงจนกว่าจะมีข้อมูล" : source}
      </span>
    </label>
  );
}
