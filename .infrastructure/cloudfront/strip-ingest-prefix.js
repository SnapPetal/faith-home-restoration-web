function handler(event) {
  var request = event.request;
  var uri = request.uri;

  if (uri === "/ingest") {
    request.uri = "/";
  } else if (uri.indexOf("/ingest/") === 0) {
    request.uri = uri.substring("/ingest".length);
  }

  return request;
}
