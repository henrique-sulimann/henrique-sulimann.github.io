import { drawMap } from "./map.js";
import { drawSkyline } from "./skyline.js";

document.documentElement.classList.add("js");
drawMap(document.querySelector("#map"), document.querySelector(".follow"));

try {
  const response = await fetch("data/activity.json");
  if (!response.ok) throw new Error(`data/activity.json returned ${response.status}`);
  const data = await response.json();
  document.querySelector("#year").hidden = false;
  drawSkyline(data);
} catch (error) {
  document.querySelector("#activity").hidden = true;
  console.error(error);
}
