import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { AchievementForm } from "../../AchievementForm";

export const dynamic = "force-dynamic";

interface EditAchievementPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAchievementPage({
  params,
}: EditAchievementPageProps) {
  const { id } = await params;

  const achievement = await db.achievement.findUnique({ where: { id } });

  if (!achievement) {
    notFound();
  }

  return (
    <div className="p-4 md:p-6" dir="rtl">
      <AchievementForm
        isEditing
        initialData={{
          id: achievement.id,
          code: achievement.code,
          title: achievement.title,
          description: achievement.description,
          icon: achievement.icon,
          color: achievement.color,
          xpReward: achievement.xpReward,
          gemsReward: achievement.gemsReward,
          conditionType: achievement.conditionType,
          conditionValue: achievement.conditionValue,
          isActive: achievement.isActive,
          order: achievement.order,
        }}
      />
    </div>
  );
}
