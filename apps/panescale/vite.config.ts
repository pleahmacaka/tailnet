import adapter from "@sveltejs/adapter-node"
import { sveltekit } from "@sveltejs/kit/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      // hooks.server.ts makes this check itself, for every content type and
      // without needing to be told whether the browser uses http or https
      csrf: { trustedOrigins: ["*"] },
      csp: {
        directives: {
          "default-src": ["self"],
          "script-src": ["self"],
          // style attributes, and the policy editor adds its own style element
          "style-src": ["self", "unsafe-inline"],
          // profile pictures live wherever the identity provider keeps them
          "img-src": ["self", "data:", "https:"],
          "object-src": ["none"],
          "base-uri": ["none"],
          "form-action": ["self"],
          "frame-ancestors": ["none"]
        }
      }
    })
  ],
  server: { host: "127.0.0.1", port: 4270 }
})
