/**
 * @jest-environment node
 */
import { POST } from '@/app/api/upload/route';
import { auth } from '@/lib/auth';
import { s3GetPresignedUploadUrl } from '@/lib/s3-storage';
import { NextRequest } from 'next/server';

jest.mock('@/lib/auth', () => ({
  auth: jest.fn(),
}));

jest.mock('@/lib/s3-storage', () => ({
  s3GetPresignedUploadUrl: jest.fn(),
}));

describe('POST /api/upload', () => {
  const mockAuth = auth as jest.Mock;
  const mockGetPresignedUrl = s3GetPresignedUploadUrl as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 if session is missing', async () => {
    mockAuth.mockResolvedValue(null);

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: 'test.png', contentType: 'image/png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe('Unauthorized');
  });

  it('returns 200 even if user role is not admin', async () => {
    mockAuth.mockResolvedValue({
      user: { id: 'user-id', role: 'user' },
    });
    const mockResponse = {
      uploadUrl: 'https://upload-url.com',
      fileUrl: 'https://file-url.com/key',
      pathname: 'key',
    };
    mockGetPresignedUrl.mockResolvedValue(mockResponse);

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: 'test.png', contentType: 'image/png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual(mockResponse);
    expect(mockGetPresignedUrl).toHaveBeenCalledWith('test.png', 'image/png', 'user-id');
  });

  it('returns 400 if filename is missing', async () => {
    mockAuth.mockResolvedValue({
      user: { id: 'admin-id', role: 'admin' },
    });

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ contentType: 'image/png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('Filename and contentType are required');
  });

  it('returns 400 if contentType is missing', async () => {
    mockAuth.mockResolvedValue({
      user: { id: 'admin-id', role: 'admin' },
    });

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: 'test.png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('Filename and contentType are required');
  });

  it('returns 200 and presigned URL details if authorized', async () => {
    mockAuth.mockResolvedValue({
      user: { id: 'admin-id', role: 'ADMIN' },
    });

    const mockResponse = {
      uploadUrl: 'https://upload-url.com',
      fileUrl: 'https://file-url.com/key',
      pathname: 'key',
    };
    mockGetPresignedUrl.mockResolvedValue(mockResponse);

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: 'test.png', contentType: 'image/png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual(mockResponse);
    expect(mockGetPresignedUrl).toHaveBeenCalledWith('test.png', 'image/png', 'admin-id');
  });

  it('returns 500 if s3GetPresignedUploadUrl throws error', async () => {
    mockAuth.mockResolvedValue({
      user: { id: 'admin-id', role: 'admin' },
    });
    mockGetPresignedUrl.mockRejectedValue(new Error('S3 Connection Failed'));

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: 'test.png', contentType: 'image/png' }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe('S3 Connection Failed');
  });
});
