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
     - ledViewingRule: the trade rule of thumb, 1 m per mm of pitch as the
       minimum and 3 m per mm as the comfortable distance.
     - acuityMaxPitchMm: the coarsest pitch a viewer with 1 arcminute acuity
       cannot resolve at a distance (distance in mm ÷ 3438). */
  function ledViewingRule(pitchMm) { return { minimumM: pitchMm, optimalM: pitchMm * 3 }; }
  function acuityMaxPitchMm(distanceM) { return distanceM * 1000 / 3438; }
  globalThis.AVFormulas = Object.freeze({ loadAmps, throwDistance, throwRatio, imageWidth, ledWallLayout, ledViewingRule, acuityMaxPitchMm });
})();
