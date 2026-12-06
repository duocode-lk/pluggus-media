// Vercel entry point: the whole Express API runs as one Vercel Function, and backend/vercel.json
// sends every path here. It loads the app compiled by `npm run vercel-build`; locally the API
// still runs from src/server.ts (`npm run dev`).
import { createApp } from '../dist/app.js';

export default createApp();
