# FinSys embedding service — deployment record

## Resources
- Supabase project: `finsys` (`nxjopikdvjxdywthtmum`), region `eu-west-1`, created 2026-12-23.
- Cloudflare Worker: `finsys-embedding-api`, deployment `062bbcc2dd2b42a296beb95e5ab51c6a`.
- Worker URL: https://finsys-embedding-api.stevenedwardraagas.workers.dev
- Model binding: Workers AI `AI`, model `@cf/baai/bge-m3`, output validation fixed at 1024 dimensions.
- Auth: request bearer token is checked against Supabase Auth `/auth/v1/user`; publishable key is a Worker binding, not a browser credential.
- Rate limit: Cloudflare binding, 12 requests / user / 60 seconds.
- CORS origin: `https://raagassteven6-max.github.io`.

## Quota guard
Migration `finsys_embedding_usage_quota` installs an atomic UTC-day token reservation function. It caps FinSys estimated input tokens at 100,000 globally and 25,000 per authenticated user, with serialized reservation and fail-closed RPC handling. This is a conservative application cap, not a Cloudflare neuron meter. Cloudflare Workers AI free allocation is 10,000 Neurons/day; on the Workers Free plan requests beyond the included allocation fail. Confirm account plan and monitor actual Neuron usage in Cloudflare before production use.

## Important deployment boundary
The Worker and quota guard are deployed, but the FinSys browser application is not yet wired to Supabase Auth or this Worker. The IndexedDB upload/import queue integration and full regression suite are still required before enabling automatic production indexing. The existing GitHub Pages origin above is a configured CORS origin, not proof of a completed app auth deployment.

## Security
- No Cloudflare API token or Supabase service-role key is present in the Worker source.
- Browser data remains local-first. Only explicitly submitted chunk text is sent to the embedding Worker; never send financial records to an LLM.
- Exact IDs, dates, amounts and currencies must continue to use structured/lexical matching; vector similarity is supplementary.
