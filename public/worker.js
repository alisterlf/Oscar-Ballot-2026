// Angular's service worker, except that requests to other addresses go straight to the network.
// Without a connection, Angular's worker answers them with an empty "504", and Firestore then
// waits forever instead of failing. To keep files from another address offline, such as posters,
// let that address through here too.
self.addEventListener('fetch', (event) => {
  if (new URL(event.request.url).origin !== self.location.origin) event.stopImmediatePropagation();
});

importScripts('./ngsw-worker.js');
