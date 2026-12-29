// Fictional examples only. IDs are stable links, so append new examples.
export const challenges = [
  {
    id: 'express', label: 'Express', path: 'server/cache.js',
    source: 'const port = process.env.PORT ?? 3000;\nconst cache = process.env["REDIS_URL"];',
    template: 'PORT=\n', choices: ['CACHE_URL', 'REDIS_URL', 'REDIS_PORT'],
    hint: 'Look at the name inside the square brackets.',
    explanation: 'The cache reads REDIS_URL. Adding its name lets the next developer know what to configure.'
  },
  {
    id: 'vite', label: 'Vite + React', path: 'src/App.tsx',
    source: 'const url = import.meta.env.VITE_API_URL;\nconst dev = import.meta.env.DEV;',
    template: '# Browser settings\n', choices: ['DEV', 'API_URL', 'VITE_API_URL'],
    hint: 'Vite supplies DEV automatically. Keep the full name of the URL setting.',
    explanation: 'Vite provides DEV. This example needs a public API address in VITE_API_URL. Keep private credentials on the server.'
  },
  {
    id: 'next', label: 'Next.js', path: 'app/api/orders/route.ts',
    source: 'const { ORDERS_DB: db } = process.env;\nconst region = process.env.REGION;',
    template: 'REGION=\n', choices: ['ORDERS_DB', 'db', 'DATABASE_URL'],
    hint: 'Which name comes before the colon?',
    explanation: 'db is a local alias. The server reads ORDERS_DB from its environment.'
  }
];
