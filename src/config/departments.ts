/**
 * Departments a camper can pick as the one they want to study (UXUI-02).
 * The setup flow and the profile page share this list.
 *
 * The API stores `campers.department` as free text (max 100 characters).
 * "ยังไม่ทราบ" is a choice in the dropdown but is stored as null, so only
 * real departments appear in the data.
 */

export const DEPARTMENTS = [
  "วิศวกรรมคอมพิวเตอร์ (CP)",
  "วิศวกรรมคอมพิวเตอร์และเทคโนโลยีดิจิทัล (CEDT)",
  "วิศวกรรมนิวเคลียร์",
  "วิศวกรรมเคมี",
  "วิศวกรรมเครื่องกล",
  "วิศวกรรมไฟฟ้า",
  "วิศวกรรมโยธา",
  "วิศวกรรมโลหการ",
  "วิศวกรรมสำรวจ",
  "วิศวกรรมสิ่งแวดล้อมและความยั่งยืน",
  "วิศวกรรมเหมืองแร่และปิโตรเลียม",
  "วิศวกรรมแหล่งน้ำ",
  "วิศวกรรมอุตสาหการ",
  "หลักสูตรวิศวกรรมนานาชาติ (ISE)",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

/** The dropdown value for "ยังไม่ทราบ". Never sent to the API. */
export const UNKNOWN_DEPARTMENT = "unknown";
export const UNKNOWN_DEPARTMENT_LABEL = "ยังไม่ทราบ";

/** A dropdown choice: "ยังไม่ทราบ" or a department. */
export type DepartmentChoice = typeof UNKNOWN_DEPARTMENT | Department;

/** All 15 dropdown options, "ยังไม่ทราบ" first. */
export const DEPARTMENT_OPTIONS: ReadonlyArray<{
  value: DepartmentChoice;
  label: string;
}> = [
  { value: UNKNOWN_DEPARTMENT, label: UNKNOWN_DEPARTMENT_LABEL },
  ...DEPARTMENTS.map((d) => ({ value: d, label: d })),
];

/** A real department from the list (what the API may store). */
export function isDepartment(value: unknown): value is Department {
  return (
    typeof value === "string" &&
    (DEPARTMENTS as ReadonlyArray<string>).includes(value)
  );
}

export function isDepartmentChoice(value: unknown): value is DepartmentChoice {
  return value === UNKNOWN_DEPARTMENT || isDepartment(value);
}

/** What the API stores for a choice: null for "ยังไม่ทราบ". */
export function departmentForApi(choice: DepartmentChoice): Department | null {
  return choice === UNKNOWN_DEPARTMENT ? null : choice;
}

/** The label to show for a choice. */
export function departmentLabel(choice: DepartmentChoice): string {
  return choice === UNKNOWN_DEPARTMENT ? UNKNOWN_DEPARTMENT_LABEL : choice;
}
