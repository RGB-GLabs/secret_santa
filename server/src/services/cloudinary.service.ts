import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const PLACEHOLDER_PREFIX = "YOUR_";

export interface AvatarUploadResult {
  url: string;
  publicId: string;
}

function isConfiguredValue(value: string | undefined): value is string {
  return Boolean(value && value.trim().length > 0 && !value.startsWith(PLACEHOLDER_PREFIX));
}

function getCloudinaryCredentials(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();

  if (!isConfiguredValue(cloudName) || !isConfiguredValue(apiKey) || !isConfiguredValue(apiSecret)) {
    throw new AppError(
      "Profile picture uploads are not configured on the server. Add Cloudinary credentials and try again.",
      503,
    );
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * Uploads an avatar buffer to Cloudinary and returns a secure CDN URL.
 * Each user has a deterministic public id, so replacing an avatar overwrites
 * the previous image instead of leaving orphaned files behind.
 */
export async function uploadAvatarImage(
  fileBuffer: Buffer,
  userId: string,
): Promise<AvatarUploadResult> {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return new Promise<AvatarUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: env.CLOUDINARY_AVATAR_FOLDER,
        public_id: `user-${userId}`,
        overwrite: true,
        invalidate: true,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [
          {
            width: 512,
            height: 512,
            crop: "fill",
            gravity: "auto",
            quality: "auto",
            fetch_format: "auto",
          },
        ],
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(
            new AppError("Unable to upload your profile picture right now. Please try again.", 502),
          );
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    uploadStream.end(fileBuffer);
  });
}
