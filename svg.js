const ns = "http://www.w3.org/2000/svg";

export function el(name, attributes = {}, ...children) {
  const node = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export const points = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

export function keepTextSize(svg) {
  const fit = () => {
    const width = svg.getBoundingClientRect().width;
    if (width) svg.style.setProperty("--k", Math.max(1, svg.viewBox.baseVal.width / width).toFixed(3));
  };
  new ResizeObserver(fit).observe(svg);
  fit();
}
