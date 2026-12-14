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
    const payload = Buffer.from('mocked-readable-stream-content');
    const mockS3Response = {
      Body: {
        transformToByteArray: jest.fn().mockResolvedValue(payload),
        transformToWebStream: jest.fn().mockReturnValue(
          new ReadableStream({
            start(controller) {
              controller.enqueue(payload);
              controller.close();
            },
          })
        ),
      },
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
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400, s-maxage=604800');
    const text = await res.text();
    expect(text).toBe('mocked-readable-stream-content');
    expect(mockS3Get).toHaveBeenCalledWith('test-folder/photo.png', undefined);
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

  it('rewrites localhost:3000 media key URIs in .m3u8 playlists to the request origin', async () => {
    const rawM3u8 = `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n#EXT-X-KEY:METHOD=AES-128,URI="http://localhost:3000/api/v1/media/key?assetId=cmt5zxyvw0000ncd68jchvpou",IV=0x00000000000000000000000000000000\n#EXTINF:6.000,\nsegment_0.ts\n#EXT-X-ENDLIST`;

    mockS3Get.mockResolvedValue({
      Body: {
        transformToByteArray: jest.fn().mockResolvedValue(Buffer.from(rawM3u8)),
      },
      ContentType: 'application/vnd.apple.mpegurl',
      ContentLength: rawM3u8.length,
    });

    const req = new NextRequest('https://jahatedu.ir/api/media/courses/c1/stream_0.m3u8', {
      headers: {
        host: 'jahatedu.ir',
      },
    });
    const res = await GET(req, {
      params: Promise.resolve({ key: ['courses', 'c1', 'stream_0.m3u8'] }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/vnd.apple.mpegurl');
    const content = await res.text();
    expect(content).toContain('URI="https://jahatedu.ir/api/v1/media/key?assetId=cmt5zxyvw0000ncd68jchvpou"');
    expect(content).not.toContain('localhost:3000');
  });
});
