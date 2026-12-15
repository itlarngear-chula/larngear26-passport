# Admin schema (IT-182)

The Admin schema extends the identity tables with camper deactivation, an audit log, and CSV import batches.

## Admin role

| Column        | Type   | Nullable | Access                                                                                     |
| ------------- | ------ | -------- | ------------------------------------------------------------------------------------------ |
| `admins.role` | `text` | No       | The existing Admin provisioning script sets the role. The authentication service reads it. |

D1 maps the existing `staff` role to Admin and `super_admin` to Super Admin. The database rejects other role values and defaults to `staff`. IT-183 owns the server-side permission checks for these actions.

| Action                                         | Admin (`staff`) | Super Admin (`super_admin`) |
| ---------------------------------------------- | --------------- | --------------------------- |
| View the dashboard and search campers          | Yes             | Yes                         |
| Edit permitted camper fields and house details | Yes             | Yes                         |
| Deactivate or reactivate campers               |                 | Yes                         |
| Preview a CSV import                           | Yes             | Yes                         |
| Commit a CSV import                            |                 | Yes                         |
| View the audit log                             |                 | Yes                         |

## Camper deactivation

| Column                        | Type          | Nullable | Access                                                                                                                        |
| ----------------------------- | ------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `campers.deactivated_at`      | `timestamptz` | Yes      | Admin camper management writes it. Camper authentication, session checks, and features that require an active camper read it. |
| `campers.deactivated_by`      | `uuid`        | Yes      | Admin camper management reads and writes it. References `admins.id` and is cleared if that Admin is deleted.                  |
| `campers.deactivation_reason` | `text`        | Yes      | Admin camper management reads and writes the optional reason.                                                                 |

A non-null `deactivated_at` marks a camper as inactive. Features that require an active camper must honor this field, including requests made with an existing session. Reactivation clears all three deactivation fields. IT-184 implements the management flow and session revocation. An index on `deactivated_at` supports status filters.

## Audit log

Only Super Admins read audit entries through the Admin API. The server appends audit rows with its service role. Audit reads use a service-only function that rechecks the acting Admin’s current role. The service role has no direct read, update, delete, or truncate grant on the audit table.

| Column        | Type          | Nullable | Access and purpose                                                                                                                                |
| ------------- | ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | `uuid`        | No       | Database-generated entry identifier. Admin API reads it.                                                                                          |
| `admin_id`    | `uuid`        | No       | Server writes the acting Admin's `admins.id`. Admin API reads it.                                                                                 |
| `action`      | `text`        | No       | Server writes the action. Admin API reads it.                                                                                                     |
| `entity_type` | `text`        | No       | Server writes the kind of entity affected. Admin API reads it.                                                                                    |
| `entity_id`   | `uuid`        | No       | Server writes the affected Camper, house, or batch ID. Admin API reads it.                                                                        |
| `meta`        | `jsonb`       | No       | Server writes an object with permitted before and after values for changed fields. Admin API reads it. Exclude sensitive values and raw CSV rows. |
| `created_at`  | `timestamptz` | No       | Database defaults to the insertion timestamp. Admin API reads it.                                                                                 |

Log camper edits, deactivation and reactivation, CSV imports, and house edits. Indexes support newest-first listing and lookups by entity type and ID. Foreign keys retain the actor reference and require an explicit retention decision before deleting an Admin with audit or import records.

## CSV import batches

The Admin API allows both roles to preview a batch and only Super Admins to commit it. The preview uses LG ID to match campers and reports new, updated, unchanged, and invalid rows.

| Column         | Type          | Nullable | Access and purpose                                                                                                              |
| -------------- | ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | No       | Database-generated batch identifier. Admin API reads it.                                                                        |
| `admin_id`     | `uuid`        | No       | Server records the Admin that created the batch. Admin API reads it.                                                            |
| `file_name`    | `text`        | No       | Server stores the uploaded filename. Admin API reads it.                                                                        |
| `status`       | `text`        | No       | Server reads and writes `previewed`, `committed`, or `failed`. Defaults to `previewed`.                                         |
| `summary`      | `jsonb`       | No       | Server reads and writes a summary object with preview counts and validation results.                                            |
| `rows`         | `jsonb`       | Yes      | Server reads and writes the validated row array while the batch is `previewed`. Clear it when the batch is committed or failed. |
| `created_at`   | `timestamptz` | No       | Database defaults to the creation timestamp. Admin API reads it.                                                                |
| `committed_at` | `timestamptz` | Yes      | Server sets it only when committing the batch. Admin API reads it.                                                              |

IT-184 owns CSV validation and commits. Commit the camper writes, batch status and timestamp, and payload cleanup in one transaction so a retry cannot apply the same batch twice. IT-186 owns RLS policies for the new tables.

## Database access (IT-186)

Admin features use the server-validated session cookie. The database denies direct browser access to audit rows, CSV batches, Admin summary views, and the Camper deactivation fields. The audit RPC accepts the acting ID only from the trusted server and checks for an existing Super Admin before reading. Staff can access their own import batches through the Admin API, while Super Admins can access any batch. The batch service may update only status, summary, staged rows, and the commit timestamp.

RLS protects the two Admin tables and explicit grants protect the service paths. The audit log is append-only for application roles. SQL tests in `tests/rls/admin.sql` cover client denials, Staff and Super Admin audit access, server-side batch transitions, and the dashboard read grant. They run in a transaction that is rolled back.
