import type { Horizon } from "./horizon";

/** The plane hands crates to the AirDrop component through here, without re-rendering the hero. */

/** Official AWS Architecture Icons live in public/aws-icons, named by `icon`. */
export const SERVICES = [
  { name: "S3", icon: "s3" },
  { name: "EC2", icon: "ec2" },
  { name: "Lambda", icon: "lambda" },
  { name: "Bedrock", icon: "bedrock" },
  { name: "DynamoDB", icon: "dynamodb" },
  { name: "IAM", icon: "iam" },
  { name: "CloudFront", icon: "cloudfront" },
] as const;
export type Service = (typeof SERVICES)[number];

export type Drop = {
  service: Service;
  /** Pixels, relative to the hero. */
  x: number;
  y: number;
  /** Pixels per second. The crate inherits the plane's speed. */
  vx: number;
  vy: number;
  /** Icon edge in pixels. */
  size: number;
  /** The Earth's edge, in the same pixels. The crate sets behind it and is gone. */
  horizon: Horizon;
};

export const dropper: { listener: ((drop: Drop) => void) | null } = { listener: null };
