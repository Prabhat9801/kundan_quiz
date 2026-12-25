// Cache-busting URL for question-bank files: the build id changes on every build,
// so browsers never keep serving stale question JSON after a redeploy.
// eslint-disable-next-line no-undef
const BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev'

export function qurl(path) {
  return `${path}?v=${BUILD_ID}`
}
