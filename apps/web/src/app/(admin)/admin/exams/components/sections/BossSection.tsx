"use client";

import { Swords } from "lucide-react";
import { FormSection } from "../FormSection";
import { BossRoster, RandomBossSwitch } from "../BossRoster";
import type { PredefinedBossType } from "../exam-form.types";
import type { ExamFormApi } from "../use-exam-form";

export function BossSection({ form }: { form: ExamFormApi }) {
  const { values, setField } = form;

  return (
    <FormSection
      icon={<Swords />}
      title="نبرد غول"
      description="غولی که دانش‌آموز در پایان آزمون با آن مبارزه می‌کند."
    >
      <div className="space-y-4">
        <RandomBossSwitch
          checked={values.isRandomBoss}
          onCheckedChange={(checked) => {
            setField("isRandomBoss", checked);
            if (checked) setField("bossType", null);
          }}
        />
        {!values.isRandomBoss ? (
          <BossRoster
            value={values.bossType}
            onChange={(bossType: PredefinedBossType) => setField("bossType", bossType)}
          />
        ) : null}
      </div>
    </FormSection>
  );
}
