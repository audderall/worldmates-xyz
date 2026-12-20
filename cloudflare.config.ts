import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'worldmates',
    domains: ['worldmates.xyz'],
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    observability: { enabled: true, headSamplingRate: 0.01 },
    assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
    triggers: [
      triggers.scheduled({ schedule: '* * * * *' }),
      triggers.queue({ name: 'worldmates-results', maxBatchSize: 100, maxBatchTimeout: 2 }),
    ],
    env: {
      DB: bindings.d1({ name: 'worldmates', id: '0437deab-237e-4cdd-872e-a82344edb9b9' }),
      // needs worldmates.xyz onboarded to Email Sending
      EMAIL: bindings.sendEmail({ allowedSenderAddresses: ['verify@worldmates.xyz'] }),
      // sign-in and sign-up tries per IP address
      AUTH_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 10, period: 60 } }),
      RESULTS: bindings.queue({ name: 'worldmates-results' }),
    },
    exports: {
      Matchmaker: exports.durableObject({ storage: 'sqlite' }),
      Match: exports.durableObject({ storage: 'sqlite' }),
    },
  },
});
