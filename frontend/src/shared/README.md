# Shared code

These files are **identical copies** in `backend/src/shared/` and `frontend/src/shared/`, so the website and the
API validate forms the same way. Edit them in the backend, then run `npm run sync:shared` in `backend/`.
CI runs `npm run check:shared` and fails if the copies differ.

Rules: no imports from outside this folder except `zod`; import siblings with a `.js` extension.
