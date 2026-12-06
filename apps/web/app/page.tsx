import { redirect } from "next/navigation";

import { getHomePathForRole } from "@tonala/ui";

import { getServerSession } from "@/lib/session-server";

/**
 * Puerta de entrada: quien ya trabaja aquí va a su panel; sin sesión, al login.
 */
export default async function HomePage() {
  const session = await getServerSession();

  if (session.isLoggedIn) {
    redirect(getHomePathForRole(session.roleKey));
  }

  redirect("/login");
}
