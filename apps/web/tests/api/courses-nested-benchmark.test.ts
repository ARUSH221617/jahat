/**
 * @jest-environment node
 */
import { POST } from '@/app/api/admin/courses/route';
import { db } from '@/lib/db';
import { NextRequest } from 'next/server';

let courseChapterCreateCount = 0;
let courseLessonCreateCount = 0;
let courseCreateCount = 0;

jest.mock('@/lib/db', () => ({
  db: {
    product: {
      create: jest.fn().mockResolvedValue({ id: 'prod123' }),
    },
    course: {
      create: jest.fn().mockImplementation((args) => {
        courseCreateCount++;
        return Promise.resolve({
          id: 'course123',
          duration: '10h',
          instructorId: 'inst123',
          productId: 'prod123',
          product: {
            title: args.data.title || 'New Course',
            slug: 'new-course',
            description: 'Course Description',
            price: 0,
            thumbnail: '',
          },
          instructor: { name: 'Instructor' },
        });
      }),
    },
    courseChapter: {
      create: jest.fn().mockImplementation(() => {
        courseChapterCreateCount++;
        return Promise.resolve({ id: 'chap_' + courseChapterCreateCount });
      }),
    },
    courseLesson: {
      create: jest.fn().mockImplementation(() => {
        courseLessonCreateCount++;
        return Promise.resolve({ id: 'les_' + courseLessonCreateCount });
      }),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
    },
  },
}));

const mockAuth = jest.fn();
jest.mock('@/lib/auth', () => ({
  auth: (...args: any[]) => mockAuth(...args)
}));

describe('POST /api/admin/courses performance benchmark', () => {
  beforeEach(() => {
    courseCreateCount = 0;
    courseChapterCreateCount = 0;
    courseLessonCreateCount = 0;
    mockAuth.mockResolvedValue({ user: { id: 'admin', role: 'admin' } });
  });

  it('measures database calls and speed when creating course with 20 chapters and 10 lessons each', async () => {
    const chapters = Array.from({ length: 20 }, (_, cIdx) => ({
      title: `Chapter ${cIdx + 1}`,
      description: `Description ${cIdx + 1}`,
      order: cIdx + 1,
      lessons: Array.from({ length: 10 }, (_, lIdx) => ({
        title: `Lesson ${lIdx + 1}`,
        description: `Lesson Description ${lIdx + 1}`,
        duration: 15,
        order: lIdx + 1,
      })),
    }));

    const body = {
      title: 'Performance Test Course',
      description: 'Course Description',
      categoryId: 'cat123',
      duration: '50h',
      instructorId: 'inst123',
      chapters,
    };

    const request = new NextRequest('http://localhost/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const start = performance.now();
    const response = await POST(request);
    const end = performance.now();

    expect(response.status).toBe(201);
    console.log(`[Benchmark] Time taken: ${(end - start).toFixed(2)} ms`);
    console.log(`[Benchmark] db.course.create calls: ${courseCreateCount}`);
    console.log(`[Benchmark] db.courseChapter.create calls: ${courseChapterCreateCount}`);
    console.log(`[Benchmark] db.courseLesson.create calls: ${courseLessonCreateCount}`);
    console.log(`[Benchmark] Total db calls for chapters/lessons: ${courseCreateCount + courseChapterCreateCount + courseLessonCreateCount}`);
  });
});
