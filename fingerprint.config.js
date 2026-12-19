/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  // Inline Swift modules are not hashed by default; include them so runtime versions change with native code.
  extraSources: [
    { type: 'dir', filePath: 'native/ios', reasons: ['inlineModules'] },
  ],
}
