import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, "..");
const assetsDir = join(rootDir, "assets");
const assetsSvgDir = join(assetsDir, "svgs");
if (!existsSync(assetsDir) || !statSync(assetsDir).isDirectory()) {
  throw new Error("Expected assets directory to exist.");
}

if (!existsSync(assetsSvgDir) || !statSync(assetsSvgDir).isDirectory()) {
  throw new Error("Expected assets/svgs directory to exist.");
}

const iconSvgPath = join(assetsSvgDir, "icon.svg");
const splashSvgPath = join(assetsSvgDir, "splash.svg");
const androidForegroundSvgPath = join(assetsSvgDir, "android-icon-foreground.svg");
const androidMonochromeSvgPath = join(assetsSvgDir, "android-icon-monochrome.svg");
const androidBackgroundSvgPath = join(assetsSvgDir, "android-icon-background.svg");
const faviconSvgPath = join(assetsSvgDir, "favicon.svg");

const requiredSvgPaths = [
  iconSvgPath,
  splashSvgPath,
  androidForegroundSvgPath,
  androidMonochromeSvgPath,
  androidBackgroundSvgPath,
  faviconSvgPath,
];

for (const svgPath of requiredSvgPaths) {
  if (!existsSync(svgPath)) {
    throw new Error(`Missing required SVG source: ${svgPath}`);
  }
}

function renderSvgWithQuickLook(svgPath, size, outputPath) {
  const renderDir = mkdtempSync(join(tmpdir(), "summa-brand-render-"));
  execFileSync("qlmanage", ["-t", "-s", String(size), "-o", renderDir, svgPath], {
    cwd: rootDir,
    stdio: "ignore",
  });

  const quickLookOutput = join(renderDir, `${basename(svgPath)}.png`);
  copyFileSync(quickLookOutput, outputPath);
}

function composeSplashFromIcon(iconPath, outputPath) {
  const buildDir = mkdtempSync(join(tmpdir(), "summa-splash-compose-"));
  const swiftFilePath = join(buildDir, "compose-splash.swift");
  const swiftScript = String.raw`
import AppKit
import Foundation

let iconPath = CommandLine.arguments[1]
let outputPath = CommandLine.arguments[2]

let canvasWidth = 1284
let canvasHeight = 2778
let iconX: CGFloat = 332
let iconY: CGFloat = 1079
let iconSize: CGFloat = 620

guard let icon = NSImage(contentsOfFile: iconPath) else {
  fputs("Failed to load icon image\n", stderr)
  exit(1)
}

guard
  let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: canvasWidth,
    pixelsHigh: canvasHeight,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
  )
else {
  fputs("Failed to create bitmap rep\n", stderr)
  exit(1)
}

guard let context = NSGraphicsContext(bitmapImageRep: rep) else {
  fputs("Failed to create graphics context\n", stderr)
  exit(1)
}

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = context

NSColor.black.setFill()
NSBezierPath(rect: NSRect(x: 0, y: 0, width: CGFloat(canvasWidth), height: CGFloat(canvasHeight))).fill()

let targetRect = NSRect(x: iconX, y: iconY, width: iconSize, height: iconSize)
icon.draw(in: targetRect, from: NSRect(origin: .zero, size: icon.size), operation: .sourceOver, fraction: 1.0)

NSGraphicsContext.restoreGraphicsState()

guard let png = rep.representation(using: .png, properties: [:]) else {
  fputs("Failed to encode PNG\n", stderr)
  exit(1)
}

try png.write(to: URL(fileURLWithPath: outputPath))
`;
  writeFileSync(swiftFilePath, swiftScript);
  execFileSync("swift", [swiftFilePath, iconPath, outputPath], {
    cwd: rootDir,
    stdio: "ignore",
  });
}

renderSvgWithQuickLook(iconSvgPath, 1024, join(rootDir, "assets", "icon.png"));
renderSvgWithQuickLook(
  androidForegroundSvgPath,
  1024,
  join(rootDir, "assets", "android-icon-foreground.png"),
);
renderSvgWithQuickLook(
  androidMonochromeSvgPath,
  1024,
  join(rootDir, "assets", "android-icon-monochrome.png"),
);
composeSplashFromIcon(join(rootDir, "assets", "icon.png"), join(rootDir, "assets", "splash.png"));
renderSvgWithQuickLook(
  androidBackgroundSvgPath,
  1024,
  join(rootDir, "assets", "android-icon-background.png"),
);
renderSvgWithQuickLook(faviconSvgPath, 196, join(rootDir, "assets", "favicon.png"));

copyFileSync(
  join(rootDir, "assets", "icon.png"),
  join(
    rootDir,
    "ios",
    "Summa",
    "Images.xcassets",
    "AppIcon.appiconset",
    "App-Icon-1024x1024@1x.png",
  ),
);

console.log("Brand assets regenerated successfully.");
