import { getFreshSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await getFreshSession();
  redirect(session ? "/dashboard" : "/login");
}
