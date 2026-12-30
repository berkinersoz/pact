// The favour pictures, copied from the D-Jar board, each in a box of 100.

type Art = { tint: string; xml: string };

export const favours: Record<string, Art> = {
  dinner: {
    tint: '#FFDDA6',
    xml:
      '<path d="M34 28q-6-8 0-14M50 26q-6-8 0-14M66 28q-6-8 0-14" fill="none" stroke="#222222" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M16 46h68v26q0 16-16 16H32q-16 0-16-16Z" fill="#D9532F"/><path d="M12 40h76v9H12Z" fill="#222222"/>' +
      '<path d="M8 58h8M84 58h8" stroke="#222222" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M28 58v12" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>',
  },
  letter: {
    tint: '#FFD9E0',
    xml:
      '<rect x="10" y="26" width="80" height="54" rx="6" fill="#FFFFFF" stroke="#222222" stroke-width="4"/>' +
      '<path d="M12 30l38 28 38-28" fill="none" stroke="#222222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M50 74c-14-9-12-20-5-20 3 0 5 3 5 4 0-1 2-4 5-4 7 0 9 11-5 20Z" fill="#D9532F"/>',
  },
  mug: {
    tint: '#F1E4FB',
    xml:
      '<path d="M36 26q-6-7 0-14M52 26q-6-7 0-14" fill="none" stroke="#222222" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M16 36h56v32q0 18-18 18H34q-18 0-18-18Z" fill="#FFFFFF" stroke="#222222" stroke-width="4"/>' +
      '<path d="M72 46h6q12 0 12 11T78 68h-6" fill="none" stroke="#222222" stroke-width="5"/>' +
      '<path d="M44 72c-14-9-12-20-5-20 3 0 5 3 5 4 0-1 2-4 5-4 7 0 9 11-5 20Z" fill="#D9532F"/>',
  },
  bath: {
    tint: '#E6E0FA',
    xml:
      '<g fill="#FFFFFF" stroke="#222222" stroke-width="3"><circle cx="32" cy="42" r="10"/>' +
      '<circle cx="48" cy="36" r="13"/><circle cx="66" cy="42" r="10"/></g>' +
      '<path d="M8 48h84q-2 34-26 34H34Q10 82 8 48Z" fill="#CBB8F0" stroke="#222222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M28 82l-4 8M72 82l4 8" stroke="#222222" stroke-width="5" stroke-linecap="round"/>',
  },
  breakfast: {
    tint: '#FFE9B0',
    xml:
      '<path d="M6 66h88v8q0 6-6 6H12q-6 0-6-6Z" fill="#C98A56" stroke="#222222" stroke-width="3"/>' +
      '<path d="M14 58q0-12 18-12t18 12v8H14Z" fill="#F7B267" stroke="#222222" stroke-width="3"/>' +
      '<path d="M58 44h22v14q0 8-8 8h-6q-8 0-8-8Z" fill="#FFFFFF" stroke="#222222" stroke-width="3"/>' +
      '<path d="M34 40V22" stroke="#6D5885" stroke-width="4"/><circle cx="34" cy="18" r="9" fill="#D9532F"/>',
  },
};
