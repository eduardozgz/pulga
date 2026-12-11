# Sample gateway

These files are for a cluster that has no shared Gateway yet.
If your cluster already has a Gateway named `main` in the namespace `gateway`
with an HTTPS listener named `https` and a certificate for your domain, do not
apply this folder. The routes in `30-routes.yaml` attach to that listener.

Apply order:

1. `cluster-issuer.yaml`
2. `gateway.yaml`
3. `certificate.yaml`

See [`../README.md`](../README.md) for the full procedure.
