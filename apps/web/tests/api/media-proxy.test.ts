/**
 * @jest-environment node
 */
import { GET } from '@/app/api/media/[...key]/route';
import { s3Get } from '@/lib/s3-storage';
import { NextRequest } from 'next/server';

jest.mock('@/lib/s3-storage', () => ({
  s3Get: jest.fn(),
}));

jest.mock('@/lib/auth', () => ({
  auth: jest.fn().mockResolvedValue({ user: { id: 'mock-user-id' } }),
}));

describe('GET /api/media/[...key]', () => {
  const mockS3Get = s3Get as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 if user is not authenticated', async () => {
    const mockAuth = require('@/lib/auth').auth;
    mockAuth.mockResolvedValueOnce(null);

    const req = new NextRequest('http://localhost:3000/api/media/some-key.png');
    const res = await GET(req, {
      params: Promise.resolve({ key: ['some-key.png'] }),
    });

    expect(res.status).toBe(401);
    const text = await res.text();
    expect(text).toBe('Unauthorized');
  });

  it('returns 400 if key is empty', async () => {
    const req = new NextRequest('http://localhost:3000/api/media');
    const res = await GET(req, {
      params: Promise.resolve({ key: [] }),
    });

    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).toBe('Key is required');
  });

  it('returns 200 and pipes stream on successful S3 fetch', async () => {
    const mockS3Response = {
      Body: 'mocked-readable-stream-content',
      ContentType: 'image/png',
      ContentLength: 1234,
    };
    mockS3Get.mockResolvedValue(mockS3Response);

    const req = new NextRequest('http://localhost:3000/api/media/test-folder/photo.png');
    const res = await GET(req, {
      params: Promise.resolve({ key: ['test-folder', 'photo.png'] }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(res.headers.get('Content-Length')).toBe('1234');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    const text = await res.text();
    expect(text).toBe('mocked-readable-stream-content');
    expect(mockS3Get).toHaveBeenCalledWith('test-folder/photo.png');
  });

  it('returns 404 if object does not exist in S3', async () => {
    const noSuchKeyError = new Error('The specified key does not exist.');
    noSuchKeyError.name = 'NoSuchKey';
    mockS3Get.mockRejectedValue(noSuchKeyError);

    const req = new NextRequest('http://localhost:3000/api/media/missing.png');
    const res = await GET(req, {
      params: Promise.resolve({ key: ['missing.png'] }),
    });

    expect(res.status).toBe(404);
    const text = await res.text();
    expect(text).toBe('Not Found');
  });

  it('returns 500 if S3 fetch fails with other error', async () => {
    mockS3Get.mockRejectedValue(new Error('S3 Connection Lost'));

    const req = new NextRequest('http://localhost:3000/api/media/error.png');
    const res = await GET(req, {
      params: Promise.resolve({ key: ['error.png'] }),
    });

    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).toBe('Internal Server Error');
  });
});
