import { redirect } from "next/navigation";

export default function LegacyCartPage(): never {
  redirect("/carts");
}
