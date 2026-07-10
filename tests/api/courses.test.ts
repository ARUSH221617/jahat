/**
 * @jest-environment node
 */
import { GET } from '@/app/api/courses/route';
import { db } from '@/lib/db';
import { NextRequest } from 'next/server';

// Mock the db
jest.mock('@/lib/db', () => ({
  db: {
    course: {
      findMany: jest.fn(),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
    },
  },
}));

// Mock authentication
jest.mock('@/lib/auth', () => ({
  validateAdminSession: jest.fn(),
}));

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}));

describe('GET /api/courses', () => {
  it('should fetch courses and support grade filtering', async () => {
    const mockCourses = [
      {
        id: '1',
        duration: '4 weeks',
        instructorId: 'inst-1',
        levelId: 'lvl-1',
        productId: 'prod-1',
        grade: 'grade-7',
        product: {
          id: 'prod-1',
          title: 'Course A',
          slug: 'course-a',
          description: 'Description A',
          price: 1000,
          thumbnail: '/image-a.jpg',
          type: 'COURSE',
          categories: [{ id: 'cat-1', name: 'Technology', slug: 'technology' }],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        instructor: { name: 'Instructor A' },
        level: { id: 'lvl-1', name: 'Beginner', slug: 'beginner' },
      },
    ];

    (db.course.findMany as jest.Mock).mockResolvedValue(mockCourses);

    // Construct the URL string directly
    const url = 'http://localhost/api/courses?grade=grade-7';
    const request = new NextRequest(url);

    const response = await GET(request);
    const data = await response.json();

    expect(db.course.findMany).toHaveBeenCalledWith({
      where: { grade: 'grade-7' },
      orderBy: { product: { createdAt: 'desc' } },
      include: {
        product: {
          include: {
            categories: true,
          },
        },
        instructor: {
          select: {
            name: true,
          },
        },
        level: true,
      },
    });

    expect(data[0].title).toBe('Course A');
    expect(data[0].grade).toBe('grade-7');
  });
});
