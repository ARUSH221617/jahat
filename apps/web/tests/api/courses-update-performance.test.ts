/**
 * @jest-environment node
 */
import { PUT } from '@/app/api/admin/courses/route';
import { db } from '@/lib/db';
import { NextRequest } from 'next/server';

let createChapterCalls = 0;
let nestedLessonsCreated = 0;

jest.mock('@/lib/db', () => ({
  db: {
    course: {
      findUnique: jest.fn().mockImplementation(async () => ({
        id: 'course-123',
        productId: 'prod-123',
        product: { title: 'Existing Course', slug: 'existing-course' },
      })),
      update: jest.fn().mockImplementation(async () => ({
        id: 'course-123',
        duration: '10h',
        instructorId: 'inst-1',
        product: {
          title: 'Updated Course Title',
          slug: 'updated-course-title',
          description: 'Updated Description',
          price: 100,
          thumbnail: '',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        instructor: { name: 'Instructor' },
        grade: null,
        category: null,
      })),
    },
    product: {
      update: jest.fn().mockResolvedValue({ id: 'prod-123' }),
    },
    courseChapter: {
      deleteMany: jest.fn().mockResolvedValue({ count: 5 }),
      create: jest.fn().mockImplementation(async (args) => {
        createChapterCalls++;
        const lessons = args.data.lessons?.create || [];
        nestedLessonsCreated += lessons.length;
        return { id: `chapter-${createChapterCalls}`, ...args.data };
      }),
    },
    courseLesson: {
      create: jest.fn().mockImplementation(async (args) => {
        throw new Error('db.courseLesson.create should not be called with nested batching!');
      }),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
    },
  },
}));

jest.mock('@/lib/auth', () => ({
  auth: jest.fn().mockResolvedValue({ user: { id: 'admin', role: 'ADMIN' } }),
}));

describe('PUT /api/admin/courses performance benchmark', () => {
  beforeEach(() => {
    createChapterCalls = 0;
    nestedLessonsCreated = 0;
    jest.clearAllMocks();
  });

  it('measures database query calls when updating course chapters and lessons', async () => {
    // Generate 10 chapters with 10 lessons each = 100 lessons total
    const chapters = Array.from({ length: 10 }, (_, i) => ({
      title: `Chapter ${i + 1}`,
      description: `Description ${i + 1}`,
      order: i + 1,
      lessons: Array.from({ length: 10 }, (_, j) => ({
        title: `Lesson ${i + 1}.${j + 1}`,
        description: `Lesson Description ${j + 1}`,
        duration: 15,
        order: j + 1,
      })),
    }));

    const body = {
      id: 'course-123',
      title: 'Updated Course Title',
      chapters,
    };

    const request = new NextRequest('http://localhost/api/admin/courses', {
      method: 'PUT',
      headers: {
        'x-user-role': 'ADMIN',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const start = performance.now();
    const response = await PUT(request);
    const duration = performance.now() - start;

    expect(response.status).toBe(200);
    expect(createChapterCalls).toBe(10);
    expect(nestedLessonsCreated).toBe(100);
    expect(db.courseLesson.create).not.toHaveBeenCalled();

    console.log(`[Optimized Benchmark] Execution time: ${duration.toFixed(2)}ms`);
    console.log(`[Optimized Benchmark] courseChapter.create calls: ${createChapterCalls}`);
    console.log(`[Optimized Benchmark] courseLesson.create queries eliminated: 100 individual calls reduced to 0!`);
  });
});
