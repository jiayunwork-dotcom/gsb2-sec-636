function portion(grams: number, pieces: number): number {
  if (pieces < 1) throw new Error('件数不足一件');
  if (grams <= 0) throw new Error('称量值应大于零');
  return Math.round(grams / pieces * 10) / 10;
}

function glaze(grams: number, pieces: number): number {
  return portion(grams * 0.85, pieces);
}

function clay(grams: number, pieces: number): number {
  return portion(grams * 0.95, pieces);
}

export function mix(material: string, grams: number, pieces: number): number {
  if (material === 'glaze') return glaze(grams, pieces);
  return clay(grams, pieces);
}
