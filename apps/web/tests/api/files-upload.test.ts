/**
 * @jest-environment node
 */
import { POST } from '@/app/(agent)/(chat)/api/files/upload/route';
import { auth } from '@/lib/auth';
import { put } from '@vercel/blob';

jest.mock('@/lib/auth', () => ({
  auth: jest.fn(),
}));

jest.mock('@vercel/blob', () => ({
  put: jest.fn(),
}));

describe('POST /api/files/upload', () => {
  const mockAuth = auth as jest.Mock;
  const mockPut = put as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createMockRequest({
    body = {},
    file,
  }: {
    body?: any;
    file?: any;
  }) {
    const formData = {
      get: jest.fn().mockImplementation((key) => {
        if (key === 'file') return file;
        return null;
      }),
    };

    return {
      body,
      formData: jest.fn().mockResolvedValue(formData),
    } as unknown as Request;
  }

  it('returns 401 if session is missing', async () => {
    mockAuth.mockResolvedValue(null);

    const req = createMockRequest({});
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe('Unauthorized');
  });

  it('returns 400 if body is null', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const req = {
      body: null,
    } as unknown as Request;

    const res = await POST(req);
    const text = await res.text();

    expect(res.status).toBe(400);
    expect(text).toBe('Request body is empty');
  });

  it('returns 400 if no file is uploaded', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const req = createMockRequest({ file: null });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('No file uploaded');
  });

  it('returns 400 if file type is not supported', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const mockFile = new Blob(['file content'], { type: 'application/octet-stream' });
    Object.defineProperty(mockFile, 'name', { value: 'test.bin' });

    const req = createMockRequest({ file: mockFile });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain('File type not supported');
  });

  it('returns 400 if file size exceeds 20MB', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const mockFile = new Blob(['small'], { type: 'image/png' });
    Object.defineProperty(mockFile, 'size', { value: 25 * 1024 * 1024 });
    Object.defineProperty(mockFile, 'name', { value: 'large.png' });

    const req = createMockRequest({ file: mockFile });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain('File size should be less than 20MB');
  });

  it('returns 200 and details on successful upload', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const mockFile = new Blob(['image data'], { type: 'image/png' });
    Object.defineProperty(mockFile, 'name', { value: 'photo.png' });

    const mockUploadResponse = {
      url: 'https://cdn.test.com/photo-key.png',
      pathname: 'photo-key.png',
      contentType: 'image/png',
    };
    mockPut.mockResolvedValue(mockUploadResponse);

    const req = createMockRequest({ file: mockFile });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({
      url: mockUploadResponse.url,
      pathname: mockUploadResponse.pathname,
      contentType: 'image/png',
    });
    expect(mockPut).toHaveBeenCalledWith('photo.png', expect.any(ArrayBuffer), expect.objectContaining({ access: 'public' }));
  });

  it('returns 500 if put throws error', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-id' } });

    const mockFile = new Blob(['doc content'], { type: 'application/pdf' });
    Object.defineProperty(mockFile, 'name', { value: 'doc.pdf' });

    mockPut.mockRejectedValue(new Error('Vercel Blob Error'));

    const req = createMockRequest({ file: mockFile });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe('Upload failed');
  });
});
