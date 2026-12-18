import "@/styles/admin-theme.css";

export { AdminButton, type AdminButtonProps, type AdminButtonSize, type AdminButtonVariant } from "./AdminButton";
export {
  AdminDataTable,
  type AdminDataTableProps,
  type AdminSortDirection,
  type AdminTableColumn,
  type AdminTableCursorPagination,
  type AdminTableLoadMorePagination,
  type AdminTablePagePagination,
  type AdminTablePagination,
  type AdminTableSortState,
} from "./AdminDataTable";
export { AdminPageHeader, type AdminPageHeaderProps } from "./AdminPageHeader";
export {
  ConfirmDialog,
  type ConfirmDialogConsequence,
  type ConfirmDialogProps,
  type ConfirmDialogReasonField,
} from "./ConfirmDialog";
export { EmptyState, type EmptyStateProps } from "./EmptyState";
export { ErrorState, type ErrorStateProps } from "./ErrorState";
export {
  UnsavedChangesGuard,
  type UnsavedChangesGuardProps,
} from "./UnsavedChangesGuard";
export {
  DEFAULT_TOAST_DURATION_MS,
  getVisiblePageNumbers,
  isTypedConfirmationMatch,
  resolveToastDurationMs,
  toNotifyPayload,
  validateDialogReason,
  type AdminToastAction,
  type AdminToastInput,
  type AdminToastVariant,
  type LegacyAdminNotice,
} from "./admin-ui-helpers";
