alter table public.admins
    add column student_id text unique,
    add constraint admins_student_id_format
        check (student_id ~ '^[0-9]{1,32}$');
