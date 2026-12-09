# Sample gateway

These files are for a cluster that has no shared Gateway yet.
If your cluster already has a Gateway named `main` in the namespace `gateway`
with a certificate for your domain, do not apply this folder.

Apply order:

1. `cluster-issuer.yaml`
2. `gateway.yaml`
3. `certificate.yaml`

See `docs/deployment.md` for the full procedure.
