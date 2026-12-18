/**
 * Short department names for the badge next to the LG ID. To change a word,
 * edit it here only.
 */
import {
  UNKNOWN_DEPARTMENT_LABEL,
  isDepartment,
  type Department,
} from "@/config/departments";

const SHORT_NAMES: Readonly<Record<Department, string>> = {
  "วิศวกรรมคอมพิวเตอร์ (CP&CEDT)": "CP&CEDT",
  "วิศวกรรมนิวเคลียร์ (NE)": "NE",
  "วิศวกรรมเคมี (Che&ChPE)": "Che&ChPE",
  "วิศวกรรมเครื่องกลและยานยนต์ (ME&AE)": "ME&AE",
  "วิศวกรรมไฟฟ้า (EE)": "EE",
  "วิศวกรรมโยธา (CE)": "CE",
  "วิศวกรรมโลหการ (Metal)": "Metal",
  "วิศวกรรมสำรวจ (SV)": "SV",
  "วิศวกรรมสิ่งแวดล้อมและความยั่งยืน (Envi)": "Envi",
  "วิศวกรรมปิโตรเลียม (PE)": "PE",
  "วิศวกรรมทรัพยากรธรณี (GE)": "GE",
  "วิศวกรรมอุตสาหการ (IE)": "IE",
  "Nano (ISE)": "Nano",
  "ICE (ISE)": "ICE",
  "Semi (ISE)": "Semi",
  "ADME (ISE)": "ADME",
  "Aero (ISE)": "Aero",
  "ROBOT (ISE)": "ROBOT",
  กำลังค้นหาตัวเอง: "กำลังค้นหาตัวเอง",
};

/**
 * The text for a saved department. An Admin can save a name that is not in
 * the list, which is shown as it is.
 */
export function departmentBadge(department: string | null): string {
  if (department === null) return UNKNOWN_DEPARTMENT_LABEL;
  return isDepartment(department) ? SHORT_NAMES[department] : department;
}
