export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * People who prefer reduced motion or save data, and computers without a working graphics card, get
 * the still picture and download nothing else.
 */
export function canShowLiveCity(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !prefersReducedMotion() && !connection?.saveData && hasGraphicsCard();
}

/** Browsers can imitate a graphics card in software, which would freeze the page for seconds. */
function hasGraphicsCard(): boolean {
  const context = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!context) {
    return false;
  }
  // Asked by name, because some browsers ignore the option above.
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const name = String(context.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** Phones and tablets, which get a lighter scene. */
export function isSmallDevice(): boolean {
  return window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
}
