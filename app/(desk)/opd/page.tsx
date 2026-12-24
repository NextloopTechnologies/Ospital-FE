import { redirect } from "next/navigation";

// Appointments is the only OPD screen so far.
export default function Opd() {
  redirect("/opd/appointments");
}
