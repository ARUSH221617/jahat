import "dotenv/config";
import { db } from "../src/lib/db";
import { UserRole } from "@prisma/client";

async function main() {
  console.log("Start seeding PostgreSQL database...");

  console.log("Cleaning up database...");
  await db.comment.deleteMany({});
  await db.courseLesson.deleteMany({});
  await db.courseChapter.deleteMany({});
  await db.certificate.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.post.deleteMany({});
  await db.category.deleteMany({});
  await db.tag.deleteMany({});
  await db.testimonial.deleteMany({});
  await db.contact.deleteMany({});
  await db.course.deleteMany({});
  await db.book.deleteMany({});
  await db.podcast.deleteMany({});
  await db.product.deleteMany({});
  await db.productCategory.deleteMany({});
  await db.courseCategory.deleteMany({});
  await db.bookCategory.deleteMany({});
  await db.podcastCategory.deleteMany({});
  await db.courseLevel.deleteMany({});
  await db.courseGrade.deleteMany({});
  await db.notification.deleteMany({});
  await db.pushSubscription.deleteMany({});
  await db.user.deleteMany({});

  // Helper to upsert user
  const upsertUser = async (mobile: string, name: string, role: UserRole) => {
    return await db.user.upsert({
      where: { mobile },
      update: { name, role },
      create: {
        mobile,
        name,
        role,
      },
    });
  };

  // Create sample users
  await upsertUser("09028628251", "Arush Admin", UserRole.ADMIN);
  const instructor1 = await upsertUser("09120000001", "استاد مرتضی احمدی", UserRole.WRITER);
  const instructor2 = await upsertUser("09120000002", "استاد امین علوی", UserRole.WRITER);
  const instructor3 = await upsertUser("09120000003", "استاد سمیرا حسینی", UserRole.WRITER);
  const instructor4 = await upsertUser("09120000004", "استاد زهرا کمالی", UserRole.WRITER);

  const student1 = await upsertUser("09121111111", "علی محمدی", UserRole.USER);
  const student2 = await upsertUser("09122222222", "مریم رضایی", UserRole.USER);

  console.log("Upserted users");

  const courseData = [
    {
      title: "آموزش جامع مهارت‌های اداری (آفیس)",
      slug: "office-skills-course",
      description: "یادگیری کاربردی نرم‌افزارهای Word، Excel و PowerPoint جهت آمادگی کامل برای ورود به بازار کار و انجام امور اداری.",
      category: "مهارت‌های اداری",
      categorySlug: "office-skills",
      level: "Beginner",
      duration: "۶ هفته",
      instructorId: instructor1.id,
      thumbnail: "/images/hero.png",
      price: 1500000,
      grade: "grade-7",
      targetAudience: "<p>این دوره برای تمام دانش‌آموزان و افرادی که قصد ورود به بازار کار اداری و شرکتی دارند مناسب است.</p>",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      gallery: [
        "/images/about_hero.jpg",
        "/images/bg-logo-patern.jpg"
      ],
      features: [
        { title: "پروژه‌محور", description: "انجام تمرینات واقعی اداری", cardColor: "bg-[#ff7675]" },
        { title: "مدرک معتبر", description: "ارائه گواهی پایان دوره", cardColor: "bg-[#55efc4]" },
        { title: "پشتیبانی دائم", description: "پاسخ به سوالات در سامانه", cardColor: "bg-[#74b9ff]" }
      ],
      chapters: [
        {
          title: "فصل اول: مبانی کار با مایکروسافت ورد (Word)",
          description: "آشنایی با محیط ورد و نگارش متون اداری",
          order: 1,
          lessons: [
            { title: "جلسه ۱: ایجاد سند جدید و قالب‌بندی فونت‌ها", duration: 25, order: 1, videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4" },
            { title: "جلسه ۲: جدول‌بندی و درج تصاویر در ورد", duration: 35, order: 2, videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4" }
          ]
        },
        {
          title: "فصل دوم: اکسل کاربردی برای محاسبات اداری (Excel)",
          description: "فرمول‌نویسی مقدماتی و مدیریت داده‌ها",
          order: 2,
          lessons: [
            { title: "جلسه ۱: ساخت جداول و توابع SUM و AVERAGE", duration: 40, order: 1, videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4" },
            { title: "جلسه ۲: رسم نمودارهای آماری", duration: 30, order: 2, videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4" }
          ]
        }
      ]
    },
    {
      title: "دوره تخصصی تایپ ده‌انگشتی سریع",
      slug: "touch-typing-course",
      description: "آموزش علمی و عملی تایپ سریع و ده‌انگشتی بدون نگاه کردن به کیبورد جهت افزایش چشمگیر سرعت و بهره‌وری کارهای روزمره.",
      category: "مهارت‌های کاربردی",
      categorySlug: "practical-skills",
      level: "Beginner",
      duration: "۴ هفته",
      instructorId: instructor2.id,
      thumbnail: "/images/about_hero.jpg",
      price: 800000,
      grade: "grade-8",
      targetAudience: "<p>مناسب برای برنامه‌نویسان، نویسندگان، دانشجویان و کارمندان اداری.</p>",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      gallery: [
        "/images/about_hero.jpg"
      ],
      features: [
        { title: "تضمین سرعت", description: "رسیدن به سرعت بالای ۵۰ کلمه در دقیقه", cardColor: "bg-[#fab1a0]" },
        { title: "تمرینات روزانه", description: "نرم‌افزارهای کمکی تایپ", cardColor: "bg-[#a29bfe]" }
      ],
      chapters: [
        {
          title: "فصل اول: جای‌گیری انگشتان روی کیبورد",
          description: "تسلط بر ردیف میانی",
          order: 1,
          lessons: [
            { title: "آشنایی با کلیدهای F و J", duration: 20, order: 1, videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4" }
          ]
        }
      ]
    },
    {
      title: "ویرایش عکس و ویدیو با فتوشاپ و ابزارهای مرتبط",
      slug: "photoshop-video-editing-course",
      description: "تسلط بر نرم‌افزار محبوب فتوشاپ و اصول تدوین ویدیو جهت تولید محتوای بصری جذاب و خلاقانه برای وب و شبکه‌های اجتماعی.",
      category: "هنر و رسانه",
      categorySlug: "media-art",
      level: "Intermediate",
      duration: "۸ هفته",
      instructorId: instructor3.id,
      thumbnail: "/images/bg-logo-patern.jpg",
      price: 2800000,
      grade: "grade-9",
      targetAudience: "<p>علاقه‌مندان به طراحی گرافیک، ادمین‌های شبکه‌های اجتماعی و تولیدکنندگان محتوا.</p>",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      gallery: [],
      features: [
        { title: "پروژه‌های تبلیغاتی", description: "طراحی پوستر و بنر", cardColor: "bg-[#55efc4]" }
      ],
      chapters: []
    },
    {
      title: "طراحی وب‌سایت و اصول برنامه‌نویسی مقدماتی",
      slug: "web-design-programming-course",
      description: "آشنایی با مبانی وب، طراحی صفحات وب با HTML و CSS و یادگیری مفاهیم و منطق پایه‌ای برنامه‌نویسی به صورت گام‌به‌گام.",
      category: "برنامه‌نویسی و وب",
      categorySlug: "programming-web",
      level: "Beginner",
      duration: "۱۰ هفته",
      instructorId: instructor4.id,
      thumbnail: "/images/hero.png",
      price: 3500000,
      grade: "grade-7",
      targetAudience: "<p>دانش‌آموزان و دانشجویانی که قصد دارند وارد دنیای برنامه‌نویسی و طراحی وب شوند.</p>",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      gallery: [],
      features: [],
      chapters: []
    }
  ];

  for (const data of courseData) {
    const categorySlug = data.categorySlug || data.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const category = await db.courseCategory.upsert({
      where: { slug: categorySlug },
      update: {},
      create: { name: data.category, slug: categorySlug },
    });

    const levelSlug = data.level.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const level = await db.courseLevel.upsert({
      where: { slug: levelSlug },
      update: {},
      create: { name: data.level, slug: levelSlug },
    });

    let gradeId: string | null = null;
    if (data.grade) {
      const displayGrade = data.grade.startsWith("grade-")
        ? `Grade ${data.grade.split("-")[1]}`
        : data.grade;
      const gradeSlug = data.grade.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-").replace(/^-+|-+$/g, "");
      const gradeRecord = await db.courseGrade.upsert({
        where: { slug: gradeSlug },
        update: {},
        create: { name: displayGrade, slug: gradeSlug }
      });
      gradeId = gradeRecord.id;
    }

    const product = await db.product.create({
      data: {
        title: data.title,
        slug: data.slug,
        description: data.description,
        price: data.price || 0,
        thumbnail: data.thumbnail,
        type: "COURSE",
      }
    });

    const course = await db.course.create({
      data: {
        duration: data.duration,
        instructorId: data.instructorId,
        levelId: level.id,
        productId: product.id,
        gradeId: gradeId,
        categoryId: category.id,
        targetAudience: data.targetAudience,
        features: data.features,
        videoUrl: data.videoUrl,
        gallery: data.gallery,
      }
    });

    // Create chapters & lessons
    if (data.chapters && data.chapters.length > 0) {
      for (const ch of data.chapters) {
        const chapter = await db.courseChapter.create({
          data: {
            title: ch.title,
            description: ch.description,
            order: ch.order,
            courseId: course.id,
          }
        });

        if (ch.lessons && ch.lessons.length > 0) {
          for (const les of ch.lessons) {
            await db.courseLesson.create({
              data: {
                title: les.title,
                duration: les.duration,
                order: les.order,
                videoUrl: les.videoUrl || null,
                chapterId: chapter.id,
              }
            });
          }
        }
      }
    }

    // Create sample comments for this course
    const comment1 = await db.comment.create({
      data: {
        content: "دوره فوق‌العاده با کیفیتی بود، تسلط استاد بر مباحث عالی بود.",
        type: "course",
        connectId: course.id,
        userId: student1.id,
        status: "APPROVED",
        rating: 5,
      }
    });

    await db.comment.create({
      data: {
        content: "ممنون از نظر شما علی عزیز، موفق باشید.",
        type: "course",
        connectId: course.id,
        userId: data.instructorId,
        parentId: comment1.id,
        status: "APPROVED",
      }
    });

    await db.comment.create({
      data: {
        content: "سرفصل‌ها بسیار کامل و کاربردی برای بازار کار بودند.",
        type: "course",
        connectId: course.id,
        userId: student2.id,
        status: "APPROVED",
        rating: 5,
      }
    });
  }

  console.log("Upserted sample courses with chapters, lessons and comments.");

  // Seed sample Books
  const bookCategory = await db.bookCategory.upsert({
    where: { slug: "educational-books" },
    update: {},
    create: { name: "کتاب‌های آموزشی", slug: "educational-books" }
  });

  await db.product.create({
    data: {
      title: "راهنمای جامع نرم‌افزارهای اداری و آفیس",
      slug: "comprehensive-office-software-guide",
      description: "یک راهنمای کاملاً تصویری و کاربردی برای یادگیری نرم‌افزارهای ورد، اکسل و پاورپوینت برای دانش‌آموزان و دانشجویان.",
      price: 1200000,
      thumbnail: "/images/hero.png",
      type: "BOOK",
      books: {
        create: {
          author: "استاد مرتضی احمدی",
          pages: 220,
          categoryId: bookCategory.id,
        }
      }
    }
  });

  // Seed sample Podcasts
  const podcastCategory = await db.podcastCategory.upsert({
    where: { slug: "education-podcasts" },
    update: {},
    create: { name: "پادکست‌های آموزشی", slug: "education-podcasts" }
  });

  await db.product.create({
    data: {
      title: "پادکست مسیر جهت - شماره ۱: مهارت‌های کلیدی برای نسل جدید",
      slug: "podcast-masar-jahat-1",
      description: "در این اپیزود، به بررسی چرخه آموزشی جهت، اهمیت کار تیمی و نحوه انتخاب مهارت‌های کاربردی متناسب با استعدادها می‌پردازیم.",
      price: 0,
      thumbnail: "/images/hero.png",
      type: "PODCAST",
      podcasts: {
        create: {
          host: "استاد امین علوی",
          episodes: 1,
          categoryId: podcastCategory.id,
        }
      }
    }
  });

  // Seed Testimonials
  await db.testimonial.createMany({
    data: [
      {
        name: "محمد مهدی علیزاده",
        role: "دانش‌آموز دوره طراحی وب",
        content: "مؤسسه جهت فرآیند یادگیری رو برای من کاملاً دگرگون کرد. بعد از دوره طراحی وب، وارد تیم فنی شدم و الان دارم روی پروژه‌های واقعی کار می‌کنم.",
        avatar: "/images/about_hero.jpg",
      },
      {
        name: "سارا حسینی",
        role: "کارآموز بخش تولید محتوا",
        content: "توی دوره فتوشاپ و تدوین ویدیو شرکت کردم و بعدش با گزینش به عنوان نخبه وارد کارآموزی جهت شدم.",
        avatar: "/images/about_hero.jpg",
      }
    ]
  });

  // Seed Categories & Tags for blog
  const categories = await Promise.all([
    db.category.upsert({ where: { slug: "practical-skills" }, update: {}, create: { name: "مهارت‌های کاربردی", slug: "practical-skills" } }),
    db.category.upsert({ where: { slug: "programming-web" }, update: {}, create: { name: "برنامه‌نویسی و وب", slug: "programming-web" } }),
  ]);

  const tags = await Promise.all([
    db.tag.upsert({ where: { slug: "office" }, update: {}, create: { name: "آفیس", slug: "office" } }),
    db.tag.upsert({ where: { slug: "web" }, update: {}, create: { name: "وب", slug: "web" } }),
  ]);

  await db.post.upsert({
    where: { slug: "why-office-skills-are-essential" },
    update: {},
    create: {
      title: "چرا یادگیری مهارت‌های اداری (آفیس) برای هر دانش‌آموزی ضروری است؟",
      slug: "why-office-skills-are-essential",
      excerpt: "بررسی اهمیت تسلط بر ورد، اکسل و پاورپوینت در دوران تحصیل و آمادگی برای ورود به بازار کار.",
      content: "<h2>مقدمه‌ای بر مهارت‌های اداری</h2><p>امروزه تسلط بر ابزارهای اداری نظیر ورد و اکسل دیگر یک مزیت نیست، بلکه یک ضرورت است...</p>",
      authorId: instructor1.id,
      published: true,
      publishedAt: new Date(),
      categories: { connect: [{ id: categories[0].id }] },
      tags: { connect: [{ id: tags[0].id }] },
    },
  });

  console.log("Seeding finished successfully.");
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
