import 'dart:async' show unawaited;
import 'dart:convert';
import 'dart:io';
import 'dart:ui';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/user_stats.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/provider/remedial_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// A custom scroll behavior that enables dragging with a mouse and touch.
class MyCustomScrollBehavior extends MaterialScrollBehavior {
  @override
  Set<PointerDeviceKind> get dragDevices => {
    PointerDeviceKind.touch,
    PointerDeviceKind.mouse,
  };
}

/// The main profile page for a student, featuring 4 core sections:
/// 1. Info: Avatar, full name, grade badge, mobile, and edit action.
/// 2. Stat: Dynamic student learning and gamification statistics synced with APIs.
/// 3. Achievement: Horizontal scroll slider of circular achievement badges.
/// 4. Timeline: Upcoming schedule events indicating what comes up and when.
class StudentProfilePage extends ConsumerStatefulWidget {
  /// Creates a [StudentProfilePage].
  const StudentProfilePage({super.key});

  @override
  ConsumerState<StudentProfilePage> createState() => _StudentProfilePageState();
}

class _StudentProfilePageState extends ConsumerState<StudentProfilePage>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  bool _isUploadingAvatar = false;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 600),
      vsync: this,
    )..forward();

    // Proactively refresh real statistics and gamification data from API & local cache
    Future.microtask(() {
      if (mounted) {
        unawaited(ref.read(gamificationProvider.notifier).fetchProfile());
        unawaited(ref.read(dashboardProviderNotifier.notifier).refreshData());
        unawaited(ref.read(learnProviderNotifier).refreshData());
      }
    });
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  Future<void> _handleRefresh() async {
    await Future.wait<void>([
      ref.read(userProviderNotifier.notifier).refreshUserData(),
      ref.read(gamificationProvider.notifier).fetchProfile(),
      ref.read(dashboardProviderNotifier.notifier).refreshData(),
      ref.read(learnProviderNotifier).refreshData(),
    ]);
  }

  Future<void> _handleEditAvatar() async {
    if (_isUploadingAvatar || !mounted) return;
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Material(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            borderRadius: BorderRadius.circular(24),
            clipBehavior: Clip.antiAlias,
            child: Container(
              margin: const EdgeInsets.all(16),
              child: SafeArea(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(height: 8),
                    Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: isDark ? Colors.white24 : Colors.black12,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'ویرایش تصویر پروفایل',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 8),
                    ListTile(
                      leading: Icon(
                        Icons.photo_library_rounded,
                        color: Theme.of(ctx).colorScheme.primary,
                      ),
                      title: const Text(
                        'انتخاب تصویر از گالری',
                        style: TextStyle(fontFamily: 'IRANYekan'),
                      ),
                      onTap: () => Navigator.of(ctx).pop('gallery'),
                    ),
                    if (!kIsWeb)
                      ListTile(
                        leading: Icon(
                          Icons.camera_alt_rounded,
                          color: Theme.of(ctx).colorScheme.primary,
                        ),
                        title: const Text(
                          'گرفتن عکس با دوربین',
                          style: TextStyle(fontFamily: 'IRANYekan'),
                        ),
                        onTap: () => Navigator.of(ctx).pop('camera'),
                      ),
                    ListTile(
                      leading: Icon(
                        Icons.edit_outlined,
                        color: Theme.of(ctx).colorScheme.primary,
                      ),
                      title: const Text(
                        'ویرایش اطلاعات پروفایل',
                        style: TextStyle(fontFamily: 'IRANYekan'),
                      ),
                      onTap: () => Navigator.of(ctx).pop('edit_profile'),
                    ),
                    ListTile(
                      leading: Icon(
                        Icons.settings_outlined,
                        color: Theme.of(ctx).colorScheme.onSurfaceVariant,
                      ),
                      title: const Text(
                        'رفتن به تنظیمات حساب',
                        style: TextStyle(fontFamily: 'IRANYekan'),
                      ),
                      onTap: () => Navigator.of(ctx).pop('settings'),
                    ),
                    const SizedBox(height: 8),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );

    if (!mounted || action == null) return;
    if (action == 'edit_profile') {
      unawaited(context.push('/profile/edit'));
      return;
    }
    if (action == 'settings') {
      unawaited(context.push('/settings'));
      return;
    }

    final source = action == 'camera'
        ? ImageSource.camera
        : ImageSource.gallery;
    final picker = ImagePicker();
    try {
      final picked = await picker.pickImage(source: source, imageQuality: 70);
      if (picked == null || !mounted) return;
      final dynamic fileData = kIsWeb
          ? await picked.readAsBytes()
          : picked.path;
      setState(() => _isUploadingAvatar = true);
      final apiService = ref.read(apiServiceProvider);
      final response = await apiService.uploadAvatar(fileData);
      final uploadedUrl = AvatarService().extractAvatarFromUploadResponse(
        response,
      );
      final userNotifier = ref.read(userProviderNotifier.notifier);
      if (uploadedUrl != null) {
        await userNotifier.applyUploadedAvatar(uploadedUrl);
      } else {
        await userNotifier.refreshUserData();
      }
      await DefaultCacheManager().emptyCache();
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'تصویر پروفایل با موفقیت به‌روزرسانی شد',
        type: NoticeType.success,
      );
    } catch (_) {
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'آپلود تصویر ناموفق بود. لطفاً دوباره تلاش کنید.',
        type: NoticeType.error,
      );
    } finally {
      if (mounted) {
        setState(() => _isUploadingAvatar = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final gamification = ref.watch(gamificationProvider);
    final dashboardState = ref.watch(dashboardProviderNotifier);
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    // Zero-Mock Policy: layout-matched skeleton shimmer during initial load
    if (userState.isLoading && userState.userData == null) {
      return const Template(
        pageTitle: 'پروفایل',
        showBackButton: true,
        child: LoadingState.profile(),
      );
    }

    // Error state with retry action
    if (userState.error != null && userState.userData == null) {
      return Template(
        pageTitle: 'پروفایل',
        showBackButton: true,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppDimensions.space24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.error_outline_rounded,
                  size: 64,
                  color: JahatColors.destructive,
                ),
                const SizedBox(height: AppDimensions.space16),
                Text('خطا در بارگذاری اطلاعات', style: textTheme.titleMedium),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  userState.error ?? '',
                  style: textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppDimensions.space24),
                FilledButton.icon(
                  onPressed: () => unawaited(_handleRefresh()),
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('تلاش مجدد'),
                  style: FilledButton.styleFrom(
                    backgroundColor: colorScheme.primary,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusLg,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final user = userState.userData;
    final userId = user?.id?.toString() ?? '';
    final userName = user?.name ?? 'نام کاربر';
    final userMobile = user?.mobile;
    final userAvatar = user?.avatar;
    final grade = user?.grade?.trim();
    final userGrade = (grade != null && grade.isNotEmpty)
        ? grade
        : 'تعیین نشده';

    final isDark = Theme.of(context).brightness == Brightness.dark;
    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'پروفایل',
        showBackButton: true,
        showSettingsButton: true,
        backgroundColor: ArcadeTokens.canvasBase(JahatMood.world, isDark),
        child: Stack(
          children: [
            Positioned.fill(
              child: JahatMoodBackdrop(mood: JahatMood.world, isDark: isDark),
            ),
            ScrollConfiguration(
              behavior: MyCustomScrollBehavior(),
              child: RefreshIndicator(
                onRefresh: _handleRefresh,
                color: colorScheme.primary,
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: EdgeInsets.symmetric(
                    horizontal: isDesktop ? 24 : 16,
                    vertical: 16,
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 960),
                      child: FadeTransition(
                        opacity: _animationController,
                        child: SlideTransition(
                          position:
                              Tween<Offset>(
                                begin: const Offset(0, 0.05),
                                end: Offset.zero,
                              ).animate(
                                CurvedAnimation(
                                  parent: _animationController,
                                  curve: Curves.easeOutCubic,
                                ),
                              ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // Section 1: Info (user avatar, full name, grade, mobile, edit)
                              Center(
                                child: Column(
                                  children: [
                                    _ProfileHeader(
                                      userID: userId,
                                      userName: userName,
                                      userMobile: userMobile,
                                      userGrade: userGrade,
                                      userAvatar: userAvatar,
                                      currentLevel: gamification.currentLevel,
                                      totalXp: gamification.totalXp,
                                      isUploadingAvatar: _isUploadingAvatar,
                                      onEditAvatar: _handleEditAvatar,
                                    ),
                                    const SizedBox(height: 14),
                                    _InfoBadgesRow(
                                      currentLevel: gamification.currentLevel,
                                      totalXp: gamification.totalXp,
                                      streakDays: gamification.streakDays,
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 24),

                              // Section 2: Stat (synced with gamification and analytics API)
                              _QuickStats(
                                gamification: gamification,
                                userStats: dashboardState.stats,
                              ),
                              const SizedBox(height: 24),

                              // Section 3: Achievement (horizontal scroll slider of circular badges)
                              _AchievementsSection(
                                gamification: gamification,
                                userStats: dashboardState.stats,
                              ),
                              const SizedBox(height: 24),

                              // Section 4: Timeline (shows what comes up and when)
                              _TimelineSection(
                                resumeLesson: dashboardState.resumeLesson,
                              ),
                              const SizedBox(height: 100),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// =============================================================================
// SECTION 1: INFO (Profile Header Card)
// =============================================================================

/// A card widget displaying the user avatar, name, grade, mobile number, and edit action.
class _ProfileHeader extends StatelessWidget {
  /// The ID of the user.
  final String userID;

  /// The name of the user.
  final String userName;

  /// The mobile number of the user.
  final String? userMobile;

  /// The grade of the user.
  final String userGrade;

  /// The avatar of the user.
  final String? userAvatar;

  /// The current level of the user.
  final int currentLevel;

  /// The total XP of the user.
  final int totalXp;

  /// Whether an avatar upload is in progress.
  final bool isUploadingAvatar;

  /// Callback when the avatar edit button is tapped.
  final VoidCallback? onEditAvatar;

  /// Creates a [_ProfileHeader].
  const _ProfileHeader({
    this.userID = '',
    required this.userName,
    required this.userMobile,
    required this.userGrade,
    this.userAvatar,
    this.currentLevel = 1,
    this.totalXp = 0,
    this.isUploadingAvatar = false,
    this.onEditAvatar,
  });

  Widget _buildAvatar(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    Widget fallbackAvatar = CircleAvatar(
      radius: 50,
      backgroundColor: colorScheme.primary.withAlpha(26),
      child: Text(
        userName.isNotEmpty ? userName[0].toUpperCase() : 'U',
        style: textTheme.displaySmall!.copyWith(
          color: colorScheme.primary,
          fontWeight: FontWeight.bold,
        ),
      ),
    );

    if (userAvatar == null || userAvatar!.trim().isEmpty) {
      return fallbackAvatar;
    }

    final trimmed = userAvatar!.trim();

    // Check if avatar is an existing local file
    if (!kIsWeb &&
        (trimmed.startsWith('/') ||
            trimmed.startsWith('file://') ||
            trimmed.contains('\\')) &&
        !trimmed.startsWith('/api') &&
        !trimmed.startsWith('/images')) {
      final localPath = trimmed.startsWith('file://')
          ? trimmed.substring(7)
          : trimmed;
      final file = File(localPath);
      if (file.existsSync()) {
        return CircleAvatar(radius: 50, backgroundImage: FileImage(file));
      }
    }

    final resolved =
        AvatarService().resolveCanonicalAvatarUrl(trimmed) ?? trimmed;

    return CachedNetworkImage(
      imageUrl: resolved,
      imageBuilder: (context, imageProvider) =>
          CircleAvatar(radius: 50, backgroundImage: imageProvider),
      placeholder: (context, url) => const JahatSkeleton.circle(size: 100),
      errorWidget: (context, url, error) => fallbackAvatar,
    );
  }

  String _maskAndFormatMobile(String input) {
    final trimmed = input.trim();
    if (trimmed.length >= 11) {
      final masked =
          '${trimmed.substring(0, 4)}***${trimmed.substring(trimmed.length - 4)}';
      return NumeralFormatter.toPersianDigits(masked);
    }
    return NumeralFormatter.toPersianDigits(trimmed);
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return SizedBox(
      width: 300,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.topCenter,
        children: [
          // Tactile Card Container (starts at half of avatar height: 55px)
          Container(
            width: 300,
            margin: const EdgeInsets.only(top: 55),
            padding: const EdgeInsets.only(bottom: 4),
            decoration: BoxDecoration(
              color: ArcadeTokens.cardLip(
                Theme.of(context).brightness == Brightness.dark,
              ),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Container(
              padding: const EdgeInsets.fromLTRB(24, 65, 24, 24),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? JahatColors.cardDark
                    : JahatColors.card,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(
                  color: ArcadeTokens.cardBorder(
                    Theme.of(context).brightness == Brightness.dark,
                  ),
                  width: 2,
                ),
              ),
              child: Column(
                children: [
                  Text(
                    userName,
                    style: textTheme.headlineMedium!.copyWith(
                      fontFamily: 'IRANYekan',
                      fontWeight: FontWeight.w800,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: colorScheme.primary.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: colorScheme.primary.withValues(alpha: 0.35),
                        width: 1.5,
                      ),
                    ),
                    child: Text(
                      userGrade,
                      style: textTheme.bodyMedium!.copyWith(
                        fontFamily: 'IRANYekan',
                        fontWeight: FontWeight.w700,
                        color: colorScheme.primary,
                      ),
                    ),
                  ),
                  if (userMobile != null && userMobile!.trim().isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        _maskAndFormatMobile(userMobile!),
                        style: textTheme.bodyMedium,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),

          // User Profile Image (half in top, half in card, centered)
          Positioned(
            top: 0,
            child: Stack(
              alignment: Alignment.bottomRight,
              children: [
                Container(
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: colorScheme.surface,
                    border: Border.all(color: colorScheme.primary, width: 2),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withAlpha(20),
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: _buildAvatar(context),
                ),
                Positioned(
                  top: 0,
                  right: 0,
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: isUploadingAvatar
                          ? null
                          : (onEditAvatar ?? () => context.push('/settings')),
                      borderRadius: BorderRadius.circular(20),
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: colorScheme.primary,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withAlpha(25),
                              blurRadius: 6,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: isUploadingAvatar
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(
                                Icons.edit,
                                size: 14,
                                color: Colors.white,
                              ),
                      ),
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: const BoxDecoration(
                    color: Colors.amber,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.star, size: 16, color: Colors.white),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Displays Level, XP, and Streak badges right below the info card.
class _InfoBadgesRow extends StatelessWidget {
  final int currentLevel;
  final int totalXp;
  final int streakDays;

  const _InfoBadgesRow({
    required this.currentLevel,
    required this.totalXp,
    required this.streakDays,
  });

  String _formatPersianDigits(dynamic input) {
    if (input == null) return '۰';
    return NumeralFormatter.toPersianDigits(input.toString());
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 8,
      runSpacing: 8,
      children: [
        // Level Badge
        _buildBadge(
          context: context,
          icon: Icons.military_tech_rounded,
          label: 'سطح ${_formatPersianDigits(currentLevel)}',
          color: colorScheme.primary,
          bgColor: colorScheme.primary.withAlpha(isDark ? 45 : 22),
          borderColor: colorScheme.primary.withAlpha(isDark ? 85 : 55),
        ),

        // XP Badge
        _buildBadge(
          context: context,
          icon: Icons.star_rounded,
          label: '${_formatPersianDigits(totalXp)} XP',
          color: isDark ? JahatWorldColors.xp : const Color(0xFFD97706),
          bgColor: JahatWorldColors.xp.withAlpha(isDark ? 45 : 25),
          borderColor: JahatWorldColors.xp.withAlpha(isDark ? 95 : 75),
        ),

        // Streak Badge
        _buildBadge(
          context: context,
          icon: Icons.local_fire_department_rounded,
          label: '${_formatPersianDigits(streakDays)} روز استمرار',
          color: JahatWorldColors.streak,
          bgColor: JahatWorldColors.streak.withAlpha(isDark ? 45 : 22),
          borderColor: JahatWorldColors.streak.withAlpha(isDark ? 95 : 70),
        ),
      ],
    );
  }

  Widget _buildBadge({
    required BuildContext context,
    required IconData icon,
    required String label,
    required Color color,
    required Color bgColor,
    required Color borderColor,
  }) {
    return Container(
      padding: const EdgeInsets.only(bottom: 2.5),
      decoration: BoxDecoration(
        color: borderColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          border: Border.all(color: borderColor, width: 1.5),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 16, color: color),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// =============================================================================
// SECTION 2: STAT (Synced with Gamification & Analytics API)
// =============================================================================

/// Displays real learning statistics synced with the Jahat backend.
class _QuickStats extends StatelessWidget {
  final GamificationSummary gamification;
  final UserStats? userStats;

  const _QuickStats({required this.gamification, this.userStats});

  String _formatPersianDigits(dynamic input) {
    if (input == null) return '۰';
    return NumeralFormatter.toPersianDigits(input.toString());
  }

  String _formatStudyTime(int minutes) {
    if (minutes <= 0) return '۰ دقیقه';
    if (minutes < 60) return '${_formatPersianDigits(minutes)} دقیقه';
    final hours = minutes ~/ 60;
    final remainingMinutes = minutes % 60;
    if (remainingMinutes == 0) {
      return '${_formatPersianDigits(hours)} ساعت';
    }
    return '${_formatPersianDigits(hours)} ساعت و ${_formatPersianDigits(remainingMinutes)} د';
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final isDesktop = MediaQuery.of(context).size.width > 900;

    final studyMinutes = userStats?.studyTimeMinutes ?? 0;
    final completedTests = userStats?.completedTests ?? 0;
    final accuracyValue = (userStats?.accuracy ?? 0.0).round();
    final completedLessons = gamification.totalCompletedLessons > 0
        ? gamification.totalCompletedLessons
        : (userStats?.activeCoursesCount ?? 0);

    final stats = [
      _StatData(
        label: 'درس‌های تکمیل‌شده',
        value: '${_formatPersianDigits(completedLessons)} درس',
        subValue: 'آموزش‌های دیده‌شده',
        color: const Color(0xFF10B981),
        icon: Icons.auto_stories_rounded,
      ),
      _StatData(
        label: 'زمان مطالعه',
        value: _formatStudyTime(studyMinutes),
        subValue: 'کل زمان یادگیری',
        color: const Color(0xFF06B6D4),
        icon: Icons.access_time_rounded,
      ),
      _StatData(
        label: 'آزمون‌ها',
        value: '${_formatPersianDigits(completedTests)} آزمون',
        subValue: 'تکمیل‌شده',
        color: const Color(0xFF8B5CF6),
        icon: Icons.quiz_outlined,
      ),
      _StatData(
        label: 'دقت پاسخ‌ها',
        value: '${_formatPersianDigits(accuracyValue)}٪',
        subValue: 'میانگین نمرات',
        color: const Color(0xFF3B82F6),
        icon: Icons.trending_up_rounded,
      ),
    ];

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: isDesktop ? 4 : 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: isDesktop ? 1.9 : 1.35,
      ),
      itemCount: stats.length,
      itemBuilder: (context, index) {
        final stat = stats[index];
        return _buildStatCard(context, stat, colorScheme);
      },
    );
  }

  Widget _buildStatCard(
    BuildContext context,
    _StatData stat,
    ColorScheme colorScheme,
  ) {
    final textTheme = Theme.of(context).textTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsets.only(bottom: 3),
      decoration: BoxDecoration(
        color: ArcadeTokens.cardLip(isDark),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: ArcadeTokens.cardBorder(isDark), width: 2),
        ),
        child: Row(
          children: [
            // Icon Container
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: stat.color.withAlpha(isDark ? 45 : 28),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: stat.color.withAlpha(isDark ? 90 : 60),
                  width: 1.5,
                ),
              ),
              child: Icon(stat.icon, color: stat.color, size: 24),
            ),
            const SizedBox(width: 12),

            // Text content
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    stat.label,
                    style: textTheme.labelSmall!.copyWith(
                      color: colorScheme.onSurfaceVariant,
                      fontFamily: 'IRANSans',
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerRight,
                    child: Text(
                      stat.value,
                      style: textTheme.titleMedium!.copyWith(
                        fontWeight: FontWeight.bold,
                        fontFamily: 'IRANYekan',
                        color: colorScheme.onSurface,
                      ),
                    ),
                  ),
                  if (stat.subValue != null) ...[
                    const SizedBox(height: 1),
                    Text(
                      stat.subValue!,
                      style: textTheme.labelSmall!.copyWith(
                        color: stat.color,
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        fontFamily: 'IRANSans',
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatData {
  final String label;
  final String value;
  final String? subValue;
  final Color color;
  final IconData icon;

  const _StatData({
    required this.label,
    required this.value,
    this.subValue,
    required this.color,
    required this.icon,
  });
}

// =============================================================================
// SECTION 3: ACHIEVEMENT (Horizontal Scroll Slider of Circle Achievements)
// =============================================================================

/// A horizontal slider displaying circular achievement badges.
class _AchievementsSection extends StatelessWidget {
  final GamificationSummary gamification;
  final UserStats? userStats;

  const _AchievementsSection({required this.gamification, this.userStats});

  static const List<_AchievementDef> _allAchievements = [
    _AchievementDef(
      id: 'FIRST_EXAM',
      aliases: ['first_exam', 'FIRST_TEST', 'first_login'],
      title: 'اولین آزمون',
      description: 'شرکت در اولین آزمون و ثبت نمره اولیه در سامانه جهت',
      icon: Icons.quiz_rounded,
      color: Color(0xFF3B82F6),
      xpReward: 50,
      gemsReward: 5,
    ),
    _AchievementDef(
      id: 'STREAK_7_DAYS',
      aliases: ['streak_7', 'streak_7_days'],
      title: 'استمرار طلایی',
      description: '۷ روز مطالعه مداوم و حفظ استمرار یادگیری روزانه',
      icon: Icons.local_fire_department_rounded,
      color: Color(0xFFF97316),
      xpReward: 100,
      gemsReward: 10,
    ),
    _AchievementDef(
      id: 'BOSS_SLAYER',
      aliases: ['boss_slayer', 'boss_defeat'],
      title: 'شکارچی غول',
      description: 'شکست دادن اولین غول مرحله و پیروزی در باس‌بتل درسی',
      icon: Icons.shield_rounded,
      color: Color(0xFF8B5CF6),
      xpReward: 150,
      gemsReward: 15,
    ),
    _AchievementDef(
      id: 'FAST_LEARNER',
      aliases: ['fast_learner'],
      title: 'یادگیرنده سریع',
      description: 'پایان موفق ۵ درس در مسیر آموزشی جهش تحصیلی',
      icon: Icons.bolt_rounded,
      color: Color(0xFFEAB308),
      xpReward: 75,
      gemsReward: 5,
    ),
    _AchievementDef(
      id: 'BOOKWORM',
      aliases: ['bookworm', 'math_master'],
      title: 'کتاب‌خوان',
      description: 'ثبت بیش از ۱۰ ساعت زمان مفید مطالعه در سامانه',
      icon: Icons.auto_stories_rounded,
      color: Color(0xFF10B981),
      xpReward: 120,
      gemsReward: 10,
    ),
    _AchievementDef(
      id: 'TOP_RANK',
      aliases: ['top_rank'],
      title: 'رتبه برتر',
      description: 'قرار گرفتن در میان ۵ نفر برتر جدول امتیازات هفتگی',
      icon: Icons.emoji_events_rounded,
      color: Color(0xFFFFB703),
      xpReward: 200,
      gemsReward: 20,
    ),
    _AchievementDef(
      id: 'PERFECT_SCORE',
      aliases: ['perfect_score'],
      title: 'نمره کامل',
      description: 'کسب نمره ۱۰۰٪ و پاسخ درست به تمام سوالات یک آزمون',
      icon: Icons.star_rounded,
      color: Color(0xFFEC4899),
      xpReward: 100,
      gemsReward: 10,
    ),
    _AchievementDef(
      id: 'STREAK_30_DAYS',
      aliases: ['streak_30', 'streak_30_days'],
      title: 'قهرمان استمرار',
      description: 'یک ماه (۳۰ روز) مطالعه روزانه پیوسته و بدون وقفه',
      icon: Icons.military_tech_rounded,
      color: Color(0xFF6366F1),
      xpReward: 300,
      gemsReward: 30,
    ),
  ];

  List<_AchievementDef> _resolveAchievements() {
    final catalog = gamification.achievementCatalog;
    if (catalog.isEmpty) return _allAchievements;

    return catalog.map((item) {
      final isUrl =
          item.icon.startsWith('http') || item.icon.startsWith('data:');
      return _AchievementDef(
        id: item.code.isNotEmpty ? item.code : item.id,
        aliases: const [],
        title: item.title,
        description: item.description,
        icon: isUrl ? Icons.emoji_events_rounded : _iconFor(item.icon),
        iconUrl: isUrl ? item.icon : null,
        color: _colorFor(item.color),
        xpReward: item.xpReward,
        gemsReward: item.gemsReward,
        fromServer: true,
        isUnlockedFromServer: item.isUnlocked,
        unlockedAt: item.unlockedAt,
      );
    }).toList();
  }

  IconData _iconFor(String value) {
    switch (value) {
      case 'quiz_rounded':
        return Icons.quiz_rounded;
      case 'local_fire_department_rounded':
        return Icons.local_fire_department_rounded;
      case 'shield_rounded':
        return Icons.shield_rounded;
      case 'bolt_rounded':
        return Icons.bolt_rounded;
      case 'auto_stories_rounded':
        return Icons.auto_stories_rounded;
      case 'emoji_events_rounded':
        return Icons.emoji_events_rounded;
      case 'star_rounded':
        return Icons.star_rounded;
      case 'military_tech_rounded':
        return Icons.military_tech_rounded;
      case 'workspace_premium_rounded':
        return Icons.workspace_premium_rounded;
      case 'psychology_rounded':
        return Icons.psychology_rounded;
      case 'rocket_launch_rounded':
        return Icons.rocket_launch_rounded;
      case 'diamond_rounded':
        return Icons.diamond_rounded;
      case 'school_rounded':
        return Icons.school_rounded;
      case 'timer_rounded':
        return Icons.timer_rounded;
      case 'favorite_rounded':
        return Icons.favorite_rounded;
      default:
        return Icons.emoji_events_rounded;
    }
  }

  Color _colorFor(String value) {
    var hex = value.trim();
    if (hex.startsWith('#')) hex = hex.substring(1);
    if (hex.length == 6) hex = 'FF$hex';
    final parsed = int.tryParse(hex, radix: 16);
    return parsed == null ? const Color(0xFF3B82F6) : Color(parsed);
  }

  Widget _buildAchievementIcon(
    _AchievementDef def, {
    required double size,
    required Color color,
    required bool isUnlocked,
    required bool isDark,
  }) {
    if (!isUnlocked) {
      return Icon(Icons.lock_rounded, size: size, color: Colors.white);
    }
    final url = def.iconUrl;
    if (url != null && url.isNotEmpty) {
      if (url.startsWith('data:image')) {
        final comma = url.indexOf(',');
        if (comma >= 0) {
          try {
            final bytes = base64Decode(url.substring(comma + 1));
            return Image.memory(
              bytes,
              width: size,
              height: size,
              fit: BoxFit.contain,
            );
          } catch (_) {}
        }
      }
      return Image.network(
        url,
        width: size,
        height: size,
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => Icon(def.icon, size: size, color: color),
      );
    }
    return Icon(def.icon, size: size, color: color);
  }

  bool _isUnlocked(_AchievementDef def) {
    if (def.fromServer) {
      return def.isUnlockedFromServer;
    }

    final unlockedSet = gamification.unlockedAchievements
        .map((e) => e.toUpperCase().trim())
        .toSet();

    if (unlockedSet.contains(def.id.toUpperCase())) return true;
    for (final alias in def.aliases) {
      if (unlockedSet.contains(alias.toUpperCase())) return true;
    }

    // Dynamic stats conditions for offline / local support
    if (def.id == 'FIRST_EXAM' &&
        ((userStats?.completedTests ?? 0) > 0 ||
            gamification.totalCompletedLessons > 0)) {
      return true;
    }
    if (def.id == 'STREAK_7_DAYS' && gamification.streakDays >= 7) return true;
    if (def.id == 'BOSS_SLAYER' && gamification.totalDefeatedBosses > 0) {
      return true;
    }
    if (def.id == 'FAST_LEARNER' && gamification.totalCompletedLessons >= 5) {
      return true;
    }
    if (def.id == 'BOOKWORM' && (userStats?.studyTimeMinutes ?? 0) >= 600) {
      return true;
    }
    if (def.id == 'TOP_RANK' &&
        gamification.rank != null &&
        gamification.rank! <= 5) {
      return true;
    }
    if (def.id == 'PERFECT_SCORE' && (userStats?.accuracy ?? 0) >= 99) {
      return true;
    }
    if (def.id == 'STREAK_30_DAYS' && gamification.streakDays >= 30) {
      return true;
    }

    return false;
  }

  String _formatPersianDigits(dynamic input) {
    if (input == null) return '۰';
    return NumeralFormatter.toPersianDigits(input.toString());
  }

  void _showAchievementModal(
    BuildContext context,
    _AchievementDef def,
    bool isUnlocked,
  ) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    showModalBottomSheet<void>(
      context: context,
      backgroundColor: isDark
          ? colorScheme.surfaceContainer
          : colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Circular Badge with Glow
                Container(
                  width: 90,
                  height: 90,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: isUnlocked
                          ? [def.color.withAlpha(200), def.color]
                          : [Colors.grey.shade400, Colors.grey.shade600],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    boxShadow: isUnlocked
                        ? [
                            BoxShadow(
                              color: def.color.withAlpha(100),
                              blurRadius: 18,
                              spreadRadius: 2,
                            ),
                          ]
                        : null,
                  ),
                  child: _buildAchievementIcon(
                    def,
                    size: 46,
                    color: Colors.white,
                    isUnlocked: isUnlocked,
                    isDark: isDark,
                  ),
                ),
                const SizedBox(height: 18),

                // Title
                Text(
                  def.title,
                  style: textTheme.titleLarge!.copyWith(
                    fontWeight: FontWeight.bold,
                    fontFamily: 'IRANYekan',
                  ),
                ),
                const SizedBox(height: 8),

                // Description
                Text(
                  def.description,
                  style: textTheme.bodyMedium!.copyWith(
                    color: colorScheme.onSurfaceVariant,
                    fontFamily: 'IRANSans',
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 20),

                // Rewards & Status Chips
                Wrap(
                  alignment: WrapAlignment.center,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: JahatWorldColors.xp.withAlpha(isDark ? 40 : 25),
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusPill,
                        ),
                        border: Border.all(
                          color: JahatWorldColors.xp.withAlpha(90),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            size: 16,
                            color: JahatColors.accent,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '+${_formatPersianDigits(def.xpReward)} XP',
                            style: const TextStyle(
                              fontFamily: 'IRANYekan',
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (def.gemsReward > 0)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: JahatColors.gems.withAlpha(isDark ? 40 : 25),
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusPill,
                          ),
                          border: Border.all(
                            color: JahatColors.gems.withAlpha(90),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.diamond_rounded,
                              size: 15,
                              color: JahatColors.gems,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              '+${_formatPersianDigits(def.gemsReward)} الماس',
                              style: const TextStyle(
                                fontFamily: 'IRANYekan',
                                fontWeight: FontWeight.bold,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: isUnlocked
                            ? const Color(0xFF10B981)
                                  .withAlpha(isDark ? 40 : 25)
                            : Colors.grey.withAlpha(isDark ? 40 : 25),
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusPill,
                        ),
                        border: Border.all(
                          color: isUnlocked
                              ? const Color(0xFF10B981).withAlpha(90)
                              : Colors.grey.withAlpha(90),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isUnlocked
                                ? Icons.check_circle_rounded
                                : Icons.lock_outline_rounded,
                            size: 15,
                            color: isUnlocked
                                ? const Color(0xFF10B981)
                                : Colors.grey,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            isUnlocked ? 'آزاد شده' : 'هنوز قفل است',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                              color: isUnlocked
                                  ? const Color(0xFF10B981)
                                  : Colors.grey,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),

                // Close button
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    style: OutlinedButton.styleFrom(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusLg,
                        ),
                      ),
                    ),
                    child: const Text('بستن'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final achievements = _resolveAchievements();
    final unlockedCount = achievements.where(_isUnlocked).length;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
      decoration: BoxDecoration(
        color: isDark ? colorScheme.surfaceContainer : colorScheme.surface,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: colorScheme.outline.withAlpha(isDark ? 70 : 40),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(isDark ? 25 : 6),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Section Title Row with Unlocked Counter
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(7),
                    decoration: BoxDecoration(
                      color: JahatWorldColors.xp.withAlpha(isDark ? 45 : 25),
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                    ),
                    child: const Icon(
                      Icons.emoji_events_rounded,
                      size: 20,
                      color: JahatColors.accent,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    'دستاوردها',
                    style: textTheme.titleMedium!.copyWith(
                      fontWeight: FontWeight.bold,
                      fontFamily: 'IRANYekan',
                    ),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: colorScheme.primary.withAlpha(isDark ? 35 : 20),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                  border: Border.all(color: colorScheme.primary.withAlpha(60)),
                ),
                child: Text(
                  '${_formatPersianDigits(unlockedCount)} از ${_formatPersianDigits(achievements.length)} آزاد شده',
                  style: textTheme.labelSmall!.copyWith(
                    color: colorScheme.primary,
                    fontWeight: FontWeight.bold,
                    fontFamily: 'IRANYekan',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),

          // Horizontal X-Scroll Slider with Circular Achievement Badges
          SizedBox(
            height: 126,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              physics: const BouncingScrollPhysics(),
              itemCount: achievements.length,
              separatorBuilder: (context, index) => const SizedBox(width: 16),
              itemBuilder: (context, index) {
                final item = achievements[index];
                final isUnlocked = _isUnlocked(item);
                return _buildCircleAchievement(
                  context,
                  item,
                  isUnlocked,
                  colorScheme,
                  isDark,
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCircleAchievement(
    BuildContext context,
    _AchievementDef item,
    bool isUnlocked,
    ColorScheme colorScheme,
    bool isDark,
  ) {
    final textTheme = Theme.of(context).textTheme;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => _showAchievementModal(context, item, isUnlocked),
        borderRadius: BorderRadius.circular(16),
        child: Container(
          width: 86,
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Circular Achievement Badge
              Stack(
                alignment: Alignment.center,
                clipBehavior: Clip.none,
                children: [
                  Container(
                    width: 66,
                    height: 66,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: isUnlocked
                          ? LinearGradient(
                              colors: [
                                item.color.withAlpha(60),
                                item.color.withAlpha(20),
                              ],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            )
                          : null,
                      color: isUnlocked
                          ? null
                          : (isDark
                                ? colorScheme.surfaceContainerHighest.withAlpha(
                                    80,
                                  )
                                : Colors.grey.shade200),
                      border: Border.all(
                        color: isUnlocked
                            ? item.color
                            : (isDark ? Colors.white24 : Colors.black12),
                        width: isUnlocked ? 2.0 : 1.5,
                      ),
                      boxShadow: isUnlocked
                          ? [
                              BoxShadow(
                                color: item.color.withAlpha(isDark ? 90 : 60),
                                blurRadius: 10,
                                spreadRadius: 1,
                              ),
                            ]
                          : null,
                    ),
                    child: Center(
                      child: isUnlocked
                          ? _buildAchievementIcon(
                              item,
                              size: 30,
                              color: item.color,
                              isUnlocked: true,
                              isDark: isDark,
                            )
                          : Icon(
                              item.icon,
                              size: 30,
                              color: isDark
                                  ? Colors.white.withAlpha(70)
                                  : Colors.black.withAlpha(70),
                            ),
                    ),
                  ),

                  // Mini Status Badge (Checkmark if unlocked, Lock if locked)
                  Positioned(
                    bottom: 0,
                    right: 0,
                    child: Container(
                      padding: const EdgeInsets.all(3.5),
                      decoration: BoxDecoration(
                        color: isUnlocked
                            ? const Color(0xFF10B981)
                            : (isDark
                                  ? Colors.grey.shade800
                                  : Colors.grey.shade500),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: isDark ? JahatColors.cardDark : Colors.white,
                          width: 1.5,
                        ),
                      ),
                      child: Icon(
                        isUnlocked ? Icons.check : Icons.lock_rounded,
                        size: 10,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),

              // Title underneath circle
              Text(
                item.title,
                style: textTheme.labelSmall!.copyWith(
                  fontWeight: isUnlocked ? FontWeight.bold : FontWeight.normal,
                  color: isUnlocked
                      ? colorScheme.onSurface
                      : colorScheme.onSurfaceVariant.withAlpha(150),
                  fontFamily: 'IRANSans',
                  fontSize: 11,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
              ),

              // XP reward tag
              Text(
                '+${_formatPersianDigits(item.xpReward)} XP',
                style: textTheme.labelSmall!.copyWith(
                  color: isUnlocked
                      ? item.color
                      : colorScheme.onSurfaceVariant.withAlpha(120),
                  fontSize: 9.5,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'IRANYekan',
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AchievementDef {
  final String id;
  final List<String> aliases;
  final String title;
  final String description;
  final IconData icon;
  final String? iconUrl;
  final Color color;
  final int xpReward;
  final int gemsReward;
  final bool fromServer;
  final bool isUnlockedFromServer;
  final DateTime? unlockedAt;

  const _AchievementDef({
    required this.id,
    this.aliases = const [],
    required this.title,
    required this.description,
    this.icon = Icons.emoji_events_rounded,
    this.iconUrl,
    required this.color,
    this.xpReward = 50,
    this.gemsReward = 5,
    this.fromServer = false,
    this.isUnlockedFromServer = false,
    this.unlockedAt,
  });
}

// =============================================================================
// SECTION 4: TIMELINE (What comes up and when)
// =============================================================================

/// Displays upcoming events, lessons, and tests chronologically (what comes up and when).
class _TimelineSection extends ConsumerStatefulWidget {
  final ResumeLessonModel? resumeLesson;

  const _TimelineSection({this.resumeLesson});

  @override
  ConsumerState<_TimelineSection> createState() => _TimelineSectionState();
}

class _TimelineSectionState extends ConsumerState<_TimelineSection> {
  int _selectedFilterIndex = 0; // 0: امروز, 1: فردا, 2: روزهای آینده

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final List<_TimelineScheduleItem> allItems = [];
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);

    // 1. Next Active Study Lesson (Today)
    final liveLesson = widget.resumeLesson;
    if (liveLesson != null && liveLesson.hasActiveLesson) {
      final lessonTitle = liveLesson.courseTitle.isNotEmpty
          ? '${liveLesson.courseTitle}: ${liveLesson.title}'
          : liveLesson.title;
      final chapterSubtitle = liveLesson.chapterTitle.isNotEmpty
          ? liveLesson.chapterTitle
          : 'مسیر یادگیری فعال';
      final badge = liveLesson.badgeText.isNotEmpty
          ? liveLesson.badgeText
          : 'درس تعاملی';

      allItems.add(
        _TimelineScheduleItem(
          time: 'آموزش بعدی',
          title: lessonTitle,
          teacher: chapterSubtitle,
          category: badge,
          color: colorScheme.primary,
          icon: Icons.play_circle_filled_rounded,
          dayOffset: 0,
          isUpcoming: true,
          onTap:
              liveLesson.courseId.isNotEmpty && liveLesson.lessonId.isNotEmpty
              ? () => context.pushNamed(
                  'interactive-player',
                  pathParameters: {'lessonId': liveLesson.lessonId},
                  extra: {
                    'startSeconds': liveLesson.currentTime,
                    'courseId': liveLesson.courseId,
                    'courseTitle': liveLesson.courseTitle,
                  },
                )
              : null,
        ),
      );
    }

    // 2. Real Upcoming Exams
    try {
      final learnState = ref.watch(learnProviderNotifier);
      final upcomingExams = learnState.overview?.upcomingExams ?? const [];
      for (final exam in upcomingExams) {
        if (exam.title.trim().isEmpty) continue;
        int dayOffset = -1;
        String timeStr = 'آزمون آنلاین';

        if (exam.startTime.isNotEmpty) {
          final parsed = DateTime.tryParse(exam.startTime)?.toLocal();
          if (parsed != null) {
            final examDay = DateTime(parsed.year, parsed.month, parsed.day);
            final diff = examDay.difference(today).inDays;
            if (diff == 0) {
              dayOffset = 0;
            } else if (diff == 1) {
              dayOffset = 1;
            } else if (diff > 1) {
              dayOffset = 2;
            }
            final h = NumeralFormatter.toPersianDigits(
              parsed.hour.toString().padLeft(2, '0'),
            );
            final m = NumeralFormatter.toPersianDigits(
              parsed.minute.toString().padLeft(2, '0'),
            );
            timeStr = '$h:$m';
          }
        } else {
          // Unscheduled upcoming exam placed in upcoming days
          dayOffset = 2;
        }

        if (dayOffset >= 0) {
          allItems.add(
            _TimelineScheduleItem(
              time: timeStr,
              title: exam.title,
              teacher: 'سامانه ارزیابی جهت',
              category: exam.durationMinutes > 0
                  ? 'آزمون (${NumeralFormatter.format(exam.durationMinutes)} دقیقه)'
                  : 'آزمون آنلاین',
              color: const Color(0xFF8B5CF6),
              icon: Icons.quiz_outlined,
              dayOffset: dayOffset,
              isUpcoming: true,
              onTap: exam.courseId != null
                  ? () => context.push('/exams?courseId=${exam.courseId}')
                  : () => context.push('/exams'),
            ),
          );
        }
      }

      // Fallback to active exams list if overview.upcomingExams is empty
      if (upcomingExams.isEmpty && learnState.exams.isNotEmpty) {
        for (final exam in learnState.exams) {
          if (exam.title.trim().isEmpty) continue;
          int dayOffset = -1;
          String timeStr = 'آزمون آنلاین';

          if (exam.startTime.isNotEmpty) {
            final parsed = DateTime.tryParse(exam.startTime)?.toLocal();
            if (parsed != null) {
              final examDay = DateTime(parsed.year, parsed.month, parsed.day);
              final diff = examDay.difference(today).inDays;
              if (diff == 0) {
                dayOffset = 0;
              } else if (diff == 1) {
                dayOffset = 1;
              } else if (diff > 1) {
                dayOffset = 2;
              }
              final h = NumeralFormatter.toPersianDigits(
                parsed.hour.toString().padLeft(2, '0'),
              );
              final m = NumeralFormatter.toPersianDigits(
                parsed.minute.toString().padLeft(2, '0'),
              );
              timeStr = '$h:$m';
            }
          } else {
            dayOffset = 2;
          }

          if (dayOffset >= 0) {
            allItems.add(
              _TimelineScheduleItem(
                time: timeStr,
                title: exam.title,
                teacher: 'سامانه ارزیابی جهت',
                category: exam.durationMinutes > 0
                    ? 'آزمون (${NumeralFormatter.format(exam.durationMinutes)} دقیقه)'
                    : 'آزمون آنلاین',
                color: const Color(0xFF8B5CF6),
                icon: Icons.quiz_outlined,
                dayOffset: dayOffset,
                isUpcoming: true,
                onTap: () => context.push('/exams'),
              ),
            );
          }
        }
      }
    } catch (_) {
      // Safe catch if learnProvider is not ready
    }

    // 3. Real Scheduled Remedial Interventions
    try {
      final remedialState = ref.watch(remedialProvider);
      final actions = remedialState.report?.actions ?? const [];
      for (final action in actions) {
        if (action.scheduledAt == null || action.isCompleted) continue;
        final sched = action.scheduledAt!.toLocal();
        final schedDay = DateTime(sched.year, sched.month, sched.day);
        final diff = schedDay.difference(today).inDays;
        int dayOffset = -1;
        if (diff == 0) {
          dayOffset = 0;
        } else if (diff == 1) {
          dayOffset = 1;
        } else if (diff > 1) {
          dayOffset = 2;
        }
        if (dayOffset >= 0) {
          final h = NumeralFormatter.toPersianDigits(
            sched.hour.toString().padLeft(2, '0'),
          );
          final m = NumeralFormatter.toPersianDigits(
            sched.minute.toString().padLeft(2, '0'),
          );
          allItems.add(
            _TimelineScheduleItem(
              time: '$h:$m',
              title: action.title,
              teacher: 'جهت‌یار هوشمند',
              category: 'مرور و تمرین هدفمند',
              color: const Color(0xFFF59E0B),
              icon: Icons.psychology_outlined,
              dayOffset: dayOffset,
              isUpcoming: true,
              onTap: () => context.push('/remedial'),
            ),
          );
        }
      }
    } catch (_) {
      // Safe catch if remedialProvider is not ready
    }

    final filteredItems = allItems
        .where((item) => item.dayOffset == _selectedFilterIndex)
        .toList();

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
      decoration: BoxDecoration(
        color: isDark ? colorScheme.surfaceContainer : colorScheme.surface,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: colorScheme.outline.withAlpha(isDark ? 70 : 40),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(isDark ? 25 : 6),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Section Header (Title & Subtitle)
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: colorScheme.primary.withAlpha(isDark ? 45 : 25),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                ),
                child: Icon(
                  Icons.timeline_rounded,
                  size: 20,
                  color: colorScheme.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'گاه‌شمار برنامه‌ها (Timeline)',
                      style: textTheme.titleMedium!.copyWith(
                        fontWeight: FontWeight.bold,
                        fontFamily: 'IRANYekan',
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'رویدادها و برنامه‌های پیش‌رو به ترتیب زمان',
                      style: textTheme.labelSmall!.copyWith(
                        color: colorScheme.onSurfaceVariant,
                        fontFamily: 'IRANSans',
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Day Filter Tabs (امروز / فردا / روزهای آینده)
          Row(
            children: [
              _buildFilterChip('امروز', 0, colorScheme, isDark),
              const SizedBox(width: 8),
              _buildFilterChip('فردا', 1, colorScheme, isDark),
              const SizedBox(width: 8),
              _buildFilterChip('روزهای آینده', 2, colorScheme, isDark),
            ],
          ),
          const SizedBox(height: 20),

          // Timeline Schedule Events List
          if (filteredItems.isNotEmpty)
            ListView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: filteredItems.length,
              itemBuilder: (context, index) {
                final item = filteredItems[index];
                final isLast = index == filteredItems.length - 1;
                return _buildTimelineCard(context, item, isLast, isDark);
              },
            )
          else
            Container(
              padding: const EdgeInsets.symmetric(vertical: 36),
              alignment: Alignment.center,
              child: Column(
                children: [
                  Icon(
                    Icons.event_available_rounded,
                    size: 44,
                    color: colorScheme.onSurfaceVariant.withAlpha(120),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'برنامه‌ای برای این روز ثبت نشده است',
                    style: textTheme.bodyMedium!.copyWith(
                      color: colorScheme.onSurfaceVariant,
                      fontFamily: 'IRANSans',
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(
    String label,
    int index,
    ColorScheme colorScheme,
    bool isDark,
  ) {
    final isSelected = _selectedFilterIndex == index;
    return ChoiceChip(
      label: Text(label),
      selected: isSelected,
      onSelected: (_) => setState(() => _selectedFilterIndex = index),
      selectedColor: colorScheme.primary,
      backgroundColor: isDark
          ? colorScheme.surfaceContainerHighest.withAlpha(60)
          : colorScheme.surfaceContainerHighest.withAlpha(120),
      labelStyle: TextStyle(
        fontFamily: 'IRANSans',
        fontSize: 12,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        color: isSelected ? Colors.white : colorScheme.onSurface,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        side: BorderSide(
          color: isSelected
              ? colorScheme.primary
              : colorScheme.outline.withAlpha(40),
        ),
      ),
    );
  }

  Widget _buildTimelineCard(
    BuildContext context,
    _TimelineScheduleItem item,
    bool isLast,
    bool isDark,
  ) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return Stack(
      clipBehavior: Clip.none,
      children: [
        // Event Card with vertical timeline line border on the right (RTL start)
        Container(
          margin: const EdgeInsets.only(right: 6),
          padding: const EdgeInsets.only(right: 18, bottom: 14),
          decoration: BoxDecoration(
            border: Border(
              right: BorderSide(
                color: isLast
                    ? Colors.transparent
                    : colorScheme.outline.withAlpha(isDark ? 60 : 40),
                width: 2,
              ),
            ),
          ),
          child: Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            child: InkWell(
              onTap: item.onTap,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: item.color.withAlpha(isDark ? 28 : 14),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                  border: Border.all(
                    color: item.color.withAlpha(isDark ? 70 : 40),
                    width: 1.2,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Time & Category Badges
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: item.color.withAlpha(isDark ? 40 : 25),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.schedule_rounded,
                                size: 13,
                                color: item.color,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                item.time,
                                style: TextStyle(
                                  fontFamily: 'IRANYekan',
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  color: item.color,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2.5,
                          ),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainerHighest
                                .withAlpha(isDark ? 80 : 160),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                          ),
                          child: Text(
                            item.category,
                            style: textTheme.labelSmall!.copyWith(
                              fontFamily: 'IRANSans',
                              fontSize: 10,
                              color: colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),

                    // Title and Subject Icon
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: item.color.withAlpha(isDark ? 40 : 25),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusMd,
                            ),
                          ),
                          child: Icon(item.icon, color: item.color, size: 18),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            item.title,
                            style: textTheme.bodyMedium!.copyWith(
                              fontWeight: FontWeight.bold,
                              fontFamily: 'IRANSans',
                              color: colorScheme.onSurface,
                            ),
                          ),
                        ),
                        if (item.onTap != null)
                          Icon(
                            Icons.arrow_forward_ios_rounded,
                            size: 13,
                            color: item.color.withAlpha(isDark ? 180 : 140),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),

                    // Teacher / Instructor Name
                    Row(
                      children: [
                        Icon(
                          Icons.person_outline_rounded,
                          size: 14,
                          color: colorScheme.onSurfaceVariant,
                        ),
                        const SizedBox(width: 5),
                        Text(
                          item.teacher,
                          style: textTheme.labelSmall!.copyWith(
                            fontFamily: 'IRANSans',
                            color: colorScheme.onSurfaceVariant,
                          ),
                        ),
                        if (item.isUpcoming) ...[
                          const Spacer(),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: JahatWorldColors.streak.withAlpha(
                                isDark ? 35 : 20,
                              ),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Text(
                              'به‌زودی',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 9.5,
                                fontWeight: FontWeight.bold,
                                color: JahatWorldColors.streak,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),

        // Timeline Node Indicator on the connecting line
        Positioned(
          top: 14,
          right: 0,
          child: Container(
            width: 14,
            height: 14,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: item.color,
              border: Border.all(color: colorScheme.surface, width: 2.5),
              boxShadow: [
                BoxShadow(
                  color: item.color.withAlpha(100),
                  blurRadius: 6,
                  spreadRadius: 1,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _TimelineScheduleItem {
  final String time;
  final String title;
  final String teacher;
  final String category;
  final Color color;
  final IconData icon;
  final int dayOffset;
  final bool isUpcoming;
  final VoidCallback? onTap;

  const _TimelineScheduleItem({
    required this.time,
    required this.title,
    required this.teacher,
    required this.category,
    required this.color,
    required this.icon,
    this.dayOffset = 0,
    this.isUpcoming = false,
    this.onTap,
  });
}
