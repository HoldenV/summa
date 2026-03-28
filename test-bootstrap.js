const originalKeys = globalThis.Object.keys;
globalThis.Object.keys = function (obj) {
  if (obj === undefined) {
    globalThis.console.trace("Object.keys(undefined) called");
  }
  return originalKeys(obj);
};

const originalValues = globalThis.Object.values;
globalThis.Object.values = function (obj) {
  if (obj === undefined) {
    globalThis.console.trace("Object.values(undefined) called");
  }
  return originalValues(obj);
};

// ... try to run something here...
