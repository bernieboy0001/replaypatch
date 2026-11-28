/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  serverExternalPackages: [
    "ffmpeg-static",
    "playwright",
    "openai",
    "@midnight-ntwrk/onchain-runtime-v3",
  ],
  outputFileTracingIncludes: {
    "/api/analyze": [
      "./node_modules/ffmpeg-static/ffmpeg",
      "./sample-app/**/*",
    ],
    // The generated contract runtime loads its WASM with readFileSync at
    // runtime, so the file tracer cannot discover it from the import graph.
    "/api/qa": [
      "./node_modules/@midnight-ntwrk/onchain-runtime-v3/*.wasm",
      "./node_modules/@midnight-ntwrk/onchain-runtime-v3/*.js",
    ],
  },
};

export default nextConfig;
