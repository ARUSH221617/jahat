import { render, screen } from '@testing-library/react';
import HomePage from '../src/app/(default)/page';

// Mock GSAP and ScrollTrigger
jest.mock('gsap', () => ({
  gsap: {
    registerPlugin: jest.fn(),
    context: jest.fn((callback) => {
      callback();
      return { revert: jest.fn() };
    }),
    from: jest.fn(),
  },
}));

jest.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {},
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock db
jest.mock('@/lib/db', () => ({
  db: {
    product: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'prod-1',
          title: 'آموزش جامع مهارت‌های اداری',
          slug: 'office-skills',
          description: 'یادگیری اکسل و ورد',
          price: 1500000,
          thumbnail: '/images/hero.png',
          courses: [
            {
              id: 'course-1',
              duration: '۶ هفته',
              instructorId: 'inst-1',
              instructor: { name: 'استاد احمدی' },
              category: { name: 'مهارتی' },
              grade: { slug: 'grade-7', name: 'پایه هفتم' },
            },
          ],
        },
      ]),
    },
    course: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'course-math-7',
        chapters: [
          {
            id: 'chap-1',
            title: 'فصل اول: راهبردهای حل مسئله',
            lessons: [
              {
                id: 'les-1',
                title: 'جلسه اول: راهبردهای حل مسئله (رسم شکل و الگوسازی)',
                description: 'آموزش مفهومی روش‌های حل مسئله پایه هفتم',
                videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
              },
            ],
          },
        ],
      }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    post: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'post-1',
          title: 'چرا یادگیری مهارت‌های اداری ضروری است؟',
          slug: 'why-office-skills',
          excerpt: 'بررسی اهمیت تسلط بر اکسل و ورد',
          content: '<p>توضیحات کامل درباره مهارت‌ها...</p>',
          publishedAt: new Date('2026-05-10'),
          featuredImage: '/images/blog.png',
          author: { name: 'استاد احمدی' },
          categories: [{ name: 'آموزش', slug: 'education' }],
        },
      ]),
    },
    testimonial: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'test-1',
          name: 'محمد علیزاده',
          role: 'دانش‌آموز دوره وب',
          content: 'مؤسسه جهت فرآیند یادگیری رو عالی کرد.',
          avatar: '/images/user.png',
        },
      ]),
    },
    comment: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    courseGrade: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'grade-7',
          name: 'پایه هفتم',
          slug: 'grade-7',
          _count: { courses: 3 },
        },
        {
          id: 'grade-8',
          name: 'پایه هشتم',
          slug: 'grade-8',
          _count: { courses: 2 },
        },
      ]),
    },
    courseLesson: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'lesson-1',
          title: 'معرفی اکسل و فرمول‌ها',
          description: 'آشنایی با محیط اکسل',
          order: 1,
          isFreePreview: true,
          chapter: {
            course: {
              product: { title: 'آموزش جامع مهارت‌های اداری' },
            },
          },
        },
      ]),
      aggregate: jest.fn().mockResolvedValue({
        _sum: { duration: 9000 },
        _count: 50,
      }),
    },
    user: {
      count: jest.fn().mockResolvedValue(3200),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

jest.mock('@/lib/settings', () => ({
  getSetting: jest.fn().mockImplementation((key: string) => {
    if (key === 'currency') return Promise.resolve('IRR');
    return Promise.resolve(undefined);
  }),
}));

describe('HomePage Server Component', () => {
  it('renders landing page with server-fetched data from DB', async () => {
    const ResolvedPage = await HomePage();
    render(ResolvedPage);

    // Verify course from DB is rendered
    expect(screen.getByText('آموزش جامع مهارت‌های اداری')).toBeDefined();
    expect(screen.getByText('مدرس: استاد احمدی')).toBeDefined();

    // Verify blog article from DB is rendered
    expect(screen.getByText('چرا یادگیری مهارت‌های اداری ضروری است؟')).toBeDefined();

    // Verify testimonial from DB is rendered
    expect(screen.getByText('محمد علیزاده')).toBeDefined();
    expect(screen.getByText('“مؤسسه جهت فرآیند یادگیری رو عالی کرد.”')).toBeDefined();

    // Verify grade from DB is rendered
    expect(screen.getByText('پایه هفتم')).toBeDefined();
    expect(screen.getByText('پایه هشتم')).toBeDefined();
  });
});
