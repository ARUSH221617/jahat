import { AchievementsTable } from "./achievements-table";

export const dynamic = "force-dynamic";

export default function AdminAchievementsPage() {
  return (
    <div className="p-4 md:p-6 font-sans" dir="rtl">
      <AchievementsTable />
    </div>
  );
}
