// Small inline icons (24×24, drawn with the text color). Used by the page templates and the browser scripts.
const svg = (paths, label = '') => `<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"'}>${paths}</svg>`;

export const icons = {
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.4" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.4" fill="currentColor" stroke="none"/>'),
  flag: svg('<path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>'),
  message: svg('<path d="M21 11.5a7.5 7.5 0 0 1-7.5 7.5H8l-5 3v-7a7.5 7.5 0 0 1 7.5-11h3a7.5 7.5 0 0 1 7.5 7.5Z"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>'),
  unlock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2M12 15v2"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v6M14 10v6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  thumbsUp: svg('<path d="M7 10.5v10M7 10.5l4-7.5a2.2 2.2 0 0 1 2.6 2.6L12.8 9h5.4a2 2 0 0 1 2 2.4l-1.4 7.2a2 2 0 0 1-2 1.6H7M7 10.5H4.5v10H7"/>'),
  eye: svg('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>'),
  eyeOff: svg('<path d="m3 3 18 18M10 6.2c.6-.1 1.3-.2 2-.2 6.5 0 10 6 10 6a16 16 0 0 1-3 3.3M6.3 7.7A16 16 0 0 0 2 12s3.5 6 10 6c1.5 0 2.8-.3 3.9-.8"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>'),
  tag: svg('<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.3 7.3a1 1 0 0 1-1.4 0z"/><circle cx="8.2" cy="8.2" r="1.4"/>'),
  walk: svg('<circle cx="13.5" cy="4.2" r="1.8"/><path d="M12.7 7.8 11 14.2l-2.6 6.6M11 14.2l3 2.8.6 3.8M7.8 11.6l4.9-3.8 2 3.4 3 .9"/>'),
  leaf: svg('<path d="M5 20c-.6-8.6 4.4-15 15-15 .3 9.8-5 15.6-14.4 15"/><path d="M5 20c3-5 6.5-8.3 10.5-10.5"/>'),
  dumbbell: svg('<path d="M3 10v4M6.5 7v10M17.5 7v10M21 10v4M6.5 12h11"/>'),
  bookmark: svg('<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-3.8 3.8-5.8 7.5-5.8s6.9 2 7.5 5.8"/>'),
  locate: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
  refresh: svg('<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5"/>'),
  utensils: svg('<path d="M7 3v18M4.5 3v5.5a2.5 2.5 0 0 0 5 0V3M17.5 21V3c-2.2 1.2-3.5 4-3.5 7.5V13h3.5"/>'),
  bowl: svg('<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 7.5c1.2-1.3 2.8-1.3 4 0s2.8 1.3 4 0M8.5 20.5h7"/>'),
  cup: svg('<path d="M5 8.5h11.5V14a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-5-5z"/><path d="M16.5 10.5h1.2a2.4 2.4 0 0 1 0 4.8h-1.2M8.5 3.5v2M12.5 3.5v2"/>'),
};
