import 'dotenv/config';
import {
  PrismaClient,
  UserRole,
  VideoStatus,
  ExamType,
  ExamDifficulty,
  PredefinedBossType,
  QuestionType,
  SubmissionType,
  SubmissionStatus,
  RoadmapNodeType,
  NodeUnlockType,
  AchievementConditionType,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting comprehensive database seed in @jahat/core-api...');

  // 1. Clean existing data in reverse dependency order
  console.log('🧹 Cleaning existing records...');
  await prisma.userInVideoAnswer.deleteMany({});
  await prisma.inVideoQuiz.deleteMany({});
  await prisma.videoChapter.deleteMany({});
  await prisma.videoComment.deleteMany({});
  await prisma.videoVote.deleteMany({});
  await prisma.transcriptChunk.deleteMany({});
  await prisma.mediaKey.deleteMany({});
  await prisma.mediaAsset.deleteMany({});
  await prisma.vote.deleteMany({});
  await prisma.message.deleteMany({});
  await prisma.stream.deleteMany({});
  await prisma.chat.deleteMany({});
  await prisma.userNodeProgress.deleteMany({});
  await prisma.userRoadmap.deleteMany({});
  await prisma.roadmapNode.deleteMany({});
  await prisma.roadmap.deleteMany({});
  await prisma.questionAnswer.deleteMany({});
  await prisma.examSubmission.deleteMany({});
  await prisma.examQuestion.deleteMany({});
  await prisma.exam.deleteMany({});
  await prisma.lessonProgress.deleteMany({});
  await prisma.commentVote.deleteMany({});
  await prisma.comment.deleteMany({});
  await prisma.courseLesson.deleteMany({});
  await prisma.courseChapter.deleteMany({});
  await prisma.certificate.deleteMany({});
  await prisma.orderItem.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.postAction.deleteMany({});
  await prisma.mediaAction.deleteMany({});
  await prisma.post.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.tag.deleteMany({});
  await prisma.testimonial.deleteMany({});
  await prisma.contact.deleteMany({});
  await prisma.book.deleteMany({});
  await prisma.podcast.deleteMany({});
  await prisma.course.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.contentCategory.deleteMany({});
  await prisma.courseGrade.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.pushSubscription.deleteMany({});
  await prisma.petState.deleteMany({});
  await prisma.deviceSession.deleteMany({});
  await prisma.device.deleteMany({});
  await prisma.otp.deleteMany({});
  await prisma.user.deleteMany({});

  // 2. Seed Users (Arush Admin & Arush User & Instructors & Students)
  console.log('👤 Seeding users (Arush Admin & Arush User)...');
  const arushAdmin = await prisma.user.create({
    data: {
      mobile: '09028628251',
      name: 'آروش (مدیر سیستم)',
      role: UserRole.ADMIN,
      avatar: '/images/hero.png',
    },
  });

  const arushUser = await prisma.user.create({
    data: {
      mobile: '09123456789',
      name: 'آروش (دانش‌آموز)',
      role: UserRole.USER,
      avatar: '/images/hero.png',
    },
  });

  const instructor1 = await prisma.user.create({
    data: {
      mobile: '09120000001',
      name: 'استاد مرتضی احمدی',
      role: UserRole.WRITER,
      avatar: '/images/about_hero.jpg',
    },
  });

  const instructor2 = await prisma.user.create({
    data: {
      mobile: '09120000002',
      name: 'استاد امین علوی',
      role: UserRole.WRITER,
      avatar: '/images/about_hero.jpg',
    },
  });

  const instructor3 = await prisma.user.create({
    data: {
      mobile: '09120000003',
      name: 'استاد سمیرا حسینی',
      role: UserRole.WRITER,
      avatar: '/images/about_hero.jpg',
    },
  });

  const instructor4 = await prisma.user.create({
    data: {
      mobile: '09120000004',
      name: 'استاد زهرا کمالی',
      role: UserRole.WRITER,
      avatar: '/images/about_hero.jpg',
    },
  });

  const student1 = await prisma.user.create({
    data: {
      mobile: '09121111111',
      name: 'علی محمدی',
      role: UserRole.USER,
      avatar: '/images/hero.png',
    },
  });

  const student2 = await prisma.user.create({
    data: {
      mobile: '09122222222',
      name: 'مریم رضایی',
      role: UserRole.USER,
      avatar: '/images/hero.png',
    },
  });

  // Pre-seed instant login OTPs (code: 123456) for easy testing
  const otpExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.otp.createMany({
    data: [
      { mobile: '09028628251', code: 123456, expiresAt: otpExpiry },
      { mobile: '09123456789', code: 123456, expiresAt: otpExpiry },
      { mobile: '09121111111', code: 123456, expiresAt: otpExpiry },
      { mobile: '09122222222', code: 123456, expiresAt: otpExpiry },
    ],
  });

  // 3. Seed Pet Companion States
  console.log('🐾 Seeding pet companion states...');
  await prisma.petState.create({
    data: {
      userId: arushUser.id,
      name: 'سیمرغ پروازی',
      level: 3,
      currentXp: 680,
      gems: 45,
      streakDays: 14,
      unlockedSkills: ['QUICK_SOLVE', 'FOCUS_SHIELD', 'TIME_FREEZE'],
      lastActiveDate: new Date(),
    },
  });

  await prisma.petState.create({
    data: {
      userId: arushAdmin.id,
      name: 'سیمرغ زرین',
      level: 10,
      currentXp: 5200,
      gems: 300,
      streakDays: 30,
      unlockedSkills: ['QUICK_SOLVE', 'FOCUS_SHIELD', 'TIME_FREEZE', 'OMNI_VISION'],
      lastActiveDate: new Date(),
    },
  });

  await prisma.petState.create({
    data: {
      userId: student1.id,
      name: 'سیمرغ',
      level: 2,
      currentXp: 350,
      gems: 25,
      streakDays: 7,
      unlockedSkills: ['QUICK_SOLVE', 'FOCUS_SHIELD'],
      lastActiveDate: new Date(),
    },
  });

  // 4. Seed Content Categories & Grades
  console.log('📚 Seeding content categories and grades...');
  const catOffice = await prisma.contentCategory.create({
    data: { name: 'مهارت‌های اداری', slug: 'office-skills', description: 'آموزش نرم‌افزارهای آفیس و امور اداری' },
  });
  const catProgramming = await prisma.contentCategory.create({
    data: { name: 'برنامه‌نویسی و وب', slug: 'programming-web', description: 'طراحی وب و مبانی توسعه نرم‌افزار' },
  });
  const catPractical = await prisma.contentCategory.create({
    data: { name: 'مهارت‌های کاربردی', slug: 'practical-skills', description: 'تایپ سریع و مهارت‌های عمومی کامپیوتر' },
  });
  const catMedia = await prisma.contentCategory.create({
    data: { name: 'هنر و رسانه دیجیتال', slug: 'media-art', description: 'طراحی گرافیک، فتوشاپ و تدوین ویدیو' },
  });

  const grade7 = await prisma.courseGrade.create({
    data: { name: 'Grade 7', slug: 'grade-7', description: 'پایه هفتم دوره اول متوسطه' },
  });
  const grade8 = await prisma.courseGrade.create({
    data: { name: 'Grade 8', slug: 'grade-8', description: 'پایه هشتم دوره اول متوسطه' },
  });
  const grade9 = await prisma.courseGrade.create({
    data: { name: 'Grade 9', slug: 'grade-9', description: 'پایه نهم دوره اول متوسطه' },
  });

  const sampleVideoUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';

  // 5. Seed Course 1: Office Skills (with Chapters, Lessons, MediaAssets, Quizzes, Exams, Roadmap)
  console.log('💻 Seeding Course 1: Office Skills & Roadmap...');
  const product1 = await prisma.product.create({
    data: {
      title: 'آموزش جامع مهارت‌های اداری و آفیس',
      slug: 'office-skills-course',
      description: 'یادگیری کاربردی نرم‌افزارهای Word، Excel و PowerPoint جهت آمادگی کامل برای ورود به بازار کار و انجام امور اداری.',
      price: 1500000,
      thumbnail: '/images/about_campus.jpg',
      type: 'COURSE',
      popularity: 95,
      categories: { connect: [{ id: catOffice.id }] },
    },
  });

  const course1 = await prisma.course.create({
    data: {
      productId: product1.id,
      instructorId: instructor1.id,
      categoryId: catOffice.id,
      gradeId: grade7.id,
      duration: '۶ هفته',
      targetAudience: '<p>مناسب برای دانش‌آموزان و دانشجویانی که قصد یادگیری تخصصی امور اداری و دفتری دارند.</p>',
      videoUrl: sampleVideoUrl,
      features: [
        { title: 'پروژه‌محور', description: 'انجام تمرینات واقعی اداری', cardColor: 'bg-[#ff7675]' },
        { title: 'مدرک معتبر', description: 'ارائه گواهی پایان دوره', cardColor: 'bg-[#55efc4]' },
        { title: 'پشتیبانی دائم', description: 'پاسخ به سوالات در سامانه', cardColor: 'bg-[#74b9ff]' },
      ],
      gallery: ['/images/about_hero.jpg', '/images/math_course_card.jpg'],
    },
  });

  // Chapter 1: Word
  const c1Ch1 = await prisma.courseChapter.create({
    data: {
      courseId: course1.id,
      title: 'فصل اول: مبانی کار با مایکروسافت ورد (Word)',
      description: 'آشنایی با محیط ورد و نگارش متون اداری',
      order: 1,
    },
  });

  const c1Lesson1 = await prisma.courseLesson.create({
    data: {
      chapterId: c1Ch1.id,
      title: 'جلسه ۱: ایجاد سند جدید و قالب‌بندی فونت‌ها',
      description: 'تنظیم حاشیه‌ها، انتخاب فونت‌های رسمی و قالب‌بندی پاراگراف‌ها',
      duration: 25,
      order: 1,
      videoUrl: sampleVideoUrl,
      isFreePreview: true,
    },
  });

  const c1Asset1 = await prisma.mediaAsset.create({
    data: {
      lessonId: c1Lesson1.id,
      title: 'جلسه ۱: ایجاد سند و قالب‌بندی در Word',
      originalFilename: 'word_lesson_01.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/about_campus.jpg',
      durationSec: 1500,
      fileSize: BigInt(185000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  await prisma.videoChapter.createMany({
    data: [
      { lessonId: c1Lesson1.id, title: 'معرفی محیط کاربری نرم‌افزار', startTime: 0, endTime: 180, order: 1 },
      { lessonId: c1Lesson1.id, title: 'تنظیم ابعاد و حاشیه‌های سند (Page Setup)', startTime: 180, endTime: 600, order: 2 },
      { lessonId: c1Lesson1.id, title: 'انتخاب قلم‌ها و استایل پاراگراف', startTime: 600, endTime: 1100, order: 3 },
      { lessonId: c1Lesson1.id, title: 'جمع‌بندی و کلیدهای میانبر استاندارد', startTime: 1100, endTime: 1500, order: 4 },
    ],
  });

  const c1Quiz1 = await prisma.inVideoQuiz.create({
    data: {
      lessonId: c1Lesson1.id,
      timestampSec: 120,
      question: 'برای تنظیم ابعاد صفحه و حاشیه‌های سند، از کدام زبانه استفاده می‌شود؟',
      type: 'MULTIPLE_CHOICE',
      options: [
        { id: 'opt1', text: 'Layout', isCorrect: true },
        { id: 'opt2', text: 'Insert', isCorrect: false },
        { id: 'opt3', text: 'Home', isCorrect: false },
        { id: 'opt4', text: 'Review', isCorrect: false },
      ],
      explanation: 'تنظیمات حاشیه (Margins) و اندازه کاغذ (Size) در تب Layout قرار دارند.',
      xpReward: 15,
    },
  });

  await prisma.inVideoQuiz.create({
    data: {
      lessonId: c1Lesson1.id,
      timestampSec: 650,
      question: 'کدام کلید میانبر برای ذخیره فایل سند در ورد استفاده می‌شود؟',
      type: 'MULTIPLE_CHOICE',
      options: [
        { id: 'opt1', text: 'Ctrl + S', isCorrect: true },
        { id: 'opt2', text: 'Ctrl + O', isCorrect: false },
        { id: 'opt3', text: 'Ctrl + N', isCorrect: false },
        { id: 'opt4', text: 'Ctrl + P', isCorrect: false },
      ],
      explanation: 'کلید میانبر Ctrl + S فایل جاری را ذخیره می‌کند.',
      xpReward: 15,
    },
  });

  await prisma.videoComment.create({
    data: {
      lessonId: c1Lesson1.id,
      userId: arushUser.id,
      timestampSec: 240,
      content: 'استاد چطور می‌توانیم فونت ایران‌یکان را به عنوان فونت پیش‌فرض کل اسناد تنظیم کنیم؟',
    },
  });

  const c1Lesson2 = await prisma.courseLesson.create({
    data: {
      chapterId: c1Ch1.id,
      title: 'جلسه ۲: جدول‌بندی و درج تصاویر در ورد',
      description: 'طراحی جداول گزارش‌نویسی و وارد کردن تصاویر و اشکال',
      duration: 30,
      order: 2,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c1Lesson2.id,
      title: 'جلسه ۲: جدول‌بندی و تصاویر در Word',
      originalFilename: 'word_lesson_02.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/about_campus.jpg',
      durationSec: 1800,
      fileSize: BigInt(210000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  await prisma.videoChapter.createMany({
    data: [
      { lessonId: c1Lesson2.id, title: 'ساخت و ادغام سلول‌های جدول', startTime: 0, endTime: 700, order: 1 },
      { lessonId: c1Lesson2.id, title: 'درج و ترازبندی تصاویر اداری', startTime: 700, endTime: 1300, order: 2 },
      { lessonId: c1Lesson2.id, title: 'طراحی هدر و فوتر سند', startTime: 1300, endTime: 1800, order: 3 },
    ],
  });

  await prisma.inVideoQuiz.create({
    data: {
      lessonId: c1Lesson2.id,
      timestampSec: 350,
      question: 'برای ادغام دو یا چند خانه از جدول در ورد، از کدام گزینه استفاده می‌شود؟',
      type: 'MULTIPLE_CHOICE',
      options: [
        { id: 'opt1', text: 'Merge Cells', isCorrect: true },
        { id: 'opt2', text: 'Split Cells', isCorrect: false },
        { id: 'opt3', text: 'Distribute Rows', isCorrect: false },
        { id: 'opt4', text: 'Align Top', isCorrect: false },
      ],
      explanation: 'گزینه Merge Cells در تب Table Layout برای ادغام خانه‌های مجاور به کار می‌رود.',
      xpReward: 20,
    },
  });

  // Chapter 2: Excel
  const c1Ch2 = await prisma.courseChapter.create({
    data: {
      courseId: course1.id,
      title: 'فصل دوم: اکسل کاربردی برای محاسبات اداری (Excel)',
      description: 'فرمول‌نویسی مقدماتی، تحلیل داده‌ها و نمودارها',
      order: 2,
    },
  });

  const c1Lesson3 = await prisma.courseLesson.create({
    data: {
      chapterId: c1Ch2.id,
      title: 'جلسه ۱: ساخت جداول و توابع SUM و AVERAGE',
      description: 'آشنایی با آدرس‌دهی سلول‌ها و فرمول‌نویسی جمع و میانگین',
      duration: 35,
      order: 1,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c1Lesson3.id,
      title: 'جلسه ۱: توابع پایه در Excel',
      originalFilename: 'excel_lesson_01.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/about_campus.jpg',
      durationSec: 2100,
      fileSize: BigInt(245000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  await prisma.videoChapter.createMany({
    data: [
      { lessonId: c1Lesson3.id, title: 'مفهوم ردیف، ستون و آدرس سلول', startTime: 0, endTime: 600, order: 1 },
      { lessonId: c1Lesson3.id, title: 'تابع محاسبه جمع (SUM)', startTime: 600, endTime: 1300, order: 2 },
      { lessonId: c1Lesson3.id, title: 'محاسبه میانگین و کار با اعداد اعشاری', startTime: 1300, endTime: 2100, order: 3 },
    ],
  });

  await prisma.inVideoQuiz.create({
    data: {
      lessonId: c1Lesson3.id,
      timestampSec: 720,
      question: 'فرمول صحیح جمع محدوده A1 تا A10 در اکسل کدام است؟',
      type: 'MULTIPLE_CHOICE',
      options: [
        { id: 'opt1', text: '=SUM(A1:A10)', isCorrect: true },
        { id: 'opt2', text: '=TOTAL(A1:A10)', isCorrect: false },
        { id: 'opt3', text: '=ADD(A1..A10)', isCorrect: false },
        { id: 'opt4', text: 'SUM(A1:A10)', isCorrect: false },
      ],
      explanation: 'تمام فرمول‌های اکسل با علامت مساوی شروع می‌شوند و تابع SUM برای جمع به کار می‌رود.',
      xpReward: 20,
    },
  });

  const c1Lesson4 = await prisma.courseLesson.create({
    data: {
      chapterId: c1Ch2.id,
      title: 'جلسه ۲: رسم نمودارهای آماری و گزارش‌گیری',
      description: 'ترسیم نمودارهای ستونی و دایره‌ای از روی داده‌های اداری',
      duration: 30,
      order: 2,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c1Lesson4.id,
      title: 'جلسه ۲: نمودارها در Excel',
      originalFilename: 'excel_lesson_02.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/about_campus.jpg',
      durationSec: 1800,
      fileSize: BigInt(215000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  // Exams for Course 1
  console.log('⚔️ Seeding Course 1 Exams (Mini-Exam & Boss Battle)...');
  const miniExam1 = await prisma.exam.create({
    data: {
      courseId: course1.id,
      title: 'آزمون کوییز ورد مقدماتی',
      description: 'سنجش تسلط بر ایجاد اسناد، فونت‌ها و جداول در Word',
      type: ExamType.MINI_EXAM,
      difficulty: ExamDifficulty.EASY,
      durationMin: 15,
      passScore: 60.0,
      xpReward: 80,
    },
  });

  const q1 = await prisma.examQuestion.create({
    data: {
      examId: miniExam1.id,
      questionText: 'کدام کلید میانبر برای ذخیره فایل در مایکروسافت ورد استفاده می‌شود؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['Ctrl + S', 'Ctrl + C', 'Ctrl + V', 'Ctrl + P'],
      correctAnswer: 'Ctrl + S',
      score: 1.0,
      damagePoints: 25,
      order: 1,
    },
  });

  const q2 = await prisma.examQuestion.create({
    data: {
      examId: miniExam1.id,
      questionText: 'برای درج جدول در یک سند ورد، از کدام زبانه استفاده می‌شود؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['Insert', 'Home', 'View', 'Layout'],
      correctAnswer: 'Insert',
      score: 1.0,
      damagePoints: 25,
      order: 2,
    },
  });

  const bossExam1 = await prisma.exam.create({
    data: {
      courseId: course1.id,
      title: 'نبرد غول محاسباتی: گوآلم ریاضی و اکسل',
      description: 'رویارویی با گولم ریاضی از طریق حل مسائل فرمول‌نویسی اکسل و گزارش‌گیری!',
      type: ExamType.BOSS_BATTLE,
      bossType: PredefinedBossType.MATH_GOLEM,
      difficulty: ExamDifficulty.MEDIUM,
      durationMin: 25,
      passScore: 75.0,
      xpReward: 250,
    },
  });

  const bq1 = await prisma.examQuestion.create({
    data: {
      examId: bossExam1.id,
      questionText: 'فرمول صحیح محاسبه میانگین سلول‌های A1 تا A10 در اکسل کدام است؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['=AVERAGE(A1:A10)', '=MEAN(A1:A10)', '=SUM(A1:A10)/2', '=AVG(A1:A10)'],
      correctAnswer: '=AVERAGE(A1:A10)',
      score: 2.0,
      damagePoints: 50,
      order: 1,
    },
  });

  const bq2 = await prisma.examQuestion.create({
    data: {
      examId: bossExam1.id,
      questionText: 'کدام علامت قبل از یک فرمول در اکسل الزامی است تا اکسل متوجه محاسبه شود؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['=', '#', '@', '$'],
      correctAnswer: '=',
      score: 2.0,
      damagePoints: 50,
      order: 2,
    },
  });

  // Roadmap & Roadmap Nodes for Course 1
  console.log('🗺️ Seeding Course 1 Roadmap & Skill Tree Nodes...');
  const roadmap1 = await prisma.roadmap.create({
    data: {
      courseId: course1.id,
      title: 'نقشه راه یادگیری مهارت‌های اداری',
      description: 'مسیر گام‌به‌گام و تعاملی برای تسلط بر ابزارهای آفیس',
      gradeId: grade7.id,
      isPublished: true,
      canvasConfig: { zoom: 1.0, centerX: 220, centerY: 350 },
    },
  });

  const c1Node1 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: c1Ch1.id,
      lessonId: c1Lesson1.id,
      title: 'مبانی ورد و قلم‌ها',
      description: 'آشنایی اولیه با محیط سند و فونت‌ها',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 1,
      positionX: 140,
      positionY: 80,
      xpReward: 50,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
    },
  });

  const c1Node2 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: c1Ch1.id,
      lessonId: c1Lesson2.id,
      title: 'جداول و تصاویر',
      description: 'قالب‌بندی حرفه‌ای اسناد اداری',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 2,
      positionX: 250,
      positionY: 180,
      xpReward: 60,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c1Node1.id,
    },
  });

  const c1Node3 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      examId: miniExam1.id,
      title: 'کوییز ورد',
      description: 'ارزیابی سریع آموخته‌های مبانی ورد',
      type: RoadmapNodeType.MINI_EXAM,
      order: 3,
      positionX: 180,
      positionY: 280,
      xpReward: 80,
      gemsReward: 10,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c1Node2.id,
    },
  });

  const c1Node4 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: c1Ch2.id,
      lessonId: c1Lesson3.id,
      title: 'ورود به اکسل',
      description: 'محاسبات پایه‌ای و فرمول‌های سریع',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 4,
      positionX: 120,
      positionY: 390,
      xpReward: 70,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c1Node3.id,
    },
  });

  const c1Node5 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      examId: bossExam1.id,
      title: 'نبرد گولم ریاضی اکسل',
      description: 'غول مرحله پایانی اکسل و تحلیل داده',
      type: RoadmapNodeType.BOSS_BATTLE,
      order: 5,
      positionX: 230,
      positionY: 500,
      xpReward: 250,
      gemsReward: 25,
      unlockType: NodeUnlockType.MIN_SCORE,
      unlockScore: 75.0,
      requiredNodeId: c1Node4.id,
    },
  });

  // 6. Seed Course 2: Web Design & Programming (HTML5, CSS3, Flexbox)
  console.log('🌐 Seeding Course 2: Web Programming & Design...');
  const product2 = await prisma.product.create({
    data: {
      title: 'طراحی وب‌سایت مدرن و اصول برنامه‌نویسی',
      slug: 'web-design-programming-course',
      description: 'آشنایی جامع با ساختار وب، طراحی صفحات وب با HTML5 و CSS3، فلکس‌باکس و یادگیری منطق برنامه‌نویسی.',
      price: 3200000,
      thumbnail: '/images/hero_geometry.jpg',
      type: 'COURSE',
      popularity: 98,
      categories: { connect: [{ id: catProgramming.id }] },
    },
  });

  const course2 = await prisma.course.create({
    data: {
      productId: product2.id,
      instructorId: instructor4.id,
      categoryId: catProgramming.id,
      gradeId: grade8.id,
      duration: '۸ هفته',
      targetAudience: '<p>علاقه‌مندان به دنیای توسعه وب و برنامه‌نویسی فرانت‌اند.</p>',
      videoUrl: sampleVideoUrl,
      features: [
        { title: 'کدنویسی واقعی', description: 'طراحی بیش از ۵ لندینگ‌پیج واکنش‌گرا', cardColor: 'bg-[#6c5ce7]' },
        { title: 'منتورینگ هفتگی', description: 'بررسی خط به خط کدها', cardColor: 'bg-[#00cec9]' },
      ],
      gallery: ['/images/about_hero.jpg'],
    },
  });

  const c2Ch1 = await prisma.courseChapter.create({
    data: {
      courseId: course2.id,
      title: 'فصل اول: ساختار و تگ‌های معنایی HTML5',
      description: 'آشنایی با موتور رندر وب و ساختار صفحات',
      order: 1,
    },
  });

  const c2Lesson1 = await prisma.courseLesson.create({
    data: {
      chapterId: c2Ch1.id,
      title: 'جلسه ۱: ساختار سند وب و عناصر معنایی HTML5',
      description: 'آشنایی با تگ‌های header, nav, main, section و فوتر',
      duration: 25,
      order: 1,
      videoUrl: sampleVideoUrl,
      isFreePreview: true,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c2Lesson1.id,
      title: 'جلسه ۱: ساختار HTML5',
      originalFilename: 'web_lesson_01.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/hero_geometry.jpg',
      durationSec: 1500,
      fileSize: BigInt(190000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  await prisma.videoChapter.createMany({
    data: [
      { lessonId: c2Lesson1.id, title: 'چگونه وب کار می‌کند؟', startTime: 0, endTime: 300, order: 1 },
      { lessonId: c2Lesson1.id, title: 'ساختار استاندارد سند HTML5', startTime: 300, endTime: 900, order: 2 },
      { lessonId: c2Lesson1.id, title: 'تگ‌های معنایی (Semantic Tags)', startTime: 900, endTime: 1500, order: 3 },
    ],
  });

  await prisma.inVideoQuiz.create({
    data: {
      lessonId: c2Lesson1.id,
      timestampSec: 450,
      question: 'کدام تگ برای نگهداری منوی ناوبری اصلی سایت در HTML5 استفاده می‌شود؟',
      type: 'MULTIPLE_CHOICE',
      options: [
        { id: 'opt1', text: '<nav>', isCorrect: true },
        { id: 'opt2', text: '<menu>', isCorrect: false },
        { id: 'opt3', text: '<navbar>', isCorrect: false },
        { id: 'opt4', text: '<links>', isCorrect: false },
      ],
      explanation: 'تگ استاندارد معنایی برای منوهای ناوبری <nav> است.',
      xpReward: 20,
    },
  });

  const c2Lesson2 = await prisma.courseLesson.create({
    data: {
      chapterId: c2Ch1.id,
      title: 'جلسه ۲: فرم‌های تعاملی و اینپوت‌ها',
      description: 'طراحی فرم ورود، ثبت‌نام و فیلدهای اعتبارسنجی',
      duration: 30,
      order: 2,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c2Lesson2.id,
      title: 'جلسه ۲: فرم‌های وب',
      originalFilename: 'web_lesson_02.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/hero_geometry.jpg',
      durationSec: 1800,
      fileSize: BigInt(220000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  const c2Ch2 = await prisma.courseChapter.create({
    data: {
      courseId: course2.id,
      title: 'فصل دوم: استایل‌دهی مدرن با CSS3 و فلکس‌باکس',
      description: 'قلم‌ها، مدل جعبه‌ای و چیدمان‌های واکنش‌گرا',
      order: 2,
    },
  });

  const c2Lesson3 = await prisma.courseLesson.create({
    data: {
      chapterId: c2Ch2.id,
      title: 'جلسه ۳: جعبه‌های CSS و Box Model',
      description: 'بررسی تخصصی margin, padding, border و ابعاد عناصر',
      duration: 35,
      order: 1,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c2Lesson3.id,
      title: 'جلسه ۳: مدل جعبه‌ای CSS',
      originalFilename: 'web_lesson_03.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/hero_geometry.jpg',
      durationSec: 2100,
      fileSize: BigInt(240000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  const c2Lesson4 = await prisma.courseLesson.create({
    data: {
      chapterId: c2Ch2.id,
      title: 'جلسه ۴: چیدمان با فلکس‌باکس (Flexbox)',
      description: 'چیدمان سطرها و ستون‌های واکنش‌گرا در موبایل و دسکتاپ',
      duration: 40,
      order: 2,
      videoUrl: sampleVideoUrl,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c2Lesson4.id,
      title: 'جلسه ۴: فلکس‌باکس CSS',
      originalFilename: 'web_lesson_04.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/hero_geometry.jpg',
      durationSec: 2400,
      fileSize: BigInt(260000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  // Exams for Course 2
  const miniExam2 = await prisma.exam.create({
    data: {
      courseId: course2.id,
      title: 'کوییز تگ‌ها و ساختار HTML5',
      description: 'ارزیابی تسلط بر ساختار صفحات و عناصر معنایی',
      type: ExamType.MINI_EXAM,
      difficulty: ExamDifficulty.EASY,
      durationMin: 15,
      passScore: 60.0,
      xpReward: 100,
    },
  });

  await prisma.examQuestion.create({
    data: {
      examId: miniExam2.id,
      questionText: 'کدام خصیصه در تگ <img> برای نمایش متن جایگزین الزامی است؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['alt', 'title', 'src', 'desc'],
      correctAnswer: 'alt',
      score: 1.0,
      damagePoints: 30,
      order: 1,
    },
  });

  const bossExam2 = await prisma.exam.create({
    data: {
      courseId: course2.id,
      title: 'نبرد اژدهای برداری: چالش فلکس‌باکس و واکنش‌گرایی',
      description: 'رویارویی با اژدهای وکتور از طریق حل معمای چیدمان واکنش‌گرا!',
      type: ExamType.BOSS_BATTLE,
      bossType: PredefinedBossType.VECTOR_DRAGON,
      difficulty: ExamDifficulty.HARD,
      durationMin: 30,
      passScore: 75.0,
      xpReward: 350,
    },
  });

  await prisma.examQuestion.create({
    data: {
      examId: bossExam2.id,
      questionText: 'کدام ویژگی در فلکس‌باکس جهت تراز عناصر در محور عمودی (Cross Axis) استفاده می‌شود؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['align-items', 'justify-content', 'flex-direction', 'align-content'],
      correctAnswer: 'align-items',
      score: 2.0,
      damagePoints: 60,
      order: 1,
    },
  });

  // Roadmap & Roadmap Nodes for Course 2
  const roadmap2 = await prisma.roadmap.create({
    data: {
      courseId: course2.id,
      title: 'نقشه راه یادگیری توسعه وب و فرانت‌اند',
      description: 'مسیر گام‌به‌گام از ساختار وب تا طراحی واکنش‌گرا',
      gradeId: grade8.id,
      isPublished: true,
      canvasConfig: { zoom: 1.0, centerX: 220, centerY: 350 },
    },
  });

  const c2Node1 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap2.id,
      chapterId: c2Ch1.id,
      lessonId: c2Lesson1.id,
      title: 'مبانی وب و HTML5',
      description: 'ساختار سند و تگ‌های اولیه',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 1,
      positionX: 150,
      positionY: 80,
      xpReward: 50,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
    },
  });

  const c2Node2 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap2.id,
      chapterId: c2Ch1.id,
      lessonId: c2Lesson2.id,
      title: 'فرم‌های تعاملی',
      description: 'ورودی‌ها و اعتبارسنجی کاربر',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 2,
      positionX: 250,
      positionY: 175,
      xpReward: 60,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c2Node1.id,
    },
  });

  const c2Node3 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap2.id,
      examId: miniExam2.id,
      title: 'کوییز HTML5',
      description: 'سنجش تگ‌های معنایی و ساختار',
      type: RoadmapNodeType.MINI_EXAM,
      order: 3,
      positionX: 175,
      positionY: 275,
      xpReward: 100,
      gemsReward: 10,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c2Node2.id,
    },
  });

  const c2Node4 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap2.id,
      chapterId: c2Ch2.id,
      lessonId: c2Lesson3.id,
      title: 'استایل‌دهی و Box Model',
      description: 'قلم‌ها، فواصل و مدل جعبه‌ای',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 4,
      positionX: 125,
      positionY: 380,
      xpReward: 70,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: c2Node3.id,
    },
  });

  const c2Node5 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap2.id,
      examId: bossExam2.id,
      title: 'نبرد اژدهای فلکس‌باکس',
      description: 'غول مرحله فلکس‌باکس و واکنش‌گرایی',
      type: RoadmapNodeType.BOSS_BATTLE,
      order: 5,
      positionX: 235,
      positionY: 490,
      xpReward: 350,
      gemsReward: 35,
      unlockType: NodeUnlockType.MIN_SCORE,
      unlockScore: 75.0,
      requiredNodeId: c2Node4.id,
    },
  });

  // 7. Seed Course 3: Touch Typing
  console.log('⌨️ Seeding Course 3: Touch Typing...');
  const product3 = await prisma.product.create({
    data: {
      title: 'دوره تخصصی تایپ ده‌انگشتی سریع',
      slug: 'touch-typing-course',
      description: 'آموزش علمی و عملی تایپ سریع و ده‌انگشتی بدون نگاه کردن به کیبورد جهت افزایش سرعت کار با رایانه.',
      price: 800000,
      thumbnail: '/images/about_hero.jpg',
      type: 'COURSE',
      popularity: 88,
      categories: { connect: [{ id: catPractical.id }] },
    },
  });

  const course3 = await prisma.course.create({
    data: {
      productId: product3.id,
      instructorId: instructor2.id,
      categoryId: catPractical.id,
      gradeId: grade8.id,
      duration: '۴ هفته',
      targetAudience: '<p>مناسب برای برنامه‌نویسان، نویسندگان، دانشجویان و کارمندان اداری.</p>',
      videoUrl: sampleVideoUrl,
    },
  });

  const c3Ch1 = await prisma.courseChapter.create({
    data: {
      courseId: course3.id,
      title: 'فصل اول: جای‌گیری انگشتان روی کیبورد',
      description: 'تسلط بر ردیف میانی و انگشتان راهنما',
      order: 1,
    },
  });

  const c3Lesson1 = await prisma.courseLesson.create({
    data: {
      chapterId: c3Ch1.id,
      title: 'جلسه ۱: آشنایی با کلیدهای برجسته F و J',
      duration: 20,
      order: 1,
      videoUrl: sampleVideoUrl,
      isFreePreview: true,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c3Lesson1.id,
      title: 'جلسه ۱: کلیدهای راهنمای کیبورد',
      originalFilename: 'typing_lesson_01.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/about_hero.jpg',
      durationSec: 1200,
      fileSize: BigInt(160000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  const roadmap3 = await prisma.roadmap.create({
    data: {
      courseId: course3.id,
      title: 'نقشه راه تایپ سریع ده‌انگشتی',
      description: 'مسیر مرحله‌به‌مرحله رسیدن به سرعت ۶۰ کلمه در دقیقه',
      gradeId: grade8.id,
      isPublished: true,
      canvasConfig: { zoom: 1.0, centerX: 200, centerY: 300 },
    },
  });

  await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap3.id,
      chapterId: c3Ch1.id,
      lessonId: c3Lesson1.id,
      title: 'ردیف میانی کیبورد',
      description: 'جای‌گیری پایه انگشتان',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 1,
      positionX: 180,
      positionY: 100,
      xpReward: 50,
      gemsReward: 5,
    },
  });

  // 8. Seed Course 4: Photoshop & Media
  console.log('🎨 Seeding Course 4: Photoshop & Media...');
  const product4 = await prisma.product.create({
    data: {
      title: 'ویرایش عکس و ویدیو با فتوشاپ',
      slug: 'photoshop-video-editing-course',
      description: 'تسلط بر فتوشاپ و اصول گرافیک دیجیتال جهت تولید محتوای بصری جذاب و خلاقانه.',
      price: 2800000,
      thumbnail: '/images/math_course_card.jpg',
      type: 'COURSE',
      popularity: 75,
      categories: { connect: [{ id: catMedia.id }] },
    },
  });

  const course4 = await prisma.course.create({
    data: {
      productId: product4.id,
      instructorId: instructor3.id,
      categoryId: catMedia.id,
      gradeId: grade9.id,
      duration: '۸ هفته',
      targetAudience: '<p>علاقه‌مندان به طراحی گرافیک و تولید محتوا.</p>',
      videoUrl: sampleVideoUrl,
    },
  });

  const c4Ch1 = await prisma.courseChapter.create({
    data: {
      courseId: course4.id,
      title: 'فصل اول: لایه‌ها، ماسک‌ها و ابزارهای انتخاب',
      description: 'مفاهیم بنیادی گرافیک شطرنجی',
      order: 1,
    },
  });

  const c4Lesson1 = await prisma.courseLesson.create({
    data: {
      chapterId: c4Ch1.id,
      title: 'جلسه ۱: آشنایی با پنل لایه‌ها و ابزار انتخاب سریع',
      duration: 30,
      order: 1,
      videoUrl: sampleVideoUrl,
      isFreePreview: true,
    },
  });

  await prisma.mediaAsset.create({
    data: {
      lessonId: c4Lesson1.id,
      title: 'جلسه ۱: لایه‌ها در فتوشاپ',
      originalFilename: 'photoshop_lesson_01.mp4',
      hlsMasterUrl: sampleVideoUrl,
      thumbnailUrl: '/images/math_course_card.jpg',
      durationSec: 1800,
      fileSize: BigInt(230000000),
      resolutions: ['360p', '480p', '720p', '1080p'],
      status: VideoStatus.READY,
      encodingProgress: 100,
    },
  });

  const roadmap4 = await prisma.roadmap.create({
    data: {
      courseId: course4.id,
      title: 'نقشه راه تسلط بر فتوشاپ و طراحی گرافیک',
      description: 'مسیر گام‌به‌گام از ادیت عکس تا طراحی پوستر',
      gradeId: grade9.id,
      isPublished: true,
      canvasConfig: { zoom: 1.0, centerX: 200, centerY: 300 },
    },
  });

  await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap4.id,
      chapterId: c4Ch1.id,
      lessonId: c4Lesson1.id,
      title: 'مبانی لایه‌ها و ماسک‌ها',
      description: 'ورود به دنیای گرافیک',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 1,
      positionX: 180,
      positionY: 100,
      xpReward: 50,
      gemsReward: 5,
    },
  });

  // 9. Seed Course Enrollment Orders for Arush User & Student 1
  console.log('💳 Seeding completed Orders & Enrollments for testing...');
  const arushOrder = await prisma.order.create({
    data: {
      userId: arushUser.id,
      totalPrice: 4700000,
      priceAfterDiscount: 4700000,
      status: 'COMPLETED',
      firstName: 'آروش',
      lastName: 'کاربر تست',
      phone: arushUser.mobile,
      items: {
        create: [
          { productId: product1.id, quantity: 1, price: 1500000 },
          { productId: product2.id, quantity: 1, price: 3200000 },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      userId: student1.id,
      totalPrice: 1500000,
      priceAfterDiscount: 1500000,
      status: 'COMPLETED',
      firstName: 'علی',
      lastName: 'محمدی',
      phone: student1.mobile,
      items: {
        create: [{ productId: product1.id, quantity: 1, price: 1500000 }],
      },
    },
  });

  // 10. Seed User Roadmap Progress & Skill Tree Progression for Arush User, Arush Admin & Student 1
  console.log('📊 Seeding UserRoadmap & Skill Tree node progress for Arush User & Admin...');

  // Course 1 Roadmap for Arush User
  const arushUserRoadmap1 = await prisma.userRoadmap.create({
    data: {
      userId: arushUser.id,
      roadmapId: roadmap1.id,
      status: 'IN_PROGRESS',
      currentOrder: 4,
    },
  });

  await prisma.userNodeProgress.createMany({
    data: [
      {
        userRoadmapId: arushUserRoadmap1.id,
        nodeId: c1Node1.id,
        userId: arushUser.id,
        status: 'COMPLETED',
        score: 100,
        stars: 3,
        attempts: 1,
        completedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
      {
        userRoadmapId: arushUserRoadmap1.id,
        nodeId: c1Node2.id,
        userId: arushUser.id,
        status: 'COMPLETED',
        score: 95,
        stars: 3,
        attempts: 1,
        completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        userRoadmapId: arushUserRoadmap1.id,
        nodeId: c1Node3.id,
        userId: arushUser.id,
        status: 'COMPLETED',
        score: 85,
        stars: 2,
        attempts: 1,
        completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
      {
        userRoadmapId: arushUserRoadmap1.id,
        nodeId: c1Node4.id,
        userId: arushUser.id,
        status: 'AVAILABLE',
        score: null,
        stars: 0,
        attempts: 0,
      },
      {
        userRoadmapId: arushUserRoadmap1.id,
        nodeId: c1Node5.id,
        userId: arushUser.id,
        status: 'LOCKED',
        score: null,
        stars: 0,
        attempts: 0,
      },
    ],
  });

  // Course 2 Roadmap for Arush User
  const arushUserRoadmap2 = await prisma.userRoadmap.create({
    data: {
      userId: arushUser.id,
      roadmapId: roadmap2.id,
      status: 'IN_PROGRESS',
      currentOrder: 2,
    },
  });

  await prisma.userNodeProgress.createMany({
    data: [
      {
        userRoadmapId: arushUserRoadmap2.id,
        nodeId: c2Node1.id,
        userId: arushUser.id,
        status: 'COMPLETED',
        score: 100,
        stars: 3,
        attempts: 1,
        completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
      {
        userRoadmapId: arushUserRoadmap2.id,
        nodeId: c2Node2.id,
        userId: arushUser.id,
        status: 'AVAILABLE',
        score: null,
        stars: 0,
      },
      {
        userRoadmapId: arushUserRoadmap2.id,
        nodeId: c2Node3.id,
        userId: arushUser.id,
        status: 'LOCKED',
        stars: 0,
      },
      {
        userRoadmapId: arushUserRoadmap2.id,
        nodeId: c2Node4.id,
        userId: arushUser.id,
        status: 'LOCKED',
        stars: 0,
      },
      {
        userRoadmapId: arushUserRoadmap2.id,
        nodeId: c2Node5.id,
        userId: arushUser.id,
        status: 'LOCKED',
        stars: 0,
      },
    ],
  });

  // Course 1 Roadmap for Arush Admin (fully completed for admin preview)
  const arushAdminRoadmap1 = await prisma.userRoadmap.create({
    data: {
      userId: arushAdmin.id,
      roadmapId: roadmap1.id,
      status: 'COMPLETED',
      currentOrder: 5,
    },
  });

  await prisma.userNodeProgress.createMany({
    data: [
      { userRoadmapId: arushAdminRoadmap1.id, nodeId: c1Node1.id, userId: arushAdmin.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
      { userRoadmapId: arushAdminRoadmap1.id, nodeId: c1Node2.id, userId: arushAdmin.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
      { userRoadmapId: arushAdminRoadmap1.id, nodeId: c1Node3.id, userId: arushAdmin.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
      { userRoadmapId: arushAdminRoadmap1.id, nodeId: c1Node4.id, userId: arushAdmin.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
      { userRoadmapId: arushAdminRoadmap1.id, nodeId: c1Node5.id, userId: arushAdmin.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
    ],
  });

  // Student 1 progress on Course 1
  const student1Roadmap = await prisma.userRoadmap.create({
    data: {
      userId: student1.id,
      roadmapId: roadmap1.id,
      status: 'IN_PROGRESS',
      currentOrder: 2,
    },
  });

  await prisma.userNodeProgress.createMany({
    data: [
      { userRoadmapId: student1Roadmap.id, nodeId: c1Node1.id, userId: student1.id, status: 'COMPLETED', score: 100, stars: 3, attempts: 1 },
      { userRoadmapId: student1Roadmap.id, nodeId: c1Node2.id, userId: student1.id, status: 'AVAILABLE', stars: 0 },
      { userRoadmapId: student1Roadmap.id, nodeId: c1Node3.id, userId: student1.id, status: 'LOCKED', stars: 0 },
      { userRoadmapId: student1Roadmap.id, nodeId: c1Node4.id, userId: student1.id, status: 'LOCKED', stars: 0 },
      { userRoadmapId: student1Roadmap.id, nodeId: c1Node5.id, userId: student1.id, status: 'LOCKED', stars: 0 },
    ],
  });

  // 11. Seed Lesson Playback Progress
  console.log('▶️ Seeding lesson playback progress...');
  await prisma.lessonProgress.createMany({
    data: [
      {
        userId: arushUser.id,
        lessonId: c1Lesson1.id,
        currentTime: 1500,
        progress: 100,
        completed: true,
      },
      {
        userId: arushUser.id,
        lessonId: c1Lesson2.id,
        currentTime: 1800,
        progress: 100,
        completed: true,
      },
      {
        userId: arushUser.id,
        lessonId: c1Lesson3.id,
        currentTime: 900,
        progress: 45,
        completed: false,
      },
      {
        userId: arushUser.id,
        lessonId: c2Lesson1.id,
        currentTime: 1500,
        progress: 100,
        completed: true,
      },
      {
        userId: student1.id,
        lessonId: c1Lesson1.id,
        currentTime: 1500,
        progress: 100,
        completed: true,
      },
    ],
  });

  // 12. Seed In-Video Quiz Answers & Exam Submissions for Arush User
  console.log('📝 Seeding in-video quiz answers & exam submissions...');
  await prisma.userInVideoAnswer.create({
    data: {
      userId: arushUser.id,
      quizId: c1Quiz1.id,
      selectedOpt: 'opt1',
      isCorrect: true,
      xpEarned: 15,
    },
  });

  const miniExamSub = await prisma.examSubmission.create({
    data: {
      examId: miniExam1.id,
      userId: arushUser.id,
      totalScore: 100,
      isPassed: true,
      status: SubmissionStatus.AUTO_GRADED,
      feedback: 'عملکرد عالی! تسلط بر مبانی ورد تأیید شد.',
    },
  });

  await prisma.questionAnswer.createMany({
    data: [
      {
        submissionId: miniExamSub.id,
        questionId: q1.id,
        selectedOption: 'Ctrl + S',
        scoreAwarded: 1.0,
        isCorrect: true,
      },
      {
        submissionId: miniExamSub.id,
        questionId: q2.id,
        selectedOption: 'Insert',
        scoreAwarded: 1.0,
        isCorrect: true,
      },
    ],
  });

  const bossExamSub = await prisma.examSubmission.create({
    data: {
      examId: bossExam1.id,
      userId: arushUser.id,
      assignedBoss: PredefinedBossType.MATH_GOLEM,
      assignedDiff: ExamDifficulty.MEDIUM,
      totalScore: 90,
      isPassed: true,
      bossDefeated: true,
      status: SubmissionStatus.AUTO_GRADED,
      feedback: 'تبریک! گولم ریاضی شکست داده شد و مهارت اکسل آزاد شد.',
    },
  });

  await prisma.questionAnswer.createMany({
    data: [
      {
        submissionId: bossExamSub.id,
        questionId: bq1.id,
        selectedOption: '=AVERAGE(A1:A10)',
        scoreAwarded: 2.0,
        isCorrect: true,
      },
      {
        submissionId: bossExamSub.id,
        questionId: bq2.id,
        selectedOption: '=',
        scoreAwarded: 2.0,
        isCorrect: true,
      },
    ],
  });

  // 13. Seed Chat Rooms & Messages for Testing (Arush User & Arush Admin)
  console.log('💬 Seeding chat rooms and messages for Arush...');

  // Chat 1: Support / Mentorship (Direct) for Arush User
  const chatSupport = await prisma.chat.create({
    data: {
      title: 'پشتیبانی و مشاوره آموزشی جهت',
      userId: arushUser.id,
      visibility: 'private',
      lastContext: {
        type: 'DIRECT',
        subtitle: 'پاسخگویی آنلاین و مشاوره تحصیلی',
        avatarUrl: '/images/about_hero.jpg',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatSupport.id,
        role: 'user',
        parts: [{ type: 'text', text: 'سلام وقتتون بخیر، من سوالی درباره مبحث توابع منطقی در اکسل داشتم.' }],
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
      },
      {
        chatId: chatSupport.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'سلام آروش عزیز! وقت شما هم بخیر. بفرمایید در کدام قسمت از توابع شرطی نیاز به راهنمایی داری؟' }],
        createdAt: new Date(Date.now() - 50 * 60 * 1000),
      },
      {
        chatId: chatSupport.id,
        role: 'user',
        parts: [{ type: 'text', text: 'در ترکیب تابع IF با AND برای صدور کارنامه، فرمول مدام ارور خطای ساختار می‌دهد.' }],
        createdAt: new Date(Date.now() - 40 * 60 * 1000),
      },
      {
        chatId: chatSupport.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'دقت داشته باش که در اکسل آرگومان‌های شرطی تابع AND داخل پرانتز قرار می‌گیرند، مثلا: \n`=IF(AND(A1>=10, B1>=10), "قبول", "مردود")`\nهمچنین مطمئن شو که از ویرگول یا سمیکالن مطابق تنظیمات ویندوزت استفاده می‌کنی.',
          },
        ],
        createdAt: new Date(Date.now() - 30 * 60 * 1000),
      },
      {
        chatId: chatSupport.id,
        role: 'user',
        parts: [{ type: 'text', text: 'بسیار عالی و دقیق بود، مشکلم کاملا حل شد. ممنون از پشتیبانی سریعتون!' }],
        createdAt: new Date(Date.now() - 15 * 60 * 1000),
      },
    ],
  });

  // Chat 2: AI Assistant "هدهد" (Direct) for Arush User
  const chatAi = await prisma.chat.create({
    data: {
      title: 'دستیار هوشمند جهت (هد‌هد)',
      userId: arushUser.id,
      visibility: 'private',
      lastContext: {
        type: 'AI',
        subtitle: 'مربی هوش مصنوعی ۲۴ ساعته',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatAi.id,
        role: 'user',
        parts: [{ type: 'text', text: 'مفهوم Flexbox در CSS رو به زبان خیلی ساده و خلاصه توضیح بده.' }],
        createdAt: new Date(Date.now() - 120 * 60 * 1000),
      },
      {
        chatId: chatAi.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'فلکس‌باکس (Flexbox) یک مدل چیدمان یک‌بعدی در CSS است که به شما کمک می‌کند عناصر را به آسانی در یک سطر یا ستون بچینید، فواصل میان آنها را تراز کنید و صفحات وب واکنش‌گرا و سازگار با گوشی‌های موبایل بسازید.\nدستور فعال‌سازی: `display: flex;`',
          },
        ],
        createdAt: new Date(Date.now() - 118 * 60 * 1000),
      },
      {
        chatId: chatAi.id,
        role: 'user',
        parts: [{ type: 'text', text: 'فرقش با Grid چیه؟' }],
        createdAt: new Date(Date.now() - 110 * 60 * 1000),
      },
      {
        chatId: chatAi.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'تفاوت اصلی در ابعاد است: فلکس‌باکس یک‌بعدی (سطر یا ستون) کار می‌کند و برای منوها و کارت‌ها عالی است. اما CSS Grid دو‌بعدی است و امکان چیدمان همزمان سطر و ستون مثل یک جدول کامل صفحه را به شما می‌دهد.',
          },
        ],
        createdAt: new Date(Date.now() - 108 * 60 * 1000),
      },
    ],
  });

  // Chat 2.5: Pet companion / Voice agent chat for Arush User
  const chatPetUser = await prisma.chat.create({
    data: {
      title: 'گفتگوی صوتی با جهت‌یار',
      userId: arushUser.id,
      visibility: 'private',
      lastContext: {
        type: 'AI',
        mode: 'voice',
        source: 'roadmap_pet',
        subtitle: 'همراه یادگیری و هوش مصنوعی',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatPetUser.id,
        role: 'user',
        parts: [{ type: 'text', text: 'سلام جهت‌یار! امروز چه مبحثی رو باید در نقشه راه تمرین کنم؟' }],
        attachments: [
          {
            url: '/api/v1/audio/sample_voice_01.m4a',
            name: 'sample_voice_01.m4a',
            type: 'VOICE',
            duration: 4,
            waveformSamples: [0.2, 0.4, 0.7, 0.5, 0.9, 0.6, 0.3, 0.8, 1.0, 0.7, 0.4, 0.6, 0.8, 0.3, 0.2],
            size: 45000,
          },
        ],
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
      {
        chatId: chatPetUser.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'سلام آروش عزیز! شما فصل اول مبانی ورد رو با موفقیت پشت سر گذاشتید. نوبت ورود به اکسل و یادگیری فرمول‌های SUM و میانگین است! 🚀',
          },
        ],
        createdAt: new Date(Date.now() - (3 * 60 * 60 * 1000 - 30 * 1000)),
      },
      {
        chatId: chatPetUser.id,
        role: 'user',
        parts: [{ type: 'text', text: 'عالیه، برای آزمون گولم محاسباتی چه نکاتی رو مرور کنم؟' }],
        attachments: [
          {
            url: '/api/v1/audio/sample_voice_02.m4a',
            name: 'sample_voice_02.m4a',
            type: 'VOICE',
            duration: 3,
            waveformSamples: [0.3, 0.5, 0.8, 0.6, 0.7, 0.9, 0.5, 0.4, 0.2],
            size: 38000,
          },
        ],
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        chatId: chatPetUser.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'حتماً اولویت‌بندی عملگرهای ریاضی و آدرس‌دهی دقیق سلول‌ها (مثل A1:A10) رو تمرین کن تا ضربه سنگینی به گولم وارد کنی! ⚔️',
          },
        ],
        createdAt: new Date(Date.now() - (2 * 60 * 60 * 1000 - 45 * 1000)),
      },
    ],
  });

  // Chat 3: Cohort Group Chat for Arush User
  const chatGroup = await prisma.chat.create({
    data: {
      title: 'انجمن دانشجویان طراحی وب و برنامه‌نویسی',
      userId: arushUser.id,
      visibility: 'public',
      lastContext: {
        type: 'GROUP',
        subtitle: '۳۵ دانش‌پژوه فعال',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatGroup.id,
        role: 'system',
        parts: [{ type: 'text', text: 'به گروه هم‌افزایی دانشجویان وب مؤسسه جهت خوش آمدید!' }],
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        chatId: chatGroup.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'سلام دوستان عزیز، تمرین مینی‌پروژه لندینگ‌پیج در بخش تکالیف بارگذاری شد.' }],
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        chatId: chatGroup.id,
        role: 'user',
        parts: [{ type: 'text', text: 'سلام استاد، آیا می‌توانیم از فونت‌های اختصاصی وزیرمتن هم در پروژه استفاده کنیم؟' }],
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
      {
        chatId: chatGroup.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'بله آروش جان، استفاده از فونت‌های فارسی استاندارد امتیاز مثبت دارد.' }],
        createdAt: new Date(Date.now() - 22 * 60 * 60 * 1000),
      },
    ],
  });

  // Chat 4: Official Announcements Channel for Arush User
  const chatChannel = await prisma.chat.create({
    data: {
      title: 'کانال رسمی اطلاع‌رسانی مؤسسه جهت',
      userId: arushUser.id,
      visibility: 'public',
      lastContext: {
        type: 'CHANNEL',
        subtitle: 'اخبار رسمی و رویدادهای آموزشی',
        avatarUrl: '/images/logo-icon-jahat.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatChannel.id,
        role: 'system',
        parts: [{ type: 'text', text: '📢 وبینار هفتگی بررسی بازار کار برنامه‌نویسی و آفیس روز پنج‌شنبه برگزار خواهد شد.' }],
        createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      },
      {
        chatId: chatChannel.id,
        role: 'system',
        parts: [{ type: 'text', text: '🏆 برگزیدگان آزمون غول‌های مهارتی این هفته در تالار افتخارات معرفی شدند!' }],
        createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
      },
    ],
  });

  // Chat Rooms for Arush Admin (Admin can test receiving and managing chats)
  const chatAdminSupport = await prisma.chat.create({
    data: {
      title: 'مرکز تیکت‌ها و پشتیبانی کاربران',
      userId: arushAdmin.id,
      visibility: 'private',
      lastContext: {
        type: 'DIRECT',
        subtitle: 'پنل مدیریت درخواست‌های دانشجویان',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatAdminSupport.id,
        role: 'user',
        parts: [{ type: 'text', text: 'مدیر محترم، درخواست بازبینی نمره آزمون ورد ثبت شد.' }],
        createdAt: new Date(Date.now() - 30 * 60 * 1000),
      },
      {
        chatId: chatAdminSupport.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'بررسی انجام شد و نمره تصحیح گردید.' }],
        createdAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    ],
  });

  const chatAdminChannel = await prisma.chat.create({
    data: {
      title: 'کانال رسمی مؤسسه جهت (مدیریت)',
      userId: arushAdmin.id,
      visibility: 'public',
      lastContext: {
        type: 'CHANNEL',
        subtitle: 'انتشار اطلاعیه‌ها و پیام‌های سراسری',
        avatarUrl: '/images/logo-icon-jahat.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatAdminChannel.id,
        role: 'system',
        parts: [{ type: 'text', text: 'کانال سراسری آماده انتشار پیام‌های عمومی به کاربران است.' }],
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    ],
  });

  // AI Assistant and Pet Agent chats for Arush Admin
  const chatAiAdmin = await prisma.chat.create({
    data: {
      title: 'دستیار هوشمند جهت (هد‌هد)',
      userId: arushAdmin.id,
      visibility: 'private',
      lastContext: {
        type: 'AI',
        subtitle: 'مربی هوش مصنوعی ۲۴ ساعته',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatAiAdmin.id,
        role: 'user',
        parts: [{ type: 'text', text: 'سلام هدهد! وضعیت آزمون‌ها و دوره‌های جدید رو برام خلاصه کن.' }],
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
      },
      {
        chatId: chatAiAdmin.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'سلام مدیر عزیز! تمام سرفصل‌های دوره‌های اداری و طراحی وب با موفقیت آماده شده‌اند و نقشه‌های راه در بوم یادگیری در دسترس کاربران قرار دارند. غول‌های مرحله نهایی نیز پیکربندی شده‌اند.',
          },
        ],
        createdAt: new Date(Date.now() - 58 * 60 * 1000),
      },
      {
        chatId: chatAiAdmin.id,
        role: 'user',
        parts: [{ type: 'text', text: 'درخت مهارت‌ها چطور؟' }],
        createdAt: new Date(Date.now() - 30 * 60 * 1000),
      },
      {
        chatId: chatAiAdmin.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'درخت مهارت‌ها نیز به صورت زنده و پویا به داده‌های نقشه راه متصل است و گره‌های وابستگی به درستی محاسبه می‌شوند.',
          },
        ],
        createdAt: new Date(Date.now() - 28 * 60 * 1000),
      },
    ],
  });

  const chatPetAdmin = await prisma.chat.create({
    data: {
      title: 'گفتگوی صوتی با جهت‌یار',
      userId: arushAdmin.id,
      visibility: 'private',
      lastContext: {
        type: 'AI',
        mode: 'voice',
        source: 'roadmap_pet',
        subtitle: 'همراه یادگیری و هوش مصنوعی',
        avatarUrl: '/images/hero.png',
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chatPetAdmin.id,
        role: 'user',
        parts: [{ type: 'text', text: 'سلام جهت‌یار! آماده تست سیستم یادگیری صوتی هستم.' }],
        attachments: [
          {
            url: '/api/v1/audio/sample_voice_admin.m4a',
            name: 'sample_voice_admin.m4a',
            type: 'VOICE',
            duration: 3,
            waveformSamples: [0.2, 0.6, 0.8, 0.5, 0.7, 0.9, 0.4, 0.3],
            size: 35000,
          },
        ],
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        chatId: chatPetAdmin.id,
        role: 'assistant',
        parts: [{ type: 'text', text: 'سلام آروش عزیز! سیستم گفتگوی هوشمند کاملاً فعال و متصل است. هر سؤالی در مورد دروس، نقشه راه یا مدیریت سامانه داری بپرس تا بررسی کنیم.',
          },
        ],
        createdAt: new Date(Date.now() - (2 * 60 * 60 * 1000 - 30 * 1000)),
      },
    ],
  });

  // 14. Seed Comments for Course 1
  console.log('💬 Seeding Course Comments...');
  const comment1 = await prisma.comment.create({
    data: {
      content: 'دوره فوق‌العاده با کیفیتی بود، تسلط استاد بر مباحث عالی بود.',
      type: 'course',
      connectId: course1.id,
      userId: arushUser.id,
      status: 'APPROVED',
      rating: 5,
    },
  });

  await prisma.comment.create({
    data: {
      content: 'ممنون از همراهی شما آروش عزیز، موفق باشید.',
      type: 'course',
      connectId: course1.id,
      userId: instructor1.id,
      parentId: comment1.id,
      status: 'APPROVED',
    },
  });

  await prisma.comment.create({
    data: {
      content: 'سرفصل‌ها بسیار کامل و کاربردی برای بازار کار بودند.',
      type: 'course',
      connectId: course1.id,
      userId: student2.id,
      status: 'APPROVED',
      rating: 5,
    },
  });

  // 15. Seed Books & Podcasts
  console.log('📖 Seeding Books & Podcasts...');
  const bookCategory = await prisma.contentCategory.create({
    data: { name: 'کتاب‌های آموزشی', slug: 'educational-books' },
  });

  await prisma.product.create({
    data: {
      title: 'راهنمای جامع نرم‌افزارهای اداری و آفیس',
      slug: 'comprehensive-office-software-guide',
      description: 'یک راهنمای کاملاً تصویری و کاربردی برای یادگیری نرم‌افزارهای ورد، اکسل و پاورپوینت.',
      price: 1200000,
      thumbnail: '/images/math_course_card.jpg',
      type: 'BOOK',
      books: {
        create: {
          author: 'استاد مرتضی احمدی',
          pages: 220,
          categoryId: bookCategory.id,
        },
      },
    },
  });

  const podcastCategory = await prisma.contentCategory.create({
    data: { name: 'پادکست‌های آموزشی', slug: 'education-podcasts' },
  });

  await prisma.product.create({
    data: {
      title: 'پادکست مسیر جهت - شماره ۱: مهارت‌های کلیدی برای نسل جدید',
      slug: 'podcast-masar-jahat-1',
      description: 'در این اپیزود، به بررسی چرخه آموزشی جهت و نحوه انتخاب مهارت‌های کاربردی می‌پردازیم.',
      price: 0,
      thumbnail: '/images/hero_geometry.jpg',
      type: 'PODCAST',
      podcasts: {
        create: {
          host: 'استاد امین علوی',
          episodes: 1,
          categoryId: podcastCategory.id,
        },
      },
    },
  });

  // 16. Seed Testimonials
  await prisma.testimonial.createMany({
    data: [
      {
        name: 'آروش محمدی',
        role: 'دانش‌آموز دوره طراحی وب و آفیس',
        content: 'مؤسسه جهت فرآیند یادگیری رو برای من کاملاً جذاب کرد. سیستم نقشه راه و نبرد غول‌ها انگیزه زیادی برای اتمام دروس به من داد.',
        avatar: '/images/hero.png',
      },
      {
        name: 'سارا حسینی',
        role: 'کارآموز بخش تولید محتوا',
        content: 'توی دوره فتوشاپ شرکت کردم و بعدش با گزینش به عنوان نخبه وارد کارآموزی جهت شدم.',
        avatar: '/images/about_hero.jpg',
      },
    ],
  });

  // 17. Seed Blog Categories & Posts
  const blogCategory = await prisma.category.create({
    data: { name: 'مهارت‌های کاربردی', slug: 'blog-practical-skills' },
  });
  const blogTag = await prisma.tag.create({
    data: { name: 'آفیس', slug: 'office-tag' },
  });

  await prisma.post.create({
    data: {
      title: 'چرا یادگیری مهارت‌های اداری (آفیس) برای هر دانش‌آموزی ضروری است؟',
      slug: 'why-office-skills-are-essential',
      excerpt: 'بررسی اهمیت تسلط بر ورد، اکسل و پاورپوینت در دوران تحصیل و آمادگی برای ورود به بازار کار.',
      content: '<h2>مقدمه‌ای بر مهارت‌های اداری</h2><p>امروزه تسلط بر ابزارهای اداری یک ضرورت است...</p>',
      authorId: instructor1.id,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      categories: { connect: [{ id: blogCategory.id }] },
      tags: { connect: [{ id: blogTag.id }] },
    },
  });

  // 18. Seed Achievements & Badges catalog (idempotent by stable code)
  console.log('?? Seeding achievements catalog...');
  const achievementSeed = [
    {
      code: 'FIRST_EXAM',
      title: 'اولین آزمون',
      description: 'شرکت در اولین آزمون و ثبت نمره اولیه در سامانه جهت',
      icon: 'quiz_rounded',
      color: '#3B82F6',
      xpReward: 50,
      gemsReward: 5,
      conditionType: AchievementConditionType.EXAMS_COMPLETED,
      conditionValue: 1,
      order: 1,
    },
    {
      code: 'STREAK_7_DAYS',
      title: 'استمرار طلایی',
      description: '۷ روز مطالعه مداوم و حفظ استمرار یادگیری روزانه',
      icon: 'local_fire_department_rounded',
      color: '#F97316',
      xpReward: 100,
      gemsReward: 10,
      conditionType: AchievementConditionType.STREAK_DAYS,
      conditionValue: 7,
      order: 2,
    },
    {
      code: 'BOSS_SLAYER',
      title: 'شکارچی غول',
      description: 'شکست دادن اولین غول مرحله و پیروزی در باس‌بتل درسی',
      icon: 'shield_rounded',
      color: '#8B5CF6',
      xpReward: 150,
      gemsReward: 15,
      conditionType: AchievementConditionType.BOSSES_DEFEATED,
      conditionValue: 1,
      order: 3,
    },
    {
      code: 'FAST_LEARNER',
      title: 'یادگیرنده سریع',
      description: 'پایان موفق ۵ درس در مسیر آموزشی جهش تحصیلی',
      icon: 'bolt_rounded',
      color: '#EAB308',
      xpReward: 75,
      gemsReward: 5,
      conditionType: AchievementConditionType.LESSONS_COMPLETED,
      conditionValue: 5,
      order: 4,
    },
    {
      code: 'BOOKWORM',
      title: 'کتاب‌خوان',
      description: 'ثبت بیش از ۱۰ ساعت زمان مفید مطالعه در سامانه',
      icon: 'auto_stories_rounded',
      color: '#10B981',
      xpReward: 120,
      gemsReward: 10,
      conditionType: AchievementConditionType.STUDY_MINUTES,
      conditionValue: 600,
      order: 5,
    },
    {
      code: 'TOP_RANK',
      title: 'رتبه برتر',
      description: 'قرار گرفتن در میان ۵ نفر برتر جدول امتیازات هفتگی',
      icon: 'emoji_events_rounded',
      color: '#FFB703',
      xpReward: 200,
      gemsReward: 20,
      conditionType: AchievementConditionType.LEADERBOARD_RANK,
      conditionValue: 5,
      order: 6,
    },
    {
      code: 'PERFECT_SCORE',
      title: 'نمره کامل',
      description: 'کسب نمره ۱۰۰٪ و پاسخ درست به تمام سوالات یک آزمون',
      icon: 'star_rounded',
      color: '#EC4899',
      xpReward: 100,
      gemsReward: 10,
      conditionType: AchievementConditionType.PERFECT_SCORE,
      conditionValue: 1,
      order: 7,
    },
    {
      code: 'STREAK_30_DAYS',
      title: 'قهرمان استمرار',
      description: 'یک ماه (۳۰ روز) مطالعه روزانه پیوسته و بدون وقفه',
      icon: 'military_tech_rounded',
      color: '#6366F1',
      xpReward: 300,
      gemsReward: 30,
      conditionType: AchievementConditionType.STREAK_DAYS,
      conditionValue: 30,
      order: 8,
    },
  ];

  for (const achievement of achievementSeed) {
    await prisma.achievement.upsert({
      where: { code: achievement.code },
      update: achievement,
      create: achievement,
    });
  }

  // 19. Seed default Settings
  await prisma.setting.upsert({
    where: { key: 'site_title' },
    update: { value: 'مؤسسه آموزشی جهش استعدادها (جهت)' },
    create: { key: 'site_title', value: 'مؤسسه آموزشی جهش استعدادها (جهت)' },
  });

  await prisma.setting.upsert({
    where: { key: 'gamification_enabled' },
    update: { value: 'true' },
    create: { key: 'gamification_enabled', value: 'true' },
  });

  console.log('✅ Core API Database seeded successfully with Arush Admin, Arush User, Chats, Courses, Chapters, Lessons, Videos, Roadmaps, and Skill Trees!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
