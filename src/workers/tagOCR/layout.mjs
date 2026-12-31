// 超宽屏两侧会增加留白，标签宽度不再跟随整张截图的宽度增长
export const minTagWidth = (width, height) => Math.min(width, (height * 16) / 9) * 0.1;

export const selectTagRects = rects => {
  if (!rects.length) return [];

  // 时间调节按钮与标签大小相近。优先取同尺寸、上三下二的标签区
  for (const first of rects) {
    const { x, y, w, h } = first;
    const nearby = rects.filter(r => Math.abs(r.w - w) < w * 0.1 && Math.abs(r.h - h) < h * 0.1);
    const top = nearby.filter(r => Math.abs(r.y - y) < h * 0.12);
    const second = top.find(r => r.x - x > w && r.x - x < w * 1.35);
    if (!second) continue;
    const third = top.find(r => Math.abs(r.x - second.x - (second.x - x)) < w * 0.1);
    if (!third) continue;

    const bottom = nearby.filter(r => r.y - y > h && r.y - y < h * 2);
    const left = bottom.find(r => Math.abs(r.x - x) < w * 0.1);
    const right = bottom.find(r => Math.abs(r.x - second.x) < w * 0.1);
    if (left && right && Math.abs(left.y - right.y) < h * 0.12) {
      return [first, second, third, left, right];
    }
  }

  // 裁剪过的截图或部分标签已选中时，仍允许识别剩余标签
  const widths = rects.map(r => r.w).sort((a, b) => a - b);
  const middleW = widths[Math.floor(widths.length / 2)];
  return rects.filter(r => r.w - middleW < middleW * 0.1);
};
