import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { arrival, page } from './tools/page'
import { pdfData } from './tools/pdfjs.mjs'
import { notableOwners } from './tools/notable-owners.mjs'

export default defineConfig({
  plugins: [react(), page(), arrival(), pdfData(), notableOwners()],
  build: { target: 'es2022' },
  // (the file store's client, when a file cannot be sent, tries again this many times, each wait twice the last:
  // its own ten is a quarter of an hour and more of "Uploading…" before Settings can say the file did not go)
  define: { 'process.env.VERCEL_BLOB_RETRIES': JSON.stringify('3') },
  server: { host: '127.0.0.1' },
  resolve: { dedupe: ['react', 'react-dom'] },
})
