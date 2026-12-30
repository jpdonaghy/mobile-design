// Install before Vite's cache checks. WebKit needs the worker's embedding
// policy on a 304 response too, even when the original 200 provided it.
export function isolateGallery(_request, response) {
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
}

// Keep ordinary static preview representative of plain object storage.
export function galleryIsolation() {
  return {
    name: 'aura-gallery-isolation',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((request, response, next) => {
          isolateGallery(request, response);
          next();
        });
      },
    },
  };
}
