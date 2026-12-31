import proxy from "express-http-proxy"

export const proxyWithHeader = (serviceUrl) => {
  return proxy(serviceUrl, {
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      // Never allow clients to spoof internal identity headers
      delete proxyReqOpts.headers["x-user-id"]
      delete proxyReqOpts.headers["x-is-guest"]
      delete proxyReqOpts.headers["x-credits"]

      if (srcReq.user) {
        proxyReqOpts.headers["x-user-id"] = String(srcReq.user.userId)
        proxyReqOpts.headers["x-is-guest"] = srcReq.user.isGuest ? "true" : "false"
      }
      return proxyReqOpts
    },
  })
}
