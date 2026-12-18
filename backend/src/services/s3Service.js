import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/index.js';

const RECORDINGS_DIR = fileURLToPath(new URL('../../data/recordings', import.meta.url));

let s3Client = null;

export function isS3Configured() {
  return Boolean(
    config.awsS3Bucket &&
      config.awsAccessKeyId &&
      config.awsSecretAccessKey &&
      config.awsRegion,
  );
}

function getS3Client() {
  if (!isS3Configured()) return null;
  if (!s3Client) {
    s3Client = new S3Client({
      region: config.awsRegion,
      credentials: {
        accessKeyId: config.awsAccessKeyId,
        secretAccessKey: config.awsSecretAccessKey,
      },
    });
  }
  return s3Client;
}

function extensionForMime(mimeType) {
  const lower = String(mimeType || '').toLowerCase();
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('ogg')) return 'ogv';
  return 'webm';
}

function sanitizePrefix(prefix) {
  const clean = String(prefix || 'live-recordings/').replace(/^\/+/, '');
  return clean.endsWith('/') ? clean : `${clean}/`;
}

/**
 * Upload a live session recording to AWS S3 (with 2-3 day expiration metadata)
 * or fall back to local persistent storage when S3 credentials are not configured.
 */
export async function uploadSessionRecording({
  sessionId,
  buffer,
  mimeType = 'video/webm',
  retentionDays = config.recordingRetentionDays,
}) {
  const clampedDays = Math.min(3, Math.max(2, Number(retentionDays) || 3));
  const ext = extensionForMime(mimeType);
  const fileName = `${sessionId}-${Date.now()}.${ext}`;
  const uploadedAt = new Date();
  const expiresAt = new Date(uploadedAt.getTime() + clampedDays * 24 * 60 * 60 * 1000);

  const client = getS3Client();
  if (client) {
    const s3Key = `${sanitizePrefix(config.awsS3Prefix)}${fileName}`;
    await client.send(
      new PutObjectCommand({
        Bucket: config.awsS3Bucket,
        Key: s3Key,
        Body: buffer,
        ContentType: mimeType,
        Expires: expiresAt,
        Metadata: {
          sessionId: String(sessionId),
          retentionDays: String(clampedDays),
          expiresAt: expiresAt.toISOString(),
        },
      }),
    );

    return {
      storage: 's3',
      s3Bucket: config.awsS3Bucket,
      s3Region: config.awsRegion,
      s3Key,
      fileName,
      mimeType,
      sizeBytes: buffer.length,
      retentionDays: clampedDays,
      uploadedAt: uploadedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
  const localPath = path.join(RECORDINGS_DIR, fileName);
  fs.writeFileSync(localPath, buffer);

  return {
    storage: 'local',
    s3Bucket: null,
    s3Region: null,
    s3Key: null,
    fileName,
    mimeType,
    sizeBytes: buffer.length,
    retentionDays: clampedDays,
    uploadedAt: uploadedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Generate a temporary S3 presigned URL for playback, or verify local file path.
 */
export async function getRecordingAccess(recording) {
  if (!recording) return null;

  if (recording.storage === 's3' && recording.s3Key) {
    const client = getS3Client();
    if (!client) return null;
    const url = await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: recording.s3Bucket || config.awsS3Bucket,
        Key: recording.s3Key,
      }),
      { expiresIn: 3600 },
    );
    return { type: 's3-url', url, mimeType: recording.mimeType || 'video/webm' };
  }

  if (recording.fileName) {
    const safeName = path.basename(recording.fileName);
    const localPath = path.join(RECORDINGS_DIR, safeName);
    if (fs.existsSync(localPath)) {
      return {
        type: 'local-file',
        filePath: localPath,
        mimeType: recording.mimeType || 'video/webm',
      };
    }
  }

  return null;
}

/**
 * Delete a recording from AWS S3 or local disk once expired or deleted by host.
 */
export async function deleteStoredRecording(recording) {
  if (!recording) return;

  if (recording.storage === 's3' && recording.s3Key) {
    const client = getS3Client();
    if (client) {
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: recording.s3Bucket || config.awsS3Bucket,
            Key: recording.s3Key,
          }),
        )
        .catch(() => {});
    }
    return;
  }

  if (recording.fileName) {
    const safeName = path.basename(recording.fileName);
    const localPath = path.join(RECORDINGS_DIR, safeName);
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
    }
  }
}

/**
 * Permanently upload an uploaded Knowledge Base PDF binary to AWS S3 (when configured).
 */
export async function uploadKnowledgePdf({ resourceId, buffer, fileName = 'document.pdf' }) {
  const client = getS3Client();
  if (!client || !buffer || !Buffer.isBuffer(buffer)) {
    return { pdfS3Key: null, pdfS3Bucket: null };
  }

  const safeName = path.basename(String(fileName || 'document.pdf')).replace(/[^a-zA-Z0-9._-]/g, '_');
  const s3Key = `knowledge-pdfs/${resourceId}-${safeName}`;

  await client.send(
    new PutObjectCommand({
      Bucket: config.awsS3Bucket,
      Key: s3Key,
      Body: buffer,
      ContentType: 'application/pdf',
      Metadata: {
        resourceId: String(resourceId),
      },
    }),
  );

  return {
    pdfS3Key: s3Key,
    pdfS3Bucket: config.awsS3Bucket,
  };
}

/**
 * Download a Knowledge Base PDF binary from AWS S3.
 */
export async function getKnowledgePdfBuffer({ pdfS3Key, pdfS3Bucket }) {
  const client = getS3Client();
  if (!client || !pdfS3Key) return null;

  try {
    const response = await client.send(
      new GetObjectCommand({
        Bucket: pdfS3Bucket || config.awsS3Bucket,
        Key: pdfS3Key,
      }),
    );
    if (!response?.Body) return null;
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  } catch {
    return null;
  }
}
