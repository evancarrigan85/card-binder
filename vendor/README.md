# vendor

`anthropic-sdk-1.14.0.js` is the official Anthropic TypeScript SDK, [`@anthropic-ai/sdk`](https://www.npmjs.com/package/@anthropic-ai/sdk)
1.14.0 (published 24 Nov 2026), bundled into one file for the browser so the page needs no build step. The page loads it only when a
photo is read. Licence: Apache-2.0, copied in `anthropic-sdk-LICENSE`.

It was made like this, and can be made again the same way for a newer version (change the file name in `SDK_URL` in `index.html`):

```
mkdir sdkb && cd sdkb && npm init -y && npm i @anthropic-ai/sdk@1.14.0 esbuild
echo "export { default as Anthropic } from '@anthropic-ai/sdk';" > entry.mjs
npx esbuild entry.mjs --bundle --format=iife --global-name=AnthropicSDK --platform=browser --target=es2020 --minify --legal-comments=eof --outfile=anthropic-sdk-1.14.0.js
```

SHA-256 of the file in this folder: `8185ef23e5cb196554d162ade8d556e714a27bec5d990f2690d9fea63507e1c1`.
