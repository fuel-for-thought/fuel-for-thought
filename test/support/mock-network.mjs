// For trying the pages without internet access: `node --import ./test/support/mock-network.mjs dev.mjs`.
// Answers Overpass requests from the test fixture (made-up coordinates). Use a throwaway database only.
import { locateElements, nearbyElements } from './overpass-fixture.mjs';

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url ?? input);
  if (url.includes('overpass')) {
    const query = decodeURIComponent(String(init.body || '').replace(/^data=/, ''));
    const elements = query.includes('around:') ? nearbyElements : locateElements;
    return new Response(JSON.stringify({ elements }), { headers: { 'Content-Type': 'application/json' } });
  }
  return realFetch(input, init);
};
