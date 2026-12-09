import { createPageMetadata } from "@/lib/metadata";
import { UpdatesManage } from "@/components/sections/updates/UpdatesManage";
import { UPDATES_MANAGE } from "@/content/updatesManage";

export const metadata = {
  ...createPageMetadata({ title: UPDATES_MANAGE.title, description: UPDATES_MANAGE.description, path: "/updates/manage" }),
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function UpdatesManagePage() {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const endpoint = project && /^[a-z][a-z0-9-]{4,61}[a-z0-9]$/.test(project)
    ? `https://asia-south1-${project}.cloudfunctions.net/manageUpdates` : "";
  return <UpdatesManage endpoint={endpoint} />;
}
