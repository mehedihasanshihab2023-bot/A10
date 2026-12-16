import { Appointment } from "@/models/Appointment";
import type { MonthlyPoint } from "@/types";

export function lastMonthKeys(count = 6): { key: string; label: string }[] {
  const keys: { key: string; label: string }[] = [];
  const base = new Date();
  base.setDate(1);
  base.setHours(0, 0, 0, 0);
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    keys.push({
      key,
      label: d.toLocaleDateString("en-US", { month: "short" }),
    });
  }
  return keys;
}

export function mergeMonthly(
  rows: { month: string; appointments?: number; revenue?: number }[],
  count = 6
): MonthlyPoint[] {
  const keys = lastMonthKeys(count);
  const map = new Map(rows.map((r) => [String(r.month), r]));
  return keys.map(({ key, label }) => ({
    month: key,
    label,
    appointments: Number(map.get(key)?.appointments ?? 0),
    revenue: Number(map.get(key)?.revenue ?? 0),
  }));
}

/** Attach denormalised appointment info to payment documents for lists & audits. */
export async function attachAppointmentInfo(payments: any[]): Promise<any[]> {
  if (!payments.length) return [];
  const ids = payments.map((p) => p.appointment);
  const appointments = await Appointment.find({ _id: { $in: ids } })
    .select("doctorName patientName department date startTime endTime mode status fee")
    .lean<any[]>();
  const map = new Map(appointments.map((a) => [String(a._id), a]));
  return payments.map((p) => {
    const a = map.get(String(p.appointment));
    return {
      ...p,
      appointmentInfo: a
        ? {
            doctorName: a.doctorName,
            patientName: a.patientName,
            department: a.department,
            date: a.date,
            startTime: a.startTime,
            endTime: a.endTime,
            mode: a.mode,
            status: a.status,
          }
        : undefined,
    };
  });
}
