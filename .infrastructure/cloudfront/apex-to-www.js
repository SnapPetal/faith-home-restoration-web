// CloudFront Function (viewer-request). No Node APIs.
// Returns one 301 to https://www for both HTTP and HTTPS apex requests.
// The distribution viewer protocol policy must stay allow-all. redirect-to-https
// would answer HTTP with a 301 to https://faithhomerestoration.org first.
function handler(event) {
  var request = event.request;
  var location = "https://www.faithhomerestoration.org" + request.uri;
  var params = [];
  var query = request.querystring || {};
  var key;

  for (key in query) {
    if (!Object.prototype.hasOwnProperty.call(query, key)) continue;
    var entry = query[key];
    if (entry.multiValue) {
      var i;
      for (i = 0; i < entry.multiValue.length; i++) {
        params.push(
          encodeURIComponent(key) +
            "=" +
            encodeURIComponent(entry.multiValue[i].value)
        );
      }
    } else if (entry.value) {
      params.push(
        encodeURIComponent(key) + "=" + encodeURIComponent(entry.value)
      );
    } else {
      params.push(encodeURIComponent(key));
    }
  }

  if (params.length > 0) location += "?" + params.join("&");

  return {
    statusCode: 301,
    statusDescription: "Moved Permanently",
    headers: {
      location: { value: location },
    },
  };
}
