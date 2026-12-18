/** The plane hands crates to the AirDrop component through here, without re-rendering the hero. */

export const SERVICES = ["S3", "EC2", "Lambda", "Bedrock", "DynamoDB", "IAM", "CloudFront"] as const;
export type Service = (typeof SERVICES)[number];

export type Drop = {
  service: Service;
  /** Pixels, relative to the hero. */
  x: number;
  y: number;
  /** Pixels per second. The crate inherits the plane's speed. */
  vx: number;
  vy: number;
  /** Crate edge in pixels. */
  size: number;
  /** The crate has faded out by the time it falls this far. */
  floor: number;
};

export const dropper: { listener: ((drop: Drop) => void) | null } = { listener: null };
