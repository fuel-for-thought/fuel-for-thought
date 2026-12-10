export async function requestJson(path, input) {
  const options = { cache: 'no-store' };
  if (input !== undefined) Object.assign(options, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || 'The request failed. Please try again.'), { status: response.status });
  }
  return data;
}
