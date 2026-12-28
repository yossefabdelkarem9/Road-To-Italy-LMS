import type { NextConfig } from 'next'

const config: NextConfig = {
  serverExternalPackages: ['@node-rs/argon2', 'postgres'],
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: '60mb' } },
  poweredByHeader: false,
  agentRules: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        // يوتيوب محتاج يعرف الموقع اللي بيعرض المشغل
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }]
  },
}
export default config
