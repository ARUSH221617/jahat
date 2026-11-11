/**
 * @jest-environment node
 */
import { POST } from '@/app/api/admin/courses/route';
import { db } from '@/lib/db';
import { NextRequest } from 'next/server';

// Mock the db
jest.mock('@/lib/db', () => ({
  db: {
    product: {
      create: jest.fn().mockResolvedValue({ id: 'prod123' }),
    },
    course: {
      create: jest.fn().mockResolvedValue({
        id: 'course123',
        duration: '10h',
        instructorId: 'inst123',
        productId: 'prod123',
        product: {
          title: 'New Course',
          slug: 'new-course',
          description: 'Course Description',
          price: 0,
          thumbnail: '',
          categories: [{ id: 'cat123', name: 'Development' }],
        },
        instructor: { name: 'Instructor' },
      }),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
    },
  },
}));

// Mock authentication
const mockAuth = jest.fn();
jest.mock('@/lib/auth', () => ({
  auth: (...args: any[]) => mockAuth(...args)
}));

describe('POST /api/admin/courses', () => {
  beforeEach(() => {
    mockAuth.mockResolvedValue({ user: { id: 'admin', role: 'admin' } });
  });

  it('should create course even if thumbnail is missing (optional now)', async () => {
    const body = {
      title: 'New Course',
      description: 'Course Description',
      categoryId: 'cat123',
      duration: '10h',
      instructorId: 'inst123',
      // thumbnail is missing
    };

    const request = new NextRequest('http://localhost/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const response = await POST(request);

    expect(response.status).toBe(201); // Expect success now
    expect(db.product.create).toHaveBeenCalled();
    expect(db.course.create).toHaveBeenCalled();
  });

  it('should create course even if thumbnail is empty string', async () => {
    const body = {
      title: 'New Course',
      description: 'Course Description',
      categoryId: 'cat123',
      duration: '10h',
      instructorId: 'inst123',
      thumbnail: '',
    };

    const request = new NextRequest('http://localhost/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const response = await POST(request);

    expect(response.status).toBe(201); // Expect success now
    expect(db.product.create).toHaveBeenCalled();
    expect(db.course.create).toHaveBeenCalled();
  });

  it('should create course and fallback instructorId to session user when instructorId is missing from payload', async () => {
    const body = {
      title: 'آموزش جامع ریاضی',
      description: 'Course Description',
      categoryId: 'cat123',
      duration: '32h',
      price: 7500000,
    };

    const request = new NextRequest('http://localhost/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    expect(db.course.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          instructorId: 'admin',
        }),
      })
    );
  });
});
