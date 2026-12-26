// Original line icons on a 24 x 24 grid. A path starting with "!" is filled.
const P = {
  new: 'M6 3h8l4 4v14H6zM14 3v4h4', open: 'M3 19V6h6l2 2h8v3M3 19l3-8h16l-3 8z', save: 'M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7',
  history: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2', notes: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', example: 'M4 12c0-4 3.500-6 8-6s8 2 8 6-3.500 6-8 6-8-2-8-6zM8 12c0-1.500 1.500-2.500 4-2.500s4 1 4 2.500-1.500 2.500-4 2.500-4-1-4-2.500z',
  turnoutadd: 'M3 17h12M3 17c5 0 8-3 11-8M18 14v6M15 17h6', turnoutin: 'M2 16h20M9 16c4 0 6-3 9-8M9 12v8',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h5',
  cut: 'M6 6l12 12M18 6L6 18M7.500 18.500a2.500 2.500 0 1 1-3-2.500M16.500 18.500a2.500 2.500 0 1 0 3-2.500', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', paste: 'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8M8 16h5',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5', all: 'M4 4h3M10 4h4M17 4h3v3M20 10v4M20 17v3h-3M14 20h-4M7 20H4v-3M4 14v-4M4 7V4M9 9h6v6H9z',
  zoomin: 'M15.500 15.500L21 21M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM7 10h6M10 7v6', zoomout: 'M15.500 15.500L21 21M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM7 10h6',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 9h8v6H8z', fitsel: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 14c2-4 6-4 8-4', list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  measure: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2', join: 'M3 18h4c5 0 5-12 10-12h4M7 15v6M17 3v6', section: 'M3 9h7M14 9h7M3 15h7M14 15h7M12 5v14',
  cube: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500', train: 'M6 4h12v11H6zM6 10h12M9 15l-3 5M15 15l3 5M7.500 18h9M9 7h6M9 12.500h.1M15 12.500h.1',
  export: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.1',
  omrif: 'M5 6a2.500 2.500 0 1 0 0 .1M19 6a2.500 2.500 0 1 0 0 .1M12 19a2.500 2.500 0 1 0 0 .1M7 7l4 9M17 7l-4 9M7.500 6h9', vector: 'M4 18C6 8 18 16 20 6M2.500 16.500h3v3h-3zM18.500 4.500h3v3h-3z', dxf: 'M4 20V4M4 20h16M8 16V8h4a4 4 0 0 1 0 8z',
  rotl: 'M5 5v5h5M5.500 10A8 8 0 1 1 5 15', rotr: 'M19 5v5h-5M18.500 10A8 8 0 1 0 19 15', angle: 'M4 19L16 5M4 19h16M11 19a8 8 0 0 0-2-6', flip: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z',
  unlink: 'M3 12h6M15 12h6M9 7v10M15 7v10M12 4v2M12 18v2', link: 'M3 12h18M12 7v10M9.500 9.500l2.500 2.500-2.500 2.500M14.500 9.500L12 12l2.500 2.500', glue: 'M8 11V7a4 4 0 0 1 8 0v4M5 11h14v9H5zM12 14v3',
  knife: 'M4 9h7M13 15h7M4 15h7M13 9h7M12 4l0 16', merge: 'M3 9h18M3 15h18M9 6v12M15 6v12M12 10v4', run: 'M3 17c6 0 6-10 12-10h6M3 12.500c4 0 4-9.500 10-9.500', net: 'M4 12h6l5-6h5M10 12l5 6h5',
  flexcurve: 'M3 19C8 19 6 5 20 5M3 14v7M16 3v5', straight: 'M3 10h18M3 14h18M6 8v8M12 8v8M18 8v8', curve: 'M4 20C4 11 11 4 20 4M8 20c0-7 5-12 12-12', easement: 'M2 19h7c7 0 11-5 12-14', divide: 'M3 12h18M9 8v8M15 8v8', parallel: 'M4 19C4 10 10 4 19 4M9 19c0-5 5-10 10-10',
  helix: 'M12 4c5 0 8 1.500 8 3.500S17 11 12 11 4 9.500 4 7.500 7 4 12 4M4 7.500v5C4 14.500 7 16 12 16s8-1.500 8-3.500M4 12.500v4c0 2 3 3.500 8 3.500s8-1.500 8-3.500',
  height: 'M4 20h16M12 17V4M8 8l4-4 4 4', raise: 'M4 20h16M7 15V8M4.500 10.500L7 8l2.500 2.500M16 8v7M13.500 12.500L16 15l2.500-2.500', slope: 'M3 19h18V6z', smooth: 'M3 18c6 0 12-12 18-12M3 21h18', clear: 'M4 20h16M7 5l10 10M17 5L7 15', unlock: 'M8 11V7.500a4 4 0 0 1 7.500-2M6 11h12v9H6z', lock: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z', profile: 'M3 20h18M4 16l5-4 4 2 7-8M9 12v8M13 14v6',
  normal: 'M3 10h18M3 14h18', tunnel: 'M4 20v-8a8 8 0 0 1 16 0v8M8 20v-7a4 4 0 0 1 8 0v7', bridge: 'M2 9h20M4 9v8M20 9v8M4 17c2-6 6-6 8 0M12 17c2-6 6-6 8 0M12 9v8', bank: 'M8 8h8l5 11H3zM10 8l-3 11M14 8l3 11',
  layers: 'M12 4l9 5-9 5-9-5zM3 13l9 5 9-5', label: 'M4 5h9l7 7-8 8-8-8zM8 9h.1', palette: 'M4 5h16v14H4zM9 5v14M4 10h5M4 14h5', recent: 'M4 7h10M4 12h7M4 17h5M17 12v8M13 16h8',
  table: 'M3 7h18v4H3zM5 11v8M19 11v8', tableL: 'M4 4h16v6h-9v10H4z', tableU: 'M4 4h16v16h-5V9H9v11H4z', free: 'M4 8l7-4 9 5-3 10-11 1z', line: 'M4 19L20 5M2.500 17.500h3v3h-3zM18.500 3.500h3v3h-3z', surface: '!M4 9l8-5 8 7-4 9H6z', rect: 'M4 6h16v12H4z', circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', dimension: 'M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3M3 6v12M21 6v12', house: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6', platform: 'M3 16h18v3H3zM6 16V9h12v7M4 9h16', road: 'M7 3L4 21M17 3l3 18M12 4v3M12 10v3M12 16v4', tree: 'M12 21v-6M12 3a6 6 0 0 0-3 11h6a6 6 0 0 0-3-11z',
  front: 'M8 8h12v12H8zM4 14V4h10', back: 'M4 4h12v12H4zM20 10v10H10', edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', addcorner: 'M4 18L12 6l8 12M12 10v6M9 13h6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 5h4v4h-4zM7 15h4v4H7z', grid: 'M4 4h16v16H4zM4 9.300h16M4 14.600h16M9.300 4v16M14.600 4v16', magnet: 'M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4', ruler: 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', mixed: 'M3 9h8M3 15h8M13 8h8M13 16h8M12 5v14', units: 'M4 7h16M4 4v6M20 4v6M8 19V13l3 4 3-4v6',
  help: 'M9 9a3 3 0 1 1 4 2.800c-.8.4-1 1-1 2.200M12 18h.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', close: 'M6 6l12 12M18 6L6 18', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', eyeoff: 'M3 3l18 18M6 7c-2.500 2-4 5-4 5s4 7 10 7c2 0 3.500-.6 5-1.500M10 5.200C16 4 22 12 22 12s-1 1.800-2.700 3.500', plus: 'M12 5v14M5 12h14', chevron: 'M8 10l4 4 4-4', right: 'M10 7l5 5-5 5', left: 'M14 7l-5 5 5 5', search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5', warn: 'M12 4l9 16H3zM12 10v4M12 17h.1',
  play: '!M7 4l13 8-13 8z', stop: '!M6 6h12v12H6z', swap: 'M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', top: 'M4 4h16v16H4zM12 8v8M8 12h8', reset: 'M4 12a8 8 0 1 0 2.300-5.700L4 8.500M4 4v4.500h4.500', walk: 'M13 4a1 1 0 1 0 0 .1M12 8l-2 6 4 3v4M10 14l-3 6M12 8l-4 3M12 8l3 3h3', pack: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', touchbox: 'M4 4h4M12 4h4M20 4v4M20 12v3M4 12v4M4 20h4M12 12l8 4-4 1-1 4z', touchadd: 'M4 4h10v10H4zM17 14v7M13.500 17.500h7',
  hill: 'M2 19c5 0 6-11 10-11s5 11 10 11zM9 14c2 1 4 1 6 0', hilloval: 'M12 6c5.500 0 10 2.700 10 6s-4.500 6-10 6-10-2.700-10-6 4.500-6 10-6zM12 9.500c3 0 5 1 5 2.500s-2 2.500-5 2.500-5-1-5-2.500 2-2.500 5-2.500z', hilldraw: 'M3 17c1-6 4-4 6-9s7-4 9 1 4 5 2 9-15 4-17-1zM8 15c1-3 3-3 4-5s4-1 4 1 1 3-1 4-6 2-7 0z', ground: 'M2 18h20M5 18l-1-4M7 18v-6M9 18l1-4M14 18l-1-4M16 18v-6M18 18l1-4',
  pond: 'M12 7c5.500 0 9 2 9 5s-3.500 5-9 5-9-2-9-5 3.500-5 9-5zM7 11c1.200-1 2.300-1 3.500 0M12 14c1.200-1 2.300-1 3.500 0', lake: 'M3 14c0-6 5-3 7-6s8-3 10 1 0 9-6 9S3 19 3 14zM8 13c1.200-1 2.300-1 3.500 0M12 10c1.200-1 2.300-1 3.500 0', river: 'M7 3c4 5-5 7-2 12 1 2 1 4 0 6M15 3c4 5-5 7-2 12 1 2 1 4 0 6M10 10.500l-1 3',
  module: 'M3 8h18v8H3zM3 11h18M3 13h18', setup: 'M3 4h7v7H3zM10 5h8v5h-8M3 11v7h7v-7M14 14h7v6h-7z', face: 'M5 4v16M5 7h9v10H5M17 9l3 3-3 3',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', dot: '!M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
};
export const iconNames = Object.keys(P);
export function icon(name, size = 20) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), d = P[name] || P.dot, solid = d[0] === '!';
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', solid ? d.slice(1) : d);
  p.setAttribute('fill', solid ? 'currentColor' : 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.6');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}
