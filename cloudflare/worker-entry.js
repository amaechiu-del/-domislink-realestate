import {WorkerEntrypoint} from "cloudflare:workers";
import worker from "./worker.js";
import {inspectPrivateEcosystem,approvedEmailConsent} from "./property-central-operations.js";
export default worker;
// Named service binding only, never mapped to a route/custom domain. Cloudflare
// operator must authorize a specific consuming Worker and verify existing grants.
export class PropertyEcosystem extends WorkerEntrypoint {
 async inspect(registryToken){return inspectPrivateEcosystem(this.env,registryToken)}
 async checkApprovedEmailConsent(registryToken){return approvedEmailConsent(this.env,registryToken)}
 async fetch(){return new Response(null,{status:404})}
}
