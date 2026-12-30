import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import {
  createTinyAsrManifestService,
  ifNoneMatchMatches,
  type TinyAsrManifestLoader,
} from './tinyasr-manifest.js';

export interface AiRoutesOptions {
  manifestLoader?: TinyAsrManifestLoader;
  manifestCacheTtlMs?: number;
}

const tinyAsrLidModelSchema = {
  type: 'object',
  required: ['id', 'version', 'sizeBytes', 'sha256', 'url', 'compression'],
  properties: {
    id: { type: 'string' },
    version: { type: 'string' },
    sizeBytes: { type: 'integer' },
    sha256: { type: 'string' },
    url: { type: 'string' },
    compression: { type: 'string', enum: ['gzip', 'none'] },
  },
} as const;

const tinyAsrLanguageModelSchema = {
  type: 'object',
  required: [
    'code',
    'packId',
    'nameEn',
    'nameNative',
    'script',
    'isRtl',
    'version',
    'sizeBytes',
    'sha256',
    'url',
    'compression',
  ],
  properties: {
    code: { type: 'string' },
    packId: { type: 'string' },
    nameEn: { type: 'string' },
    nameNative: { type: 'string' },
    script: { type: 'string' },
    isRtl: { type: 'boolean' },
    version: { type: 'string' },
    sizeBytes: { type: 'integer' },
    sha256: { type: 'string' },
    url: { type: 'string' },
    compression: { type: 'string', enum: ['gzip', 'none'] },
    werFleurs: { type: 'number' },
    cerFleurs: { type: 'number' },
  },
} as const;

const tinyAsrManifestSchema = {
  type: 'object',
  required: ['manifestVersion', 'engineVersion', 'updatedAt', 'lidModel', 'models'],
  properties: {
    manifestVersion: { type: 'string' },
    engineVersion: { type: 'string' },
    updatedAt: { type: 'string' },
    lidModel: tinyAsrLidModelSchema,
    vadModel: tinyAsrLidModelSchema,
    paraModel: tinyAsrLidModelSchema,
    models: {
      type: 'array',
      items: tinyAsrLanguageModelSchema,
    },
  },
} as const;

export const aiRoutes: FastifyPluginAsync<AiRoutesOptions> = async (
  fastify: FastifyInstance,
  opts
) => {
  const manifestService = createTinyAsrManifestService({
    loader: opts.manifestLoader,
    cacheTtlMs: opts.manifestCacheTtlMs,
  });

  fastify.get(
    '/stt/models',
    {
      schema: {
        tags: ['AI'],
        summary: 'Get TinyASR local STT model manifest',
        description:
          'Returns the versioned catalog of self-hosted TinyASR INT4 language packs and the optional TinyLID model with ETag and Cache-Control headers.',
        response: {
          200: tinyAsrManifestSchema,
          304: {
            description: 'Not Modified (matching ETag)',
            type: 'null',
          },
        },
      },
    },
    async (request, reply) => {
      const { serialized, etag } = await manifestService.getManifest();

      reply.header('ETag', etag);
      reply.header('Cache-Control', 'public, max-age=3600');
      reply.header('Vary', 'Accept-Encoding');

      if (ifNoneMatchMatches(request.headers['if-none-match'], etag)) {
        return reply.code(304).send();
      }

      return reply.code(200).type('application/json; charset=utf-8').send(serialized);
    }
  );
};
