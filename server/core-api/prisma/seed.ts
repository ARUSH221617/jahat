import 'dotenv/config';
import {
  PrismaClient,
  UserRole,
  ExamType,
  ExamDifficulty,
  PredefinedBossType,
  QuestionType,
  SubmissionType,
  RoadmapNodeType,
  NodeUnlockType,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed in @jahat/core-api...');

  // 1. Clean existing data in reverse dependency order
  console.log('🧹 Cleaning existing records...');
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
  await prisma.user.deleteMany({});

  // 2. Seed Users
  console.log('👤 Seeding users...');
  const admin = await prisma.user.create({
    data: {
      mobile: '09028628251',
      name: 'Arush Admin',
      role: UserRole.ADMIN,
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

  // 3. Seed Pet states for students
  console.log('🐾 Seeding pet companion states...');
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

  await prisma.petState.create({
    data: {
      userId: student2.id,
      name: 'هما',
      level: 1,
      currentXp: 100,
      gems: 10,
      streakDays: 3,
      unlockedSkills: ['BASIC_INSIGHT'],
      lastActiveDate: new Date(),
    },
  });

  // 4. Seed Content Categories & Grades
  console.log('📚 Seeding content categories and grades...');
  const catOffice = await prisma.contentCategory.create({
    data: { name: 'مهارت‌های اداری', slug: 'office-skills', description: 'آموزش نرم‌افزارهای آفیس و اداری' },
  });
  const catPractical = await prisma.contentCategory.create({
    data: { name: 'مهارت‌های کاربردی', slug: 'practical-skills', description: 'تایپ سریع و مهارت‌های عمومی کامپیوتر' },
  });
  const catMedia = await prisma.contentCategory.create({
    data: { name: 'هنر و رسانه', slug: 'media-art', description: 'طراحی گرافیک، فتوشاپ و تدوین ویدیو' },
  });
  const catProgramming = await prisma.contentCategory.create({
    data: { name: 'برنامه‌نویسی و وب', slug: 'programming-web', description: 'طراحی وب و مبانی کدنویسی' },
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

  // 5. Seed Course 1: Office Skills (with Chapters, Lessons, Exams, Roadmap)
  console.log('💻 Seeding Course 1: Office Skills & Roadmap...');
  const product1 = await prisma.product.create({
    data: {
      title: 'آموزش جامع مهارت‌های اداری (آفیس)',
      slug: 'office-skills-course',
      description: 'یادگیری کاربردی نرم‌افزارهای Word، Excel و PowerPoint جهت آمادگی کامل برای ورود به بازار کار و انجام امور اداری.',
      price: 1500000,
      thumbnail: '/images/hero.png',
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
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      features: [
        { title: 'پروژه‌محور', description: 'انجام تمرینات واقعی اداری', cardColor: 'bg-[#ff7675]' },
        { title: 'مدرک معتبر', description: 'ارائه گواهی پایان دوره', cardColor: 'bg-[#55efc4]' },
        { title: 'پشتیبانی دائم', description: 'پاسخ به سوالات در سامانه', cardColor: 'bg-[#74b9ff]' },
      ],
      gallery: ['/images/about_hero.jpg', '/images/bg-logo-patern.jpg'],
    },
  });

  // Chapters & Lessons for Course 1
  const ch1 = await prisma.courseChapter.create({
    data: {
      courseId: course1.id,
      title: 'فصل اول: مبانی کار با مایکروسافت ورد (Word)',
      description: 'آشنایی با محیط ورد و نگارش متون اداری',
      order: 1,
    },
  });

  const lesson1 = await prisma.courseLesson.create({
    data: {
      chapterId: ch1.id,
      title: 'جلسه ۱: ایجاد سند جدید و قالب‌بندی فونت‌ها',
      description: 'تنظیم حاشیه‌ها، انتخاب فونت‌های رسمی و قالب‌بندی پاراگراف‌ها',
      duration: 25,
      order: 1,
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      isFreePreview: true,
    },
  });

  const lesson2 = await prisma.courseLesson.create({
    data: {
      chapterId: ch1.id,
      title: 'جلسه ۲: جدول‌بندی و درج تصاویر در ورد',
      description: 'طراحی جداول گزارش‌نویسی و وارد کردن تصاویر و نمودارها',
      duration: 35,
      order: 2,
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
    },
  });

  const ch2 = await prisma.courseChapter.create({
    data: {
      courseId: course1.id,
      title: 'فصل دوم: اکسل کاربردی برای محاسبات اداری (Excel)',
      description: 'فرمول‌نویسی مقدماتی و مدیریت داده‌ها',
      order: 2,
    },
  });

  const lesson3 = await prisma.courseLesson.create({
    data: {
      chapterId: ch2.id,
      title: 'جلسه ۱: ساخت جداول و توابع SUM و AVERAGE',
      description: 'آشنایی با سلول‌ها و فرمول‌نویسی جمع و میانگین',
      duration: 40,
      order: 1,
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
    },
  });

  const lesson4 = await prisma.courseLesson.create({
    data: {
      chapterId: ch2.id,
      title: 'جلسه ۲: رسم نمودارهای آماری',
      description: 'ترسیم نمودارهای میله‌ای و دایره‌ای از روی داده‌های فروش',
      duration: 30,
      order: 2,
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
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

  await prisma.examQuestion.create({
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

  await prisma.examQuestion.create({
    data: {
      examId: miniExam1.id,
      questionText: 'برای درج جدول در یک سند ورد، از کدام زبانه استفاده می‌شود؟',
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.IN_APP_INPUT,
      options: ['Home', 'Insert', 'View', 'Layout'],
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

  await prisma.examQuestion.create({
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

  await prisma.examQuestion.create({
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
  console.log('🗺️ Seeding Course 1 Duolingo-style Roadmap Nodes...');
  const roadmap1 = await prisma.roadmap.create({
    data: {
      courseId: course1.id,
      title: 'نقشه راه یادگیری مهارت‌های اداری',
      description: 'مسیر گام‌به‌گام و گیمیفای‌شده تسلط بر آفیس',
      gradeId: grade7.id,
      isPublished: true,
      canvasConfig: { zoom: 1.0, centerX: 200, centerY: 300 },
    },
  });

  const node1 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: ch1.id,
      lessonId: lesson1.id,
      title: 'مبانی ورد و قلم‌ها',
      description: 'آشنایی اولیه با محیط سند و فونت‌ها',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 1,
      positionX: 150,
      positionY: 80,
      xpReward: 50,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
    },
  });

  const node2 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: ch1.id,
      lessonId: lesson2.id,
      title: 'جداول و تصاویر',
      description: 'قالب‌بندی حرفه‌ای اسناد اداری',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 2,
      positionX: 250,
      positionY: 180,
      xpReward: 50,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: node1.id,
    },
  });

  const node3 = await prisma.roadmapNode.create({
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
      requiredNodeId: node2.id,
    },
  });

  const node4 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      chapterId: ch2.id,
      lessonId: lesson3.id,
      title: 'ورود به اکسل',
      description: 'محاسبات پایه‌ای و فرمول‌های سریع',
      type: RoadmapNodeType.VIDEO_LESSON,
      order: 4,
      positionX: 120,
      positionY: 380,
      xpReward: 60,
      gemsReward: 5,
      unlockType: NodeUnlockType.PREVIOUS_COMPLETED,
      requiredNodeId: node3.id,
    },
  });

  const node5 = await prisma.roadmapNode.create({
    data: {
      roadmapId: roadmap1.id,
      examId: bossExam1.id,
      title: 'نبرد گولم ریاضی اکسل',
      description: 'غول مرحله پایانی اکسل و تحلیل داده',
      type: RoadmapNodeType.BOSS_BATTLE,
      order: 5,
      positionX: 220,
      positionY: 480,
      xpReward: 250,
      gemsReward: 25,
      unlockType: NodeUnlockType.MIN_SCORE,
      unlockScore: 75.0,
      requiredNodeId: node4.id,
    },
  });

  // Student 1 UserRoadmap & Node Progress
  console.log('📊 Seeding Student 1 UserRoadmap & Progress...');
  const userRoadmap1 = await prisma.userRoadmap.create({
    data: {
      userId: student1.id,
      roadmapId: roadmap1.id,
      status: 'IN_PROGRESS',
      currentOrder: 2,
    },
  });

  await prisma.userNodeProgress.createMany({
    data: [
      {
        userRoadmapId: userRoadmap1.id,
        nodeId: node1.id,
        userId: student1.id,
        status: 'COMPLETED',
        score: 100,
        stars: 3,
        attempts: 1,
        completedAt: new Date(),
      },
      {
        userRoadmapId: userRoadmap1.id,
        nodeId: node2.id,
        userId: student1.id,
        status: 'AVAILABLE',
        score: null,
        stars: 0,
        attempts: 0,
      },
      {
        userRoadmapId: userRoadmap1.id,
        nodeId: node3.id,
        userId: student1.id,
        status: 'LOCKED',
        stars: 0,
      },
      {
        userRoadmapId: userRoadmap1.id,
        nodeId: node4.id,
        userId: student1.id,
        status: 'LOCKED',
        stars: 0,
      },
      {
        userRoadmapId: userRoadmap1.id,
        nodeId: node5.id,
        userId: student1.id,
        status: 'LOCKED',
        stars: 0,
      },
    ],
  });

  // Lesson Progress for student 1
  await prisma.lessonProgress.create({
    data: {
      userId: student1.id,
      lessonId: lesson1.id,
      currentTime: 1500,
      progress: 100,
      completed: true,
    },
  });

  // 6. Seed Course 2: Touch Typing
  console.log('⌨️ Seeding Course 2: Touch Typing...');
  const product2 = await prisma.product.create({
    data: {
      title: 'دوره تخصصی تایپ ده‌انگشتی سریع',
      slug: 'touch-typing-course',
      description: 'آموزش علمی و عملی تایپ سریع و ده‌انگشتی بدون نگاه کردن به کیبورد جهت افزایش چشمگیر سرعت و بهره‌وری.',
      price: 800000,
      thumbnail: '/images/about_hero.jpg',
      type: 'COURSE',
      popularity: 88,
      categories: { connect: [{ id: catPractical.id }] },
    },
  });

  const course2 = await prisma.course.create({
    data: {
      productId: product2.id,
      instructorId: instructor2.id,
      categoryId: catPractical.id,
      gradeId: grade8.id,
      duration: '۴ هفته',
      targetAudience: '<p>مناسب برای برنامه‌نویسان، نویسندگان، دانشجویان و کارمندان اداری.</p>',
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      features: [
        { title: 'تضمین سرعت', description: 'رسیدن به سرعت بالای ۵۰ کلمه در دقیقه', cardColor: 'bg-[#fab1a0]' },
        { title: 'تمرینات روزانه', description: 'نرم‌افزارهای کمکی تایپ', cardColor: 'bg-[#a29bfe]' },
      ],
      gallery: ['/images/about_hero.jpg'],
    },
  });

  const chTyping1 = await prisma.courseChapter.create({
    data: {
      courseId: course2.id,
      title: 'فصل اول: جای‌گیری انگشتان روی کیبورد',
      description: 'تسلط بر ردیف میانی',
      order: 1,
    },
  });

  await prisma.courseLesson.create({
    data: {
      chapterId: chTyping1.id,
      title: 'آشنایی با کلیدهای F و J',
      duration: 20,
      order: 1,
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      isFreePreview: true,
    },
  });

  // 7. Seed Course 3: Photoshop & Video Editing
  console.log('🎨 Seeding Course 3: Photoshop...');
  const product3 = await prisma.product.create({
    data: {
      title: 'ویرایش عکس و ویدیو با فتوشاپ و ابزارهای مرتبط',
      slug: 'photoshop-video-editing-course',
      description: 'تسلط بر نرم‌افزار محبوب فتوشاپ و اصول تدوین ویدیو جهت تولید محتوای بصری جذاب و خلاقانه.',
      price: 2800000,
      thumbnail: '/images/bg-logo-patern.jpg',
      type: 'COURSE',
      popularity: 75,
      categories: { connect: [{ id: catMedia.id }] },
    },
  });

  await prisma.course.create({
    data: {
      productId: product3.id,
      instructorId: instructor3.id,
      categoryId: catMedia.id,
      gradeId: grade9.id,
      duration: '۸ هفته',
      targetAudience: '<p>علاقه‌مندان به طراحی گرافیک، ادمین‌های شبکه‌های اجتماعی و تولیدکنندگان محتوا.</p>',
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
    },
  });

  // 8. Seed Course 4: Web Design & Programming
  console.log('🌐 Seeding Course 4: Web Programming...');
  const product4 = await prisma.product.create({
    data: {
      title: 'طراحی وب‌سایت و اصول برنامه‌نویسی مقدماتی',
      slug: 'web-design-programming-course',
      description: 'آشنایی با مبانی وب، طراحی صفحات وب با HTML و CSS و یادگیری مفاهیم و منطق پایه‌ای برنامه‌نویسی.',
      price: 3500000,
      thumbnail: '/images/hero.png',
      type: 'COURSE',
      popularity: 92,
      categories: { connect: [{ id: catProgramming.id }] },
    },
  });

  await prisma.course.create({
    data: {
      productId: product4.id,
      instructorId: instructor4.id,
      categoryId: catProgramming.id,
      gradeId: grade7.id,
      duration: '۱۰ هفته',
      targetAudience: '<p>دانش‌آموزان و دانشجویانی که قصد دارند وارد دنیای برنامه‌نویسی و طراحی وب شوند.</p>',
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
    },
  });

  // 9. Seed Comments for Course 1
  const comment1 = await prisma.comment.create({
    data: {
      content: 'دوره فوق‌العاده با کیفیتی بود، تسلط استاد بر مباحث عالی بود.',
      type: 'course',
      connectId: course1.id,
      userId: student1.id,
      status: 'APPROVED',
      rating: 5,
    },
  });

  await prisma.comment.create({
    data: {
      content: 'ممنون از نظر شما علی عزیز، موفق باشید.',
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

  // 10. Seed Books & Podcasts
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
      thumbnail: '/images/hero.png',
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
      thumbnail: '/images/hero.png',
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

  // 11. Seed Testimonials
  await prisma.testimonial.createMany({
    data: [
      {
        name: 'محمد مهدی علیزاده',
        role: 'دانش‌آموز دوره طراحی وب',
        content: 'مؤسسه جهت فرآیند یادگیری رو برای من کاملاً دگرگون کرد. بعد از دوره طراحی وب، وارد پروژه‌های واقعی شدم.',
        avatar: '/images/about_hero.jpg',
      },
      {
        name: 'سارا حسینی',
        role: 'کارآموز بخش تولید محتوا',
        content: 'توی دوره فتوشاپ شرکت کردم و بعدش با گزینش به عنوان نخبه وارد کارآموزی جهت شدم.',
        avatar: '/images/about_hero.jpg',
      },
    ],
  });

  // 12. Seed Blog Categories & Posts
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

  // 13. Seed default Settings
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

  console.log('✅ Core API Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
