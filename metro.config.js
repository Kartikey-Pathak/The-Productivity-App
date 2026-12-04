const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

const threeModulePath = path.resolve(
  __dirname,
  "node_modules/three/build/three.module.js",
);

const r3fNativePath = path.resolve(
  __dirname,
  "node_modules/@react-three/fiber/native/dist/react-three-fiber-native.cjs.js",
);

config.resolver = {
  ...config.resolver,
  resolveRequest: (context, moduleName, platform) => {
    // React Native does not implement process.emitWarning(), which three.cjs calls on load
    if (moduleName === "three") {
      return { type: "sourceFile", filePath: threeModulePath };
    }
    if (platform !== "web" && moduleName === "@react-three/fiber") {
      return { type: "sourceFile", filePath: r3fNativePath };
    }
    return context.resolveRequest(context, moduleName, platform);
  },
};

module.exports = withNativewind(config);
