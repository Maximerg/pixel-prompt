export function catSvg(className = '') {
  return `<svg class="pixel-sprite cat-sprite ${className}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges">
    <path d="M5 12H2V8H5V5H8V2H11V5H21V2H24V5H27V8H30V12H28V20H25V25H7V20H4V12H5Z" fill="#F25C38"/>
    <path d="M5 5H8V2H11V8H5V5ZM21 8V2H24V5H27V8H21Z" fill="#FFB81C"/>
    <path d="M7 10H25V19H22V23H10V19H7V10Z" fill="#FF8A1C"/>
    <path d="M9 11H23V17H9V11Z" fill="#FFB81C"/>
    <path d="M10 13H12V15H10V13ZM20 13H22V15H20V13Z" fill="#20201E"/>
    <path d="M15 16H17V18H15V16Z" fill="#FFF4D6"/>
    <path d="M14 19H18V20H14V19Z" fill="#20201E"/>
    <path d="M3 20H7V23H10V27H7V25H4V23H3V20ZM25 20H29V25H26V27H23V25H25V20Z" fill="#F25C38"/>
    <path d="M11 23H21V27H11V23Z" fill="#F25C38"/>
    <path d="M8 17H3V18H8V17ZM24 17H29V18H24V17Z" fill="#20201E"/>
  </svg>`;
}

export function bugSvg(className = '') {
  return `<svg class="pixel-sprite bug-sprite ${className}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges">
    <path d="M7 5H4V2H6V5H9V7H15V5H18V2H20V5H17V8H20V18H17V21H7V18H4V8H7V5Z" fill="#D89CFF"/>
    <path d="M7 8H17V17H7V8Z" fill="#A75DE2"/>
    <path d="M8 10H10V12H8V10ZM14 10H16V12H14V10Z" fill="#FFF8ED"/>
    <path d="M9 15H15V17H9V15Z" fill="#20201E"/>
    <path d="M2 10H4V13H2V10ZM20 10H22V13H20V10Z" fill="#D89CFF"/>
  </svg>`;
}

export function goalSvg(type, className = '') {
  if (type === 'door') {
    return `<svg class="pixel-sprite goal-sprite ${className}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges"><path d="M5 28V4H27V28H5Z" fill="#20201E"/><path d="M8 25V7H24V25H8Z" fill="#FF8A1C"/><path d="M11 25V10H21V25H11Z" fill="#FFD84D"/><path d="M18 17H20V19H18V17Z" fill="#20201E"/><path d="M3 28H29V30H3V28Z" fill="#F25C38"/></svg>`;
  }
  if (type === 'plant') {
    return `<svg class="pixel-sprite goal-sprite ${className}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges"><path d="M14 14H18V27H14V14Z" fill="#378B68"/><path d="M8 10H14V14H18V10H24V16H18V20H14V16H8V10Z" fill="#63C174"/><path d="M10 4H14V8H18V4H22V10H18V14H14V10H10V4Z" fill="#FF8FC7"/><path d="M8 25H24L22 30H10L8 25Z" fill="#F25C38"/><path d="M7 24H25V27H7V24Z" fill="#FF8A1C"/></svg>`;
  }
  return `<svg class="pixel-sprite goal-sprite ${className}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges"><path d="M4 7H28V25H4V7Z" fill="#20201E"/><path d="M7 10H25V19H7V10Z" fill="#D89CFF"/><path d="M10 12H13V15H10V12ZM19 12H22V15H19V12Z" fill="#FFF8ED"/><path d="M12 22H20V25H12V22Z" fill="#FF8A1C"/><path d="M9 25H7V29H9V25ZM23 25H25V29H23V25Z" fill="#F25C38"/><path d="M12 3H20V7H12V3Z" fill="#FFD84D"/></svg>`;
}

export function starSvg(filled = true) {
  return `<svg class="star-sprite ${filled ? 'is-filled' : ''}" viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><path d="M10 2H14V7H19V9H22V13H19V16H16V22H13V19H10V22H7V16H4V13H2V9H5V7H10V2Z" fill="currentColor"/></svg>`;
}
