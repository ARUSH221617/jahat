import "dotenv/config";
import { db } from "../src/lib/db";
import bcrypt from "bcryptjs";

async function main() {
  console.log("Start seeding...");

  console.log("Cleaning up database...");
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
  await db.user.deleteMany({});

  const hashedPassword = await bcrypt.hash("amir1386", 10);

  // Helper to upsert user
  const upsertUser = async (email: string, name: string, role: string) => {
    return await db.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        password: hashedPassword,
        name,
        role,
      },
    });
  };

  // Create sample user
  const user = await upsertUser("arush221617@gmail.com", "Arush Admin", "admin");
  console.log("Upserted user:", user.email);

  // Create instructors matching Jahat portal
  const instructor1 = await upsertUser("m.ahmadi@jahat.ir", "استاد مرتضی احمدی", "instructor");
  const instructor2 = await upsertUser("a.alavi@jahat.ir", "استاد امین علوی", "instructor");
  const instructor3 = await upsertUser("s.hoseini@jahat.ir", "استاد سمیرا حسینی", "instructor");
  const instructor4 = await upsertUser("z.kamali@jahat.ir", "استاد زهرا کمالی", "instructor");
  const instructor5 = await upsertUser("a.rezaei@jahat.ir", "استاد علیرضا رضایی", "instructor");

  // Create sample courses
  // Helper to upsert course (checking by title and instructor)
  const upsertCourse = async (data: any) => {
    // 1. Get or create CourseCategory
    const categorySlug = data.categorySlug || data.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category = await db.courseCategory.upsert({
      where: { slug: categorySlug },
      update: {},
      create: { name: data.category, slug: categorySlug },
    });

    // 2. Get or create CourseLevel
    const levelSlug = data.levelSlug || data.level.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const level = await db.courseLevel.upsert({
      where: { slug: levelSlug },
      update: {},
      create: { name: data.level, slug: levelSlug },
    });

    // 3. Check if product already exists
    const existingProduct = await db.product.findFirst({
      where: { title: data.title, type: "COURSE" },
      include: { courses: true }
    });

    if (existingProduct && existingProduct.courses.length > 0) {
      return existingProduct.courses[0];
    }

    // 4. Create Product
    const slug = data.slug || data.title.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '');

    const product = await db.product.create({
      data: {
        title: data.title,
        slug: slug,
        description: data.description,
        price: data.price || 0,
        thumbnail: data.thumbnail,
        type: "COURSE",
      }
    });

    // 4.5. Get or create CourseGrade
    let gradeId: string | null = null;
    if (data.grade) {
      const displayGrade = data.grade.startsWith("grade-")
        ? `Grade ${data.grade.split("-")[1]}`
        : data.grade;
      const gradeSlug = data.grade.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '');
      const gradeRecord = await db.courseGrade.upsert({
        where: { slug: gradeSlug },
        update: {},
        create: { name: displayGrade, slug: gradeSlug }
      });
      gradeId = gradeRecord.id;
    }

    // 5. Create Course subtype
    return await db.course.create({
      data: {
        duration: data.duration,
        instructorId: data.instructorId,
        levelId: level.id,
        productId: product.id,
        gradeId: gradeId,
        categoryId: category.id,
      }
    });
  };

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
      thumbnail: "/api/placeholder/300/200",
      price: 1500000, // 1,500,000 Rials (150,000 Tomans)
      grade: "grade-7",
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
      thumbnail: "/api/placeholder/300/200",
      price: 800000, // 800,000 Rials
      grade: "grade-8",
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
      thumbnail: "/api/placeholder/300/200",
      price: 2800000, // 2,800,000 Rials
      grade: "grade-9",
    },
    {
      title: "طراحی وب‌سایت و اصول برنامه‌نویسی مقدماتی",
      slug: "web-design-programming-course",
      description: "آشنایی با مبانی وب، طراحی صفحات وب با HTML و CSS و یادگیری مفاههم و منطق پایه‌ای برنامه‌نویسی به صورت گام‌به‌گام.",
      category: "برنامه‌نویسی و وب",
      categorySlug: "programming-web",
      level: "Beginner",
      duration: "۱۰ هفته",
      instructorId: instructor4.id,
      thumbnail: "/api/placeholder/300/200",
      price: 3500000, // 3,500,000 Rials
      grade: "grade-10",
    },
    {
      title: "دوره کارآموزی و تجربه‌افزایی در اکوسیستم جهت",
      slug: "jahat-career-development-internship",
      description: "فرصت همکاری در پروژه‌های واقعی مؤسسه جهت، کسب تجربه عملی در بازار کار واقعی و ساخت رزومه کاری حرفه‌ای برای نخبگان برگزیده.",
      category: "توسعه شغلی",
      categorySlug: "career-development",
      level: "Advanced",
      duration: "۱۲ هفته",
      instructorId: instructor5.id,
      thumbnail: "/api/placeholder/300/200",
      price: 0, // Free (selection based)
      grade: "grade-11",
    },
    {
      title: "دوره آمادگی کنکور و هدایت تحصیلی پایه دوازدهم",
      slug: "grade-12-prep-course",
      description: "برنامه‌ریزی، هدایت تحصیلی و آمادگی همه‌جانبه برای کنکور سراسری و امتحانات نهایی پایه دوازدهم.",
      category: "توسعه شغلی",
      categorySlug: "career-development",
      level: "Advanced",
      duration: "۱۶ هفته",
      instructorId: instructor5.id,
      thumbnail: "/api/placeholder/300/200",
      price: 4500000,
      grade: "grade-12",
    },
  ];

  // Explicitly seed baseline grades 7-9
  const baselineGrades = ["Grade 7", "Grade 8", "Grade 9"];
  for (const gradeName of baselineGrades) {
    const slug = gradeName.toLowerCase().replace(/\s+/g, "-");
    await db.courseGrade.upsert({
      where: { slug },
      update: {},
      create: { name: gradeName, slug },
    });
  }

  const courses = [];
  for (const data of courseData) {
    const course = await upsertCourse(data);
    courses.push(course);
  }

  console.log("Upserted courses count:", courses.length);

  // Seed sample Books and Podcasts
  const bookCount = await db.product.count({ where: { type: "BOOK" } });
  if (bookCount === 0) {
    const bookCategory = await db.bookCategory.upsert({
      where: { slug: "educational-books" },
      update: {},
      create: { name: "کتاب‌های آموزشی", slug: "educational-books" }
    });

    const book1 = await db.product.create({
      data: {
        title: "راهنمای جامع نرم‌افزارهای اداری و آفیس",
        slug: "comprehensive-office-software-guide",
        description: "یک راهنمای کاملاً تصویری و کاربردی برای یادگیری نرم‌افزارهای ورد، اکسل و پاورپوینت برای دانش‌آموزان و دانشجویان.",
        price: 1200000, // 1,200,000 Rials
        thumbnail: "/api/placeholder/300/200",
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
    console.log("Created sample book:", book1.title);
  }

  const podcastCount = await db.product.count({ where: { type: "PODCAST" } });
  if (podcastCount === 0) {
    const podcastCategory = await db.podcastCategory.upsert({
      where: { slug: "education-podcasts" },
      update: {},
      create: { name: "پادکست‌های آموزشی", slug: "education-podcasts" }
    });

    const podcast1 = await db.product.create({
      data: {
        title: "پادکست مسیر جهت - شماره ۱: مهارت‌های کلیدی برای نسل جدید",
        slug: "podcast-masar-jahat-1",
        description: "در این اپیزود، به بررسی چرخه آموزشی جهت، اهمیت کار تیمی و نحوه انتخاب مهارت‌های کاربردی متناسب با استعدادها می‌پردازیم.",
        price: 0, // Free
        thumbnail: "/api/placeholder/300/200",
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
    console.log("Created sample podcast:", podcast1.title);
  }

  // Create sample testimonials
  // Check if testimonials exist, if not create
  const testimonialCount = await db.testimonial.count();
  if (testimonialCount === 0) {
    const testimonials = await Promise.all([
      db.testimonial.create({
        data: {
          name: "محمد مهدی علیزاده",
          role: "دانش‌آموز دوره طراحی وب",
          content: "مؤسسه جهت فرآیند یادگیری رو برای من کاملاً دگرگون کرد. بعد از دوره طراحی وب، وارد تیم فنی شدم و الان دارم روی پروژه‌های واقعی کار می‌کنم.",
          avatar: "/api/placeholder/150/150",
        },
      }),
      db.testimonial.create({
        data: {
          name: "سارا حسینی",
          role: "کارآموز بخش تولید محتوا",
          content: "توی دوره فتوشاپ و تدوین ویدیو شرکت کردم و بعدش با گزینش به عنوان نخبه وارد کارآموزی جهت شدم. رزومه کاری من رو همینجا شکل دادم.",
          avatar: "/api/placeholder/150/150",
        },
      }),
      db.testimonial.create({
        data: {
          name: "امیرحسین عباسی",
          role: "دانش‌آموز دوره تایپ ده‌انگشتی",
          content: "همیشه دوست داشتم سریع تایپ کنم. با دوره تایپ ده‌انگشتی جهت، سرعت تایپم خیلی بالا رفت و توی کارهای اداری مدرسه کمک زیادی بهم کرد.",
          avatar: "/api/placeholder/150/150",
        },
      }),
    ]);
    console.log("Created testimonials:", testimonials.length);
  } else {
    console.log("Testimonials already exist, skipping.");
  }

  // Create sample contacts
  // Check if contacts exist, if not create
  const contactCount = await db.contact.count();
  if (contactCount === 0) {
    const contacts = await Promise.all([
      db.contact.create({
        data: {
          name: "علی رضایی",
          email: "ali.rezaei@example.com",
          subject: "ثبت‌نام در دوره طراحی وب",
          message: "سلام، می‌خواستم بدونم پیش‌نیازهای دوره طراحی وب‌سایت چیه و از چه زمانی شروع میشه؟",
        },
      }),
      db.contact.create({
        data: {
          name: "زهرا کمالی",
          email: "zahra.kamali@example.com",
          subject: "سؤال درباره نخبه‌گزینی",
          message: "سلام، شرایط ورود به مرحله کارآموزی و پروژه‌های واقعی پس از پایان دوره‌ها به چه صورتی هست؟",
        },
      }),
    ]);
    console.log("Created contacts:", contacts.length);
  } else {
    console.log("Contacts already exist, skipping.");
  }

  // Create sample categories
  const categories = await Promise.all([
    db.category.upsert({ where: { slug: "practical-skills" }, update: {}, create: { name: "مهارت‌های کاربردی", slug: "practical-skills" } }),
    db.category.upsert({ where: { slug: "programming-web" }, update: {}, create: { name: "برنامه‌نویسی و وب", slug: "programming-web" } }),
    db.category.upsert({ where: { slug: "media-art" }, update: {}, create: { name: "هنر و رسانه", slug: "media-art" } }),
  ]);

  // Create sample tags
  const tags = await Promise.all([
    db.tag.upsert({ where: { slug: "office" }, update: {}, create: { name: "آفیس", slug: "office" } }),
    db.tag.upsert({ where: { slug: "photoshop" }, update: {}, create: { name: "فتوشاپ", slug: "photoshop" } }),
    db.tag.upsert({ where: { slug: "web" }, update: {}, create: { name: "وب", slug: "web" } }),
  ]);

  // Create sample posts
  const post1 = await db.post.upsert({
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

  const post2 = await db.post.upsert({
    where: { slug: "guide-to-start-web-design-from-scratch" },
    update: {},
    create: {
      title: "راهنمای کامل شروع یادگیری طراحی وب‌سایت از صفر",
      slug: "guide-to-start-web-design-from-scratch",
      excerpt: "چگونه بدون نیاز به پیش‌زمینه قبلی، یادگیری طراحی سایت را با HTML و CSS شروع کنیم.",
      content: "<h2>شروع با HTML و CSS</h2><p>اولین گام در طراحی وب‌سایت، یادگیری زبان‌های نشانه‌گذاری HTML و CSS است...</p>",
      authorId: instructor2.id,
      published: true,
      publishedAt: new Date(),
      categories: { connect: [{ id: categories[1].id }] },
      tags: { connect: [{ id: tags[2].id }] },
    },
  });

  console.log("Upserted posts");
  console.log("Seeding finished.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
