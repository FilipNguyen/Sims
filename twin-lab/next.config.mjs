import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // This app lives in twin-lab/ inside a repo whose root is a separate Python
  // project. Without this, `next build`'s "Collecting build traces" step infers
  // the workspace root as the repo root and walks up into the parent — which
  // fails on Vercel's subdirectory deploy. Pin tracing to this folder.
  experimental: {
    outputFileTracingRoot: __dirname,
  },
};

export default nextConfig;
