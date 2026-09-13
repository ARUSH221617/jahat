import { rewriteHlsManifestKeyUris, createHlsConfig } from "@/lib/hls-client";

describe("hls-client", () => {
  describe("rewriteHlsManifestKeyUris", () => {
    it("rewrites localhost:3000 key URIs to the specified target origin", () => {
      const manifest = [
        "#EXTM3U",
        "#EXT-X-VERSION:3",
        '#EXT-X-KEY:METHOD=AES-128,URI="http://localhost:3000/api/v1/media/key?assetId=cmt5zxyvw0000ncd68jchvpou",IV=0x00000000000000000000000000000000',
        "#EXTINF:6.000,",
        "segment_0.ts",
        "#EXT-X-ENDLIST",
      ].join("\n");

      const rewritten = rewriteHlsManifestKeyUris(manifest, "https://jahatedu.ir");

      expect(rewritten).toContain(
        '#EXT-X-KEY:METHOD=AES-128,URI="https://jahatedu.ir/api/v1/media/key?assetId=cmt5zxyvw0000ncd68jchvpou",IV=0x00000000000000000000000000000000'
      );
      expect(rewritten).not.toContain("localhost:3000");
    });

    it("rewrites relative /api/v1/media/key URIs to the target origin", () => {
      const manifest = [
        "#EXTM3U",
        '#EXT-X-KEY:METHOD=AES-128,URI="/api/v1/media/key?assetId=test1234"',
        "#EXTINF:6.000,",
        "segment_0.ts",
      ].join("\n");

      const rewritten = rewriteHlsManifestKeyUris(manifest, "https://preview.vercel.app");

      expect(rewritten).toContain(
        '#EXT-X-KEY:METHOD=AES-128,URI="https://preview.vercel.app/api/v1/media/key?assetId=test1234"'
      );
    });

    it("rewrites keyfile grant URIs to the target origin", () => {
      const manifest = [
        "#EXTM3U",
        '#EXT-X-KEY:METHOD=AES-128,URI="http://127.0.0.1:3000/api/v1/media/keyfile?grant=signed_grant_token"',
      ].join("\n");

      const rewritten = rewriteHlsManifestKeyUris(manifest, "https://jahatedu.ir");

      expect(rewritten).toContain(
        '#EXT-X-KEY:METHOD=AES-128,URI="https://jahatedu.ir/api/v1/media/keyfile?grant=signed_grant_token"'
      );
      expect(rewritten).not.toContain("127.0.0.1:3000");
    });

    it("leaves manifests without key tags untouched", () => {
      const manifest = [
        "#EXTM3U",
        "#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360",
        "stream_0.m3u8",
      ].join("\n");

      const rewritten = rewriteHlsManifestKeyUris(manifest, "https://jahatedu.ir");
      expect(rewritten).toBe(manifest);
    });
  });

  describe("createHlsConfig", () => {
    it("configures custom loader, pLoader, and xhrSetup", () => {
      const mockHlsClass = {
        DefaultConfig: {
          loader: class MockLoader {
            load() {}
          },
        },
      } as any;

      const config = createHlsConfig(mockHlsClass, {
        maxBufferLength: 45,
      });

      expect(config.loader).toBeDefined();
      expect(config.pLoader).toBeDefined();
      expect(typeof config.xhrSetup).toBe("function");
      expect(config.maxBufferLength).toBe(45);

      const mockXhr = {
        withCredentials: false,
        open: jest.fn(),
      } as any;

      config.xhrSetup(mockXhr, "http://localhost:3000/api/v1/media/key?assetId=cmt5zxyvw0000ncd68jchvpou");
      expect(mockXhr.withCredentials).toBe(true);
    });
  });
});
