export type GearNotice = {
  type: "loading" | "success" | "error";
  message: string;
};
const digits = new Intl.NumberFormat("en-US");
export const formatGear = (amount: number) => digits.format(amount);
export const formatDelta = (amount: number) =>
  amount > 0 ? "+" + formatGear(amount) : formatGear(amount);

export const gearSection =
  "min-w-0 space-y-4 rounded-2xl border border-[#ddd3ef] bg-[#fffcf4] p-4 text-[#252446] shadow-[0_12px_30px_#090e244d] sm:p-5 lg:p-6";
export const gearButton =
  "rounded-lg border border-[#9787bd] bg-[#f4ebff] px-4 py-2 text-sm font-semibold text-[#34265c] enabled:hover:bg-[#eadefa] disabled:opacity-55";
export const gearInput =
  "w-full min-w-0 rounded-lg border border-[#bcafd7] bg-[#fffdf8] px-3 py-2 text-[#252446]";
export const gearTable =
  "w-full text-left text-sm [&_td]:border-b [&_td]:border-[#eae0f2] [&_td]:px-2 [&_td]:py-2.5 sm:[&_td]:px-3 [&_th]:bg-[#eee6fa] [&_th]:px-2 [&_th]:py-2.5 sm:[&_th]:px-3 [&_th]:text-[#38275f] [&_tr:hover_td]:bg-[#f7f1fa]";
