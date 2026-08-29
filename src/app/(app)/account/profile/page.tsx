import { requireSession } from "@/lib/guard";
import { getEmployee } from "@/lib/queries";
import ProfileAvatarForm from "./profile-avatar-form";

export default async function ProfilePage() {
  const session = await requireSession();
  const me = await getEmployee(session.id);

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 512, margin: "0 auto" }}>
      <div>
        <h1 className="text-2xl font-semibold">My Profile</h1>
        <p className="text-slate-500 text-sm mt-1">Update the photo shown next to your name across the app.</p>
      </div>

      <div className="card">
        <ProfileAvatarForm name={session.name} currentAvatarUrl={me?.avatarUrl ?? null} />
      </div>
    </div>
  );
}
