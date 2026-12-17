# Deploy GalliGrid from GitHub

1. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` locally. Run `npm start` and then `npm run test:browser` in a second terminal.
2. When ready to publish, commit the project including `package-lock.json` to the GitHub branch you intend to deploy. Verify the files have reached GitHub. Keep `.next`, `node_modules` and private files out of Git.
3. In Vercel, choose **Add New → Project** and import **devyanshujasud-ai/junction_07**. Choose the branch containing the app as your production branch.
4. Use the **Next.js** framework preset and repository root. Select Node.js 24.x. Leave the install command, build command and output directory at their Next.js defaults. Vercel runs the build script from package.json. No environment variables, auth providers, database or paid map service are required.
5. Select **Deploy** when ready. Verify the map, a direct page refresh on `/lane/01`, the live demo, `/find` and `/?fallback=1` on the HTTPS domain.
6. Download the roadside sign from **Quick finder & QR** on the final domain. QR codes capture the current origin. Regenerate signs when the domain changes. Users scanning a protected preview must have access to that preview.

Use the Next.js runtime for dynamic listing URLs. A static export cannot resolve newly created host IDs. LocalStorage is scoped to the browser and origin. Test reservations and ticket records will not transfer between preview and production domains.
