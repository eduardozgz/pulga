import { z } from "zod/v4";

export interface S3Connection {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  bucket: string;
}

const ALLOWED_PARAMS = ["region", "forcePathStyle"];

/**
 * Parse the connection URL of one S3 bucket.
 *
 * Format:
 *   http(s)://ACCESS_KEY:SECRET_KEY@HOST[:PORT]/BUCKET?region=REGION&forcePathStyle=true|false
 *
 * Percent-encode these characters in the keys: "/" as "%2F", "@" as "%40",
 * ":" as "%3A", "#" as "%23", "?" as "%3F" and "%" as "%25".
 *
 * The error messages do not include the value, because it contains a secret.
 */
export const s3UrlSchema = z.string().transform((value, ctx): S3Connection => {
  const fail = (message: string) => {
    ctx.addIssue({ code: "custom", message });
    return z.NEVER;
  };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fail("is not a valid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return fail('must start with "http://" or "https://"');
  }

  let accessKeyId: string;
  let secretAccessKey: string;
  try {
    accessKeyId = decodeURIComponent(url.username);
    secretAccessKey = decodeURIComponent(url.password);
  } catch {
    return fail("has an access key or a secret key with invalid encoding");
  }
  if (!accessKeyId || !secretAccessKey) {
    return fail(
      "must include the access key and the secret key before the host",
    );
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 1 || !segments[0]) {
    return fail("must have exactly one path segment, the bucket name");
  }

  if (url.hash) {
    return fail(
      'must not contain "#". Percent-encode this character in the keys',
    );
  }

  for (const name of url.searchParams.keys()) {
    if (!ALLOWED_PARAMS.includes(name)) {
      return fail(`has an unknown parameter "${name}"`);
    }
  }

  const region = url.searchParams.get("region");
  if (!region) {
    return fail('must include the parameter "region"');
  }

  const forcePathStyle = url.searchParams.get("forcePathStyle");
  if (forcePathStyle !== "true" && forcePathStyle !== "false") {
    return fail('must include the parameter "forcePathStyle" as true or false');
  }

  return {
    endpoint: `${url.protocol}//${url.host}`,
    region,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: forcePathStyle === "true",
    bucket: decodeURIComponent(segments[0]),
  };
});

/**
 * Parse a public base URL and remove its final slashes.
 *
 * The application sends this address to all users. For this reason, the URL
 * must not contain keys, parameters or a fragment.
 */
export const publicBaseUrlSchema = z.string().transform((value, ctx) => {
  const fail = (message: string) => {
    ctx.addIssue({ code: "custom", message });
    return z.NEVER;
  };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fail("is not a valid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return fail('must start with "http://" or "https://"');
  }

  if (url.username || url.password) {
    return fail("must not contain keys. This address is public");
  }

  if (url.search || url.hash) {
    return fail("must not contain parameters or a fragment");
  }

  return value.replace(/\/+$/, "");
});
