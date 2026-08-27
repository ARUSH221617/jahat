/**
 * @jest-environment node
 */

const mockSend = jest.fn();
jest.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: jest.fn().mockImplementation(() => {
      return {
        send: mockSend,
      };
    }),
    PutObjectCommand: jest.fn().mockImplementation((input) => ({ input, type: 'PutObjectCommand' })),
    DeleteObjectCommand: jest.fn().mockImplementation((input) => ({ input, type: 'DeleteObjectCommand' })),
    ListObjectsV2Command: jest.fn().mockImplementation((input) => ({ input, type: 'ListObjectsV2Command' })),
    GetObjectCommand: jest.fn().mockImplementation((input) => ({ input, type: 'GetObjectCommand' })),
  };
});

const mockGetSignedUrl = jest.fn();
jest.mock('@aws-sdk/s3-request-presigner', () => {
  return {
    getSignedUrl: (...args: any[]) => mockGetSignedUrl(...args),
  };
});

describe('S3 Storage Library', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  function getS3Storage(envOverrides: Record<string, string | undefined> = {}) {
    // Apply overrides
    for (const [key, value] of Object.entries(envOverrides)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    return require('@/lib/s3-storage');
  }

  describe('generateS3Key', () => {
    it('sanitizes filename and includes timestamp', () => {
      const { generateS3Key } = getS3Storage();
      const filename = 'test file & name.png';
      const key = generateS3Key(filename);
      
      // Should replace space and & with _ and collapse multiple underscores
      expect(key).toMatch(/^[0-9]+-[a-z0-9]+-test_file_name\.png$/);
    });
  });

  describe('getPublicUrl', () => {
    it('uses S3_PUBLIC_URL if provided', () => {
      const { getPublicUrl } = getS3Storage({
        S3_PUBLIC_URL: 'https://cdn.example.com/',
      });
      const key = 'test-key.png';
      expect(getPublicUrl(key)).toBe('https://cdn.example.com/api/media/test-key.png');
    });

    it('uses relative path if S3_PUBLIC_URL is not provided', () => {
      const { getPublicUrl } = getS3Storage({
        S3_ENDPOINT: 'https://custom-endpoint.com',
      });
      const key = 'test-key.png';
      expect(getPublicUrl(key)).toBe('/api/media/test-key.png');
    });
  });

  describe('getKeyFromUrl', () => {
    it('extracts key from relative /api/media/ path', () => {
      const { getKeyFromUrl } = getS3Storage();
      expect(getKeyFromUrl('/api/media/folder/file.png')).toBe('folder/file.png');
    });

    it('extracts key from absolute /api/media/ URL', () => {
      const { getKeyFromUrl } = getS3Storage();
      expect(getKeyFromUrl('https://example.com/api/media/logo.png')).toBe('logo.png');
    });

    it('extracts key from custom S3_PUBLIC_URL matching origin', () => {
      const { getKeyFromUrl } = getS3Storage({
        S3_PUBLIC_URL: 'https://cdn.example.com/assets',
      });
      const url = 'https://cdn.example.com/assets/images/logo.png';
      expect(getKeyFromUrl(url)).toBe('images/logo.png');
    });

    it('returns the input if URL parsing fails', () => {
      const { getKeyFromUrl } = getS3Storage();
      expect(getKeyFromUrl('/invalid-url')).toBe('invalid-url');
    });
  });

  describe('s3Put', () => {
    it('uploads a Buffer with default content-type', async () => {
      const { s3Put } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
        S3_PUBLIC_URL: 'https://cdn.test.com',
      });
      mockSend.mockResolvedValueOnce({});

      const body = Buffer.from('hello world');
      const result = await s3Put('hello.txt', body);

      expect(mockSend).toHaveBeenCalled();
      expect(result.url).toContain('https://cdn.test.com/api/media/');
      expect(result.size).toBe(11);
    });

    it('uploads a Blob with custom options', async () => {
      const { s3Put } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
        S3_PUBLIC_URL: 'https://cdn.test.com',
      });
      mockSend.mockResolvedValueOnce({});

      const blob = new Blob(['blob content'], { type: 'text/plain' });
      const result = await s3Put('test.txt', blob, { contentType: 'text/plain' });

      expect(mockSend).toHaveBeenCalled();
      expect(result.size).toBe(12);
    });
  });

  describe('s3Get', () => {
    it('fetches an object from S3', async () => {
      const { s3Get } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
      });
      mockSend.mockResolvedValueOnce({ Body: 'mock-stream' });

      const result = await s3Get('some-key.png');

      expect(mockSend).toHaveBeenCalled();
      expect(result.Body).toBe('mock-stream');
    });
  });

  describe('s3Delete', () => {
    it('sends delete command to S3', async () => {
      const { s3Delete } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
        S3_PUBLIC_URL: 'https://cdn.test.com',
      });
      mockSend.mockResolvedValueOnce({});

      await s3Delete('https://cdn.test.com/api/media/some-key.png');
      expect(mockSend).toHaveBeenCalled();
    });
  });

  describe('s3List', () => {
    it('returns transformed lists of blobs', async () => {
      const { s3List } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
        S3_PUBLIC_URL: 'https://cdn.test.com',
      });
      
      const mockResponse = {
        Contents: [
          { Key: 'key1.txt', Size: 100, LastModified: new Date('2026-01-01T00:00:00.000Z') },
          { Key: 'key2.txt', Size: 200, LastModified: new Date('2026-01-02T00:00:00.000Z') },
        ],
        IsTruncated: true,
        NextContinuationToken: 'next-token',
      };
      mockSend.mockResolvedValueOnce(mockResponse);

      const result = await s3List({ limit: 2, cursor: 'start-token', prefix: 'test/' });

      expect(mockSend).toHaveBeenCalled();
      expect(result.blobs).toHaveLength(2);
      expect(result.blobs[0]).toEqual({
        url: 'https://cdn.test.com/api/media/key1.txt',
        pathname: 'key1.txt',
        size: 100,
        uploadedAt: '2026-01-01T00:00:00.000Z',
      });
      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBe('next-token');
    });
  });

  describe('s3GetPresignedUploadUrl', () => {
    it('generates presigned PUT upload URL', async () => {
      const { s3GetPresignedUploadUrl } = getS3Storage({
        S3_BUCKET_NAME: 'test-bucket',
        S3_PUBLIC_URL: 'https://cdn.test.com',
      });
      mockGetSignedUrl.mockResolvedValueOnce('https://signed-url.com');

      const result = await s3GetPresignedUploadUrl('test.png', 'image/png');

      expect(mockGetSignedUrl).toHaveBeenCalled();
      expect(result.uploadUrl).toBe('https://signed-url.com');
      expect(result.fileUrl).toContain('https://cdn.test.com/api/media/');
    });
  });
});
