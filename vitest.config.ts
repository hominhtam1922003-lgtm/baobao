import { defineConfig } from 'vitest/config';

/**
 * Vitest cho logic app (src/**). Thư mục qa/ là Playwright — chạy riêng
 * bằng `npm run qa`, không để vitest nhặt nhầm file .spec.ts của nó.
 */
export default defineConfig({
  test: {
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build}.config.*',
      'qa/**',
    ],
  },
});
