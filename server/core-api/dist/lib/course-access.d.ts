/** Only the ADMIN role bypasses course ownership checks. */
export declare function isAdminRole(role?: string | null): boolean;
/**
 * Resolves paid course access for a user, including direct course purchases
 * and purchases of bundles that contain the course.
 */
export declare function userHasCourseAccess(userId: string, courseId: string): Promise<boolean>;
