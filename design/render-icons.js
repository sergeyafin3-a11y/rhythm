// Turns design/icon.svg into the home-screen icons.  Run from the repo root:  osascript -l JavaScript design/render-icons.js
ObjC.import('AppKit');
const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
const src = $.NSImage.alloc.initWithContentsOfFile(root + '/design/icon.svg');
function render(name, px, inset){
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, px, px, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  /* the maskable icon keeps the globe inside the safe circle: the sky fills the edges */
  $.NSColor.colorWithSRGBRedGreenBlueAlpha(0x0B / 255, 0x1B / 255, 0x33 / 255, 1).setFill;
  $.NSRectFill($.NSMakeRect(0, 0, px, px));
  if(inset){
    const g = $.NSGradient.alloc.initWithStartingColorEndingColor($.NSColor.colorWithSRGBRedGreenBlueAlpha(0x1C / 255, 0x4A / 255, 0x55 / 255, 1), $.NSColor.colorWithSRGBRedGreenBlueAlpha(0x0B / 255, 0x1B / 255, 0x33 / 255, 1));
    g.drawInRectAngle($.NSMakeRect(0, 0, px, px), 90);
  }
  const m = Math.round(px * inset);
  src.drawInRect($.NSMakeRect(m, m, px - 2 * m, px - 2 * m));
  $.NSGraphicsContext.restoreGraphicsState;
  rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $()).writeToFileAtomically(root + '/' + name, true);
}
render('icon-180.png', 180, 0);
render('icon-192.png', 192, 0);
render('icon-512.png', 512, 0);
render('icon-512-maskable.png', 512, 0.06);
'icons written';
