import { Achievement, UserAchievement } from '@prisma/client';
export interface UserAchievementMetrics {
    lessonsCompleted: number;
    examsCompleted: number;
    bossesDefeated: number;
    streakDays: number;
    studyMinutes: number;
    perfectScores: number;
    leaderboardRank: number | null;
}
export interface UnlockedAchievementResult {
    achievement: Achievement;
    unlockedAt: Date;
}
export interface AchievementEvaluationResult {
    metrics: UserAchievementMetrics;
    newlyUnlocked: UnlockedAchievementResult[];
    unlockedAchievements: string[];
    totalXpAwarded: number;
    totalGemsAwarded: number;
}
export type UserAchievementWithAchievement = UserAchievement & {
    achievement: Achievement;
};
/**
 * Computes the live learning metrics used by the achievement engine.
 *
 * Study minutes are derived from the accumulated watch time stored on
 * LessonProgress (seconds). Leaderboard rank is an approximate XP ranking
 * across all pet states, which is enough for threshold based badges.
 */
export declare function computeUserAchievementMetrics(userId: string): Promise<UserAchievementMetrics>;
/**
 * Returns true when the achievement threshold is satisfied by the metrics.
 * MANUAL achievements are never auto-unlocked and require an admin grant.
 */
export declare function isAchievementConditionMet(achievement: Pick<Achievement, 'conditionType' | 'conditionValue'>, metrics: UserAchievementMetrics): boolean;
/**
 * Evaluates every active achievement for a user and unlocks all achievements
 * whose condition threshold is now met, awarding XP and gems atomically.
 */
export declare function evaluateAndUnlockForUser(userId: string): Promise<AchievementEvaluationResult>;
/**
 * Grants an achievement manually (by database id or stable code).
 * Returns `alreadyUnlocked: true` when the user already owns it.
 */
export declare function grantAchievementToUser(userId: string, achievementIdOrCode: string): Promise<{
    achievement: Achievement;
    alreadyUnlocked: boolean;
    totalXpAwarded: number;
    totalGemsAwarded: number;
}>;
