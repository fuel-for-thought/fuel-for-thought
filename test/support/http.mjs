// Calls an API handler the way Vercel would, without starting a server.
export async function call(handler, { method = 'GET', url = '/', body, cookie } = {}) {
  const headers = { host: 'localhost:3000' };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const request = { method, url, headers, body };
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(text) { this.text = text; },
  };
  await handler(request, response);
  return { status: response.statusCode, headers: response.headers, json: response.text ? JSON.parse(response.text) : null };
}
