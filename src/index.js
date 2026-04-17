import { createCors, error, json, Router, withParams } from "itty-router";
import HcadStore from "./stores/hcadStore";

const router = Router();
const { preflight, corsify } = createCors({
  methods: ["GET", "POST"],
});

router
  .all("*", preflight, withParams)

  .get("/version", (req, env) => ({ version: env.VERSION || "1.0.0" }))

  .get("/search/:address", ({ address }, env) => {
    const hcad = new HcadStore(env.DB);
    return hcad.getAccountID(decodeURI(address));
  })

  .get("/property/:account", ({ account }, env) => {
    const hcad = new HcadStore(env.DB);
    return hcad.getProperty(account);
  })

  .get("/comps/:account", ({ account }, env) => {
    const hcad = new HcadStore(env.DB);
    return hcad.getComps(account);
  })

  .get("/lastUpdated", (req, env) => {
    const hcad = new HcadStore(env.DB);
    return hcad.getLastUpdated();
  });

export default {
  fetch: (request, env, ctx) =>
    router
      .handle(request, env, ctx)
      .then(json)
      .catch(error)
      .then(corsify),
};
