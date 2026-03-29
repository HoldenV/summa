import fs from "node:fs";
import { createCanvas } from "canvas";

const size = 1024;
const canvas = createCanvas(size, size);
const ctx = canvas.getContext("2d");

// Background
ctx.fillStyle = "#000000";
ctx.fillRect(0, 0, size, size);

// Grid Cell (White border)
const margin = 128;
const cellSize = size - margin * 2;
ctx.strokeStyle = "#FFFFFF";
ctx.lineWidth = 32;
ctx.strokeRect(margin, margin, cellSize, cellSize);

// Plus sign in top left
const plusSize = 128;
const plusMargin = margin + 64;
ctx.fillStyle = "#FFFFFF";
// Horizontal bar
ctx.fillRect(plusMargin, plusMargin + plusSize / 2 - 16, plusSize, 32);
// Vertical bar
ctx.fillRect(plusMargin + plusSize / 2 - 16, plusMargin, 32, plusSize);

// "S" in the middle
ctx.fillStyle = "#FFFFFF";
ctx.font = "bold 400px sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText("S", size / 2, size / 2 + 32);

const buffer = canvas.toBuffer("image/png");
fs.writeFileSync("./assets/icon.png", buffer);
console.log("Icon generated at ./assets/icon.png");
