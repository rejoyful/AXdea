// 가장자리에서 얼굴 중심이 놓일 수 있는 구간만 남긴다. 막힌 곳이 많아도 재시도하지 않는다.
function freeRanges(length, margin, obstacles) {
  const ranges = [];
  let cursor = margin;
  const end = length - margin;
  for (const [lo, hi] of obstacles.sort((a, b) => a[0] - b[0])) {
    const stop = Math.min(end, lo - margin);
    if (cursor < stop) ranges.push([cursor, stop]);
    cursor = Math.max(cursor, hi + margin);
    if (cursor >= end) break;
  }
  if (cursor < end) ranges.push([cursor, end]);
  return ranges;
}

// offset은 화면 왼쪽(위·아래) 또는 위쪽(좌·우)부터 얼굴 중심까지의 CSS 픽셀 거리.
export function choosePeek({ width, height, size, blocked = [], previousEdge, random = Math.random }) {
  if (![width, height, size].every((v) => Number.isFinite(v) && v > 0)) return null;
  const padding = Math.max(8, size * .14); // 기울기와 작은 장식 여유
  const margin = size / 2 + padding;
  const depth = size * .86 + padding;
  if (Math.min(width, height) < depth) return null;

  const edges = [];
  for (const edge of ["top", "bottom", "left", "right"]) {
    const horizontal = edge === "top" || edge === "bottom";
    const obstacles = [];
    for (const { left, right, top, bottom } of blocked) {
      if (right <= left || bottom <= top || right <= 0 || bottom <= 0 || left >= width || top >= height) continue;
      const distance = { top, bottom: height - bottom, left, right: width - right }[edge];
      if (distance < depth) obstacles.push(horizontal ? [left, right] : [top, bottom]);
    }
    const ranges = freeRanges(horizontal ? width : height, margin, obstacles);
    if (ranges.length) edges.push({ edge, ranges });
  }
  if (!edges.length) return null;

  // 방향별 확률은 균등하게, 한 방향 안에서는 빈 구간의 길이에 비례해 선택한다.
  const choices = edges.length > 1 ? edges.filter(({ edge }) => edge !== previousEdge) : edges;
  const { edge, ranges } = choices[Math.floor(random() * choices.length)];
  let point = random() * ranges.reduce((sum, [lo, hi]) => sum + hi - lo, 0);
  for (const [lo, hi] of ranges) {
    if (point < hi - lo) return { edge, offset: lo + point };
    point -= hi - lo;
  }
  return null;
}
