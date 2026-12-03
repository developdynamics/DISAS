type ScrubbableEvent = {
  request?: {
    url?: string;
    query_string?: unknown;
    data?: unknown;
    headers?: unknown;
    cookies?: unknown;
  };
  user?: unknown;
};

export function scrubSentryEvent<T extends ScrubbableEvent>(event: T): T {
  if (event.request) {
    if (event.request.url) {
      try {
        const url = new URL(event.request.url);
        url.search = "";
        url.hash = "";
        event.request.url = url.toString();
      } catch {
        event.request.url = event.request.url.split(/[?#]/, 1)[0];
      }
    }

    delete event.request.query_string;
    delete event.request.data;
    delete event.request.headers;
    delete event.request.cookies;
  }

  delete event.user;
  return event;
}
