import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required by Dockerfile's runtime stage, which copies `.next/standalone` - without this,
  // `next build` never produces that directory and the Docker image build fails at the
  // `COPY --from=builder /app/.next/standalone ./` step. Irrelevant for `pnpm run dev`/
  // `pnpm run start` outside Docker - only affects what `next build` emits.
  output: "standalone",
};

export default nextConfig;
