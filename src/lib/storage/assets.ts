import {
  S3Client,
  HeadObjectCommand,
  CopyObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";

export const assetSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    mimeType: z.enum(["application/pdf", "text/plain", "image/png", "image/jpeg", "video/mp4"]),
    byteSize: z.number().int().positive().max(2_000_000_000),
    durationSec: z.number().int().positive().max(86400).optional(),
  })
  .superRefine((value, context) => {
    if (value.mimeType !== "video/mp4" && value.byteSize > 20_000_000)
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Resource limit is 20 MB" });
    if (value.mimeType === "video/mp4" && !value.durationSec)
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Recording duration is required" });
  });
function storage() {
  const bucket = process.env.ASSET_BUCKET;
  const region = process.env.AWS_REGION;
  if (!bucket || !region) throw new Error("Configure private asset storage");
  return { bucket, client: new S3Client({ region }) };
}
export async function uploadForm(key: string, mimeType: string, byteSize: number) {
  const { client, bucket } = storage();
  return createPresignedPost(client, {
    Bucket: bucket,
    Key: key,
    Expires: 300,
    Fields: { "Content-Type": mimeType },
    Conditions: [
      ["content-length-range", byteSize, byteSize],
      ["eq", "$Content-Type", mimeType],
    ],
  });
}
export async function scanAndPromote(
  key: string,
  finalKey: string,
  mimeType: string,
  byteSize: number,
) {
  const { client, bucket } = storage();
  const object = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  if (object.ContentLength !== byteSize || object.ContentType !== mimeType || !object.ETag)
    throw new Error("Invalid uploaded object");
  const endpoint = process.env.ASSET_SCANNER_URL;
  const token = process.env.ASSET_SCANNER_TOKEN;
  if (!endpoint || !token || new URL(endpoint).protocol !== "https:")
    throw new Error("Configure scanner");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bucket, key, etag: object.ETag, mimeType }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Scanner unavailable");
  const verdict = (await response.json()) as { clean?: boolean; etag?: string; mimeType?: string };
  if (verdict.clean !== true || verdict.etag !== object.ETag || verdict.mimeType !== mimeType)
    throw new Error("Asset not verified clean");
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: finalKey,
      CopySource: `${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`,
      CopySourceIfMatch: object.ETag,
      ContentType: mimeType,
      MetadataDirective: "REPLACE",
    }),
  );
}
export async function assetDownload(key: string, mimeType: string) {
  const { client, bucket } = storage();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: mimeType,
      ResponseContentDisposition: mimeType === "video/mp4" ? "inline" : "attachment",
    }),
    { expiresIn: 3600 },
  );
}
