/* One implementation of each planning formula that more than one tool uses.
   Classic script so AV Calculator and the LED Wall Calculator can load it;
   js/av-formulas.mjs re-exports it for module pages and the console packs.
   Every function is pure: numbers in, numbers out, no rounding for display. */
(() => {
  if (globalThis.AVFormulas) return;
  /* Current drawn by a real-power load on one leg: watts ÷ (volts × power factor).
     For a three-phase wye leg pass the line-to-neutral voltage. */
  function loadAmps(watts, volts, powerFactor) { return watts / (volts * powerFactor); }
  /* Projection throw. Ratio is distance ÷ image width. */
  function throwDistance(width, ratio) { return width * ratio; }
  function throwRatio(distance, width) { return distance / width; }
  function imageWidth(distance, ratio) { return distance / ratio; }
  /* LED wall built from whole cabinets. Rotation swaps the cabinet; a target
     size or target raster rounds up to whole cabinets on each axis. When the
     cabinet raster is not given on both axes it is derived from the pitch. */
  function ledWallLayout(input) {
    const mode = ['layout', 'targetSize', 'targetRaster', 'custom'].includes(input.mode) ? input.mode : 'layout';
    const given = Boolean(input.cabinetPixelsWide && input.cabinetPixelsHigh);
    const pitchDerivedWide = input.cabinetWidthMm / input.pitchMm;
    const pitchDerivedHigh = input.cabinetHeightMm / input.pitchMm;
    const enteredPixelsWide = given ? input.cabinetPixelsWide : Math.max(1, Math.round(pitchDerivedWide));
    const enteredPixelsHigh = given ? input.cabinetPixelsHigh : Math.max(1, Math.round(pitchDerivedHigh));
    const rotated = Boolean(input.rotated);
    const cabinetWidthMm = rotated ? input.cabinetHeightMm : input.cabinetWidthMm;
    const cabinetHeightMm = rotated ? input.cabinetWidthMm : input.cabinetHeightMm;
    const cabinetPixelsWide = rotated ? enteredPixelsHigh : enteredPixelsWide;
    const cabinetPixelsHigh = rotated ? enteredPixelsWide : enteredPixelsHigh;
    const whole = value => Math.max(1, Math.ceil(value - 1e-10));
    let cabinetsWide = input.cabinetsWide;
    let cabinetsHigh = input.cabinetsHigh;
    if (mode === 'targetSize') {
      cabinetsWide = whole(input.targetWidthFt * 304.8 / cabinetWidthMm);
      cabinetsHigh = whole(input.targetHeightFt * 304.8 / cabinetHeightMm);
    } else if (mode === 'targetRaster') {
      cabinetsWide = whole(input.targetWidthPx / cabinetPixelsWide);
      cabinetsHigh = whole(input.targetHeightPx / cabinetPixelsHigh);
    }
    return { mode, rotated, rasterGiven: given, enteredPixelsWide, enteredPixelsHigh, pitchDerivedWide, pitchDerivedHigh,
      cabinetWidthMm, cabinetHeightMm, cabinetPixelsWide, cabinetPixelsHigh, cabinetsWide, cabinetsHigh,
      wallWidthMm: cabinetWidthMm * cabinetsWide, wallHeightMm: cabinetHeightMm * cabinetsHigh,
      wallWidthPx: cabinetPixelsWide * cabinetsWide, wallHeightPx: cabinetPixelsHigh * cabinetsHigh };
  }
  /* Two different published LED viewing rules. They answer different questions
     and are kept apart on purpose:
     - ledViewingRule: the trade rules of thumb, 1 m per mm of pitch as the
       closest acceptable distance and 3 m per mm (the 10x rule) as the
       distance where pixels blend.
     - acuityMaxPitchMm: the coarsest pitch a viewer with 1 arcminute acuity
       cannot resolve at a distance (distance in mm ÷ 3438). */
  function ledViewingRule(pitchMm) { return { minimumM: pitchMm, optimalM: pitchMm * 3 }; }
  function acuityMaxPitchMm(distanceM) { return distanceM * 1000 / 3438; }
  /* The shared words for those numbers (2026-12-20). Two questions, not one:
     - Closest acceptable distance: the trade floor of 1 m per mm of pitch
       (ledViewingRule minimumM). closestAcceptableMaxPitchMm is its inverse.
     - Pixel blend: where a 20/20 eye (1 arcminute) no longer separates pixels.
       The exact distance is pitch × 3438 (pixelBlendDistanceM, the inverse of
       acuityMaxPitchMm). ledViewingRule optimalM is the 10x rule shorthand for
       it, 3 m per mm, which the LED Wall Calculator still shows. */
  function closestAcceptableMaxPitchMm(distanceM) { return distanceM; }
  function pixelBlendDistanceM(pitchMm) { return pitchMm * 3438 / 1000; }
  globalThis.AVFormulas = Object.freeze({ loadAmps, throwDistance, throwRatio, imageWidth, ledWallLayout, ledViewingRule, acuityMaxPitchMm, closestAcceptableMaxPitchMm, pixelBlendDistanceM });
})();
