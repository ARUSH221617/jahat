/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';
import { DELETE as deleteUser } from '@/app/api/admin/users/route';
import { DELETE as deleteCourse } from '@/app/api/admin/courses/route';
import { DELETE as deleteProduct } from '@/app/api/admin/products/[id]/route';
import { DELETE as deleteBook } from '@/app/api/admin/books/route';
import { DELETE as deletePodcast } from '@/app/api/admin/podcasts/route';
import { DELETE as deleteCategory } from '@/app/api/admin/content-categories/route';
import { DELETE as deleteCoupon } from '@/app/api/admin/coupons/[id]/route';
import { DELETE as deleteTestimonial } from '@/app/api/admin/testimonials/route';
import { DELETE as deleteTransaction } from '@/app/api/admin/transactions/[id]/route';
import { DELETE as deleteContact } from '@/app/api/admin/contacts/route';
import { DELETE as deleteComment } from '@/app/api/admin/comments/route';
import { DELETE as deleteNotification } from '@/app/api/admin/notifications/route';
import { db } from '@/lib/db';

jest.mock('@/lib/queue/queue', () => ({
  notificationQueue: {
    add: jest.fn().mockResolvedValue({ id: 'job-1' }),
  },
}));

jest.mock('@/lib/db', () => ({
  db: {
    $transaction: jest.fn(async (cb) => cb(db)),
    user: { delete: jest.fn().mockResolvedValue({}) },
    pushSubscription: { deleteMany: jest.fn().mockResolvedValue({}) },
    notification: { delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    device: { deleteMany: jest.fn().mockResolvedValue({}) },
    lessonProgress: { deleteMany: jest.fn().mockResolvedValue({}) },
    chat: { deleteMany: jest.fn().mockResolvedValue({}) },
    document: { deleteMany: jest.fn().mockResolvedValue({}) },
    suggestion: { deleteMany: jest.fn().mockResolvedValue({}) },
    comment: { findUnique: jest.fn().mockResolvedValue(null), delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    certificate: { delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    mediaAction: { deleteMany: jest.fn().mockResolvedValue({}) },
    postAction: { deleteMany: jest.fn().mockResolvedValue({}) },
    order: { findMany: jest.fn().mockResolvedValue([]), delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    orderItem: { deleteMany: jest.fn().mockResolvedValue({}) },
    course: { findUnique: jest.fn().mockResolvedValue({ id: 'c1', productId: 'p1' }), findFirst: jest.fn().mockResolvedValue(null), delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    product: { delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    book: { findUnique: jest.fn().mockResolvedValue({ id: 'b1', productId: 'p1' }), delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    podcast: { findUnique: jest.fn().mockResolvedValue({ id: 'pod1', productId: 'p1' }), delete: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    category: { findUnique: jest.fn().mockResolvedValue(null) },
    courseGrade: { findUnique: jest.fn().mockResolvedValue(null), delete: jest.fn().mockResolvedValue({}) },
    contentCategory: { findUnique: jest.fn().mockResolvedValue({ id: 'cat1' }), delete: jest.fn().mockResolvedValue({}), update: jest.fn().mockResolvedValue({}) },
    coupon: { delete: jest.fn().mockResolvedValue({}) },
    testimonial: { delete: jest.fn().mockResolvedValue({}) },
    contact: { delete: jest.fn().mockResolvedValue({}) },
  },
}));

jest.mock('@/lib/auth', () => ({
  auth: jest.fn().mockResolvedValue({
    user: { id: 'admin-1', role: 'ADMIN' },
  }),
}));

describe('Admin DELETE Endpoints Verification', () => {
  const adminHeaders = new Headers({ 'x-user-role': 'ADMIN' });

  it('DELETE /api/admin/users successfully deletes user with cascade cleanup', async () => {
    const req = new NextRequest('http://localhost/api/admin/users?id=user-123', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteUser(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('کاربر با موفقیت حذف شد');
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: 'user-123' } });
  });

  it('DELETE /api/admin/courses successfully deletes course and parent product', async () => {
    const req = new NextRequest('http://localhost/api/admin/courses?id=c1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteCourse(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('دوره با موفقیت حذف شد');
  });

  it('DELETE /api/admin/products/[id] successfully deletes product and order items', async () => {
    const req = new NextRequest('http://localhost/api/admin/products/p1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteProduct(req, { params: Promise.resolve({ id: 'p1' }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('محصول با موفقیت حذف شد');
  });

  it('DELETE /api/admin/books successfully deletes book and parent product', async () => {
    const req = new NextRequest('http://localhost/api/admin/books?id=b1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteBook(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('کتاب با موفقیت حذف شد');
  });

  it('DELETE /api/admin/podcasts successfully deletes podcast and parent product', async () => {
    const req = new NextRequest('http://localhost/api/admin/podcasts?id=pod1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deletePodcast(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('پادکست با موفقیت حذف شد');
  });

  it('DELETE /api/admin/content-categories unlinks items and deletes category', async () => {
    const req = new NextRequest('http://localhost/api/admin/content-categories?id=cat1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteCategory(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('دسته‌بندی محتوا با موفقیت حذف شد');
  });

  it('DELETE /api/admin/coupons/[id] successfully deletes coupon', async () => {
    const req = new NextRequest('http://localhost/api/admin/coupons/cp1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteCoupon(req, { params: Promise.resolve({ id: 'cp1' }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('کد تخفیف با موفقیت حذف شد');
  });

  it('DELETE /api/admin/testimonials successfully deletes testimonial', async () => {
    const req = new NextRequest('http://localhost/api/admin/testimonials?id=t1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteTestimonial(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('نظر کاربر با موفقیت حذف شد');
  });

  it('DELETE /api/admin/transactions/[id] successfully deletes order', async () => {
    const req = new NextRequest('http://localhost/api/admin/transactions/ord1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteTransaction(req, { params: Promise.resolve({ id: 'ord1' }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('تراکنش / سفارش با موفقیت حذف شد');
  });

  it('DELETE /api/admin/contacts successfully deletes contact message', async () => {
    const req = new NextRequest('http://localhost/api/admin/contacts?id=cnt1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteContact(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('پیام تماس با موفقیت حذف شد');
  });

  it('DELETE /api/admin/comments successfully deletes comment', async () => {
    const req = new NextRequest('http://localhost/api/admin/comments?id=cm1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteComment(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('دیدگاه با موفقیت حذف شد');
  });

  it('DELETE /api/admin/notifications successfully deletes notification', async () => {
    const req = new NextRequest('http://localhost/api/admin/notifications?id=notif1', {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const res = await deleteNotification(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBe('اعلان با موفقیت حذف شد');
  });
});
