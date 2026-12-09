# Private resources and recordings

Apply `prisma/changes/0047_private_assets.sql` once to an existing previous-schema database, then regenerate Prisma. Existing resources become quarantined until verified. Configure AWS_REGION, ASSET_BUCKET, AWS workload credentials, ASSET_SCANNER_URL and ASSET_SCANNER_TOKEN. Never expose AWS credentials to browsers.

The bucket must block public access. The web role needs PutObject/GetObject for quarantine and ready prefixes, including server-side copy. Browser uploads receive a five-minute signed POST with exact file-size and content-type conditions. Configure bucket CORS to allow POST from the application's origin. Set bucket lifecycle rules to expire quarantine objects and clean orphaned copies. Do not let clients write the ready prefix.

The HTTPS scanner endpoint accepts authenticated JSON `{bucket,key,etag,mimeType}`. It must read that exact object version, detect/validate actual media type, scan for malware, and return `{clean:true,etag,mimeType}` only when all checks pass. Unknown, infected, failed, or timed-out scans stay quarantined. It needs private read access to the quarantine prefix. This repository supplies the scanner contract and fail-closed integration, not a deployed scanning service.

After a clean verdict, the server copies the exact ETag-matched source to a new private ready key. This prevents reuse of an upload URL from modifying published content. READY database state and recording assignment are committed together. Signed GETs are issued only after session enrollment/staff checks; links expire in one hour and should not be logged or shared. Long playback may require refreshing after expiry. The current recording duration is supplied by trusted staff; configure media inspection to verify it during deployment.

No cloud resources are provisioned automatically. Live storage, CORS, scanner, large-upload, and playback tests remain deployment requirements. Rollback: revert application code; retain additive database columns and private assets.
