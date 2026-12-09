# PULGA deployment manual (Kubernetes)

This document describes how to deploy PULGA on a lightweight Kubernetes
cluster (k3s). Kubernetes is the only supported production environment. The
Docker Compose file of the repository (`docker-compose.dev.yaml`) is for
development only.

The sample manifests are in the `deploy/k8s/` folder of the repository.

The values `pulga.example.com`, `ghcr.io/example/pulga` and `CHANGE_ME` are
placeholders. Replace them with the real values of each installation.

## 1. Deployment architecture

The application has seven services. All of them run in the `pulga` namespace.

| Service     | Kind        | Image                     | Port  | Function                                               |
| ----------- | ----------- | ------------------------- | ----- | ------------------------------------------------------ |
| `frontend`  | Deployment  | `ghcr.io/<repo>/frontend` | 80    | Static web application, served by NGINX.               |
| `backend`   | Deployment  | `ghcr.io/<repo>/backend`  | 3000  | REST API, OAuth2 authentication and WebSocket gateway. |
| `worker`    | Deployment  | `ghcr.io/<repo>/worker`   | —     | Video analysis and transcoding with FFmpeg.            |
| `gc`        | Deployment  | `ghcr.io/<repo>/gc`       | —     | Daily cleanup of incomplete uploads and old rooms.     |
| `mongo`     | StatefulSet | `mongo:8`                 | 27017 | Main database (replica set `rs0`).                     |
| `redis`     | StatefulSet | `redis:8`                 | 6379  | Sessions, room state, cache and messaging.             |
| `seaweedfs` | StatefulSet | `chrislusf/seaweedfs`     | 8333  | Object storage with an S3-compatible API.              |

External traffic enters through one point: a `Gateway` of the Kubernetes
Gateway API, implemented by NGINX Gateway Fabric. The Gateway terminates TLS
and routes each request by its path:

| Path    | Target           | Notes                                                                      |
| ------- | ---------------- | -------------------------------------------------------------------------- |
| `/api/` | `backend:3000`   | The `/api` prefix is removed. Supports WebSocket and uploads up to 100 MB. |
| `/hls/` | `seaweedfs:8333` | `GET` and `HEAD` only. Anonymous, read-only access to the `hls` bucket.    |
| `/`     | `frontend:80`    | All other requests.                                                        |

MongoDB, Redis and SeaweedFS are not published outside the cluster.

## 2. Prerequisites

- A server or virtual machine with Ubuntu Server 24.04 LTS or Debian 12.
  - Recommended minimum: 4 cores, 8 GB of memory and 20 GB of disk for the
    system.
  - Additional disk space for the media content.
- Administrator access (`sudo`) through SSH.
- A domain name with a DNS A record that points to the public address of the
  server.
- Ports 80 and 443 reachable from the Internet.
- A TMDB API key.
- OAuth2 credentials for at least one provider (Discord or Google).
- An account with read access to the images in the `ghcr.io` registry, if the
  repository is private.
- Optional: a supported GPU (Intel, AMD or NVIDIA) in the node that runs the
  transcoding.

Register this callback address in the OAuth2 provider:

```
https://pulga.example.com/api/auth/callback/<provider>
```

## 3. Cluster installation

### 3.1. k3s

k3s includes the Traefik ingress controller by default. This deployment uses
NGINX Gateway Fabric, so Traefik is disabled.

```bash
curl -sfL https://get.k3s.io | sh -s - --disable=traefik

mkdir -p ~/.kube
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown "$USER" ~/.kube/config

kubectl get nodes
```

The node must show the `Ready` status.

**Ubuntu with kernel 7.0 and containerd 2.3.7 or older.** On this system,
AppArmor gives each container a label that the profile of containerd does
not allow in its `signal` and `ptrace` rules. A process in a container then
cannot signal or inspect another process in the same container. The first
visible result is in section 3.3: the pod of the Gateway never becomes ready,
and its log shows `failed to reload NGINX permission denied`. The kernel log
of the node shows the cause:

```bash
sudo journalctl -k | grep 'apparmor="DENIED"' | grep '//&unconfined'
```

The correction is merged in containerd (pull request 14487) and comes with a
later release. Until then, put the profile of containerd with these two more
rules in `/etc/apparmor.d/cri-containerd.apparmor.d` on every node, before
k3s starts:

```text
signal (send,receive) peer=cri-containerd.apparmor.d//&*,
ptrace (trace,tracedby,read,readby) peer=cri-containerd.apparmor.d//&*,
```

Load the file with
`sudo apparmor_parser -r -K /etc/apparmor.d/cri-containerd.apparmor.d`.
Running containers use it at once. Remove the file when k3s includes a
containerd version with the correction.

To add a second node (for example, a machine for transcoding only), run this
command on that machine:

```bash
# Get the token on the server: sudo cat /var/lib/rancher/k3s/server/token
curl -sfL https://get.k3s.io | K3S_URL=https://<server-ip>:6443 K3S_TOKEN=<token> sh -
```

### 3.2. Helm

```bash
curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
```

### 3.3. Gateway API and NGINX Gateway Fabric

The versions below are the versions of the reference environment. Check the
latest stable version of each component before you install it.

```bash
kubectl apply -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.0/standard-install.yaml

helm install ngf oci://ghcr.io/nginx/charts/nginx-gateway-fabric \
  --create-namespace -n nginx-gateway \
  --version 2.9.0 \
  --set nginxGateway.snippets.enable=true
```

The option `nginxGateway.snippets.enable=true` is mandatory. The `/api/` route
uses a `SnippetsFilter` to disable the buffering of uploads.

### 3.4. cert-manager

```bash
helm upgrade --install cert-manager cert-manager \
  --repo https://charts.jetstack.io \
  --namespace cert-manager --create-namespace \
  --version v1.21.1 \
  --set crds.enabled=true \
  --set config.enableGatewayAPI=true
```

## 4. Firewall

Ports that must be open on the server:

| Port  | Protocol | Source                 | Use                                                |
| ----- | -------- | ---------------------- | -------------------------------------------------- |
| 22    | TCP      | Administration network | SSH.                                               |
| 80    | TCP      | Internet               | Certificate validation and redirect to HTTPS.      |
| 443   | TCP      | Internet               | Access to the application.                         |
| 6443  | TCP      | Administration network | Kubernetes API (`kubectl`).                        |
| 8472  | UDP      | Other cluster nodes    | Internal network (Flannel VXLAN). Multi-node only. |
| 10250 | TCP      | Other cluster nodes    | Kubelet. Multi-node only.                          |

Example with `ufw` for a single node:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow from <administration-network> to any port 6443 proto tcp

# Internal k3s networks (pods and services)
sudo ufw allow from 10.42.0.0/16
sudo ufw allow from 10.43.0.0/16

sudo ufw enable
```

Do not open the ports of MongoDB (27017), Redis (6379) or SeaweedFS (8333).
These services are reachable only from inside the cluster.

## 5. Domain and TLS certificate

Skip this section if the cluster already has a shared `Gateway` named `main`
in the `gateway` namespace, with a valid certificate for the domain.

If not, the folder `deploy/k8s/gateway/` contains a complete example:

1. Edit `cluster-issuer.yaml` and set a contact email address.
2. Edit `gateway.yaml` and `certificate.yaml` and set the real domain.
3. Apply the files in this order:

   ```bash
   kubectl apply -f deploy/k8s/gateway/gateway.yaml
   kubectl apply -f deploy/k8s/gateway/cluster-issuer.yaml
   kubectl apply -f deploy/k8s/gateway/certificate.yaml
   ```

4. Make sure that the certificate is issued:

   ```bash
   kubectl -n gateway get certificate
   ```

   The `READY` column must show `True`. This can take one or two minutes.

The example uses the Let's Encrypt HTTP-01 validation, which needs port 80 to
be reachable from the Internet. If the server is not reachable from the
Internet, or if you need a wildcard certificate, use the DNS-01 validation
with your DNS provider.

## 6. Application configuration

### 6.1. Namespace

```bash
kubectl apply -f deploy/k8s/00-namespace.yaml
```

### 6.2. Non-secret variables

Edit `deploy/k8s/01-config.yaml` and replace `pulga.example.com` with the real
domain in the variables `FRONTEND_BASE_URL` and `BACKEND_BASE_URL`.

The worker image has FFmpeg with the encoders `libx264` (software),
`h264_nvenc` (NVIDIA) and `h264_vaapi` (Intel and AMD). At its first
transcoding, the worker tests each hardware encoder with a short encode and
uses the first one that works. If none works, it uses `libx264`. The optional
variable `FFMPEG_ENCODER` selects one encoder without the test. For a GPU, the
pod needs access to the device: see the commented examples in
`deploy/k8s/21-worker.yaml`.

Also set `S3_HLS_BUCKET_PUBLIC_BASE_URL`. It is the public address from which
the players read the HLS files. With the bundled SeaweedFS, it is the domain of
the application plus `/hls`.

```bash
kubectl apply -f deploy/k8s/01-config.yaml
```

### 6.3. Secrets

Secrets are not stored in the repository. The folder `deploy/k8s/secrets/`
contains a template.

```bash
cd deploy/k8s/secrets
cp pulga-secrets.example.yaml pulga-secrets.yaml
```

Edit `pulga-secrets.yaml` and replace all `CHANGE_ME` values:

| Variable                               | Description                                                      |
| -------------------------------------- | ---------------------------------------------------------------- |
| `AUTH_SECRET`                          | Session signing key. Generate it with `openssl rand -base64 32`. |
| `DB_URI`                               | MongoDB address with the user of the application.                |
| `REDIS_PASSWORD` / `REDIS_URL`         | Redis password, and the Redis address with the same password.    |
| `TMDB_API_KEY`                         | TMDB API key.                                                    |
| `S3_UPLOADS_URL`                       | Connection URL of the bucket for the uploaded files.             |
| `S3_HLS_URL`                           | Connection URL of the bucket for the HLS files.                  |
| `OAUTH2_DISCORD_CLIENT_ID` / `_SECRET` | Discord OAuth2 credentials. Optional.                            |
| `OAUTH2_GOOGLE_CLIENT_ID` / `_SECRET`  | Google OAuth2 credentials. Optional.                             |

The same file has the Secret `mongo-auth`: the passwords of the MongoDB
administrator and of the application user, and the key file of the replica
set (`openssl rand -base64 756`). The password in `DB_URI` must be the same as
`MONGO_APP_PASSWORD`.

Each bucket has one connection URL with this format:

```text
http(s)://ACCESS_KEY:SECRET_KEY@HOST[:PORT]/BUCKET?region=REGION&forcePathStyle=true|false
```

Percent-encode these characters in the keys: `/` as `%2F`, `@` as `%40`, `:`
as `%3A`, `#` as `%23`, `?` as `%3F` and `%` as `%25`. The application stops at
start with a message if a URL is not valid.

The same file defines the secret `seaweedfs-s3-config`. The fields
`accessKey` and `secretKey` of the `app` identity must be the same as the
keys in `S3_UPLOADS_URL` and `S3_HLS_URL`.

#### External S3 provider

The two buckets are independent, so one or both can be on an external
provider. For example, keep the uploads on the bundled SeaweedFS and put the
HLS files on a provider with a CDN:

1. Set `S3_HLS_URL` to the connection URL of the external bucket.
2. Set `S3_HLS_BUCKET_PUBLIC_BASE_URL` to the public address of that bucket
   or of its CDN, for example `https://cdn.example.com`.
3. Give the external bucket public read access, and CORS headers that allow
   the domain of the application.
4. Remove the `/hls/` rule from `30-routes.yaml`. It is not necessary.

```bash
kubectl apply -f pulga-secrets.yaml
cd ../../..
```

The file `pulga-secrets.yaml` is excluded from version control.

### 6.4. Access to the image registry

If the images are private, create a secret with a GitHub token that has the
`read:packages` permission:

```bash
kubectl -n pulga create secret docker-registry ghcr-credentials \
  --docker-server=ghcr.io \
  --docker-username=<user> \
  --docker-password=<token>
```

If the images are public, this secret is not necessary.

### 6.5. Application images

The continuous integration pipeline (GitHub Actions) builds and publishes four
images on each change: `frontend`, `backend`, `worker` and `gc`. Each image is
tagged with the commit identifier. The `main` branch also gets the `latest`
tag.

In the files `20-backend.yaml`, `21-worker.yaml`, `22-gc.yaml` and
`23-frontend.yaml`, replace:

- `ghcr.io/example/pulga` with the real path of the repository in the
  registry.
- `CHANGE_ME_COMMIT_SHA` with the identifier of the commit to deploy.

Always use the commit identifier, not the `latest` tag. Each deployment is
then reproducible.

## 7. Deployment

The files are numbered in the order in which you must apply them.

### 7.1. Data services

```bash
kubectl apply -f deploy/k8s/10-mongo.yaml
kubectl apply -f deploy/k8s/11-redis.yaml
kubectl apply -f deploy/k8s/12-seaweedfs.yaml

kubectl -n pulga rollout status statefulset/mongo
kubectl -n pulga rollout status statefulset/redis
kubectl -n pulga rollout status statefulset/seaweedfs
```

### 7.2. MongoDB preparation

The application needs MongoDB to run as a replica set, even with one member.
MongoDB also runs with authentication.

The start script in `10-mongo.yaml` does the preparation automatically. The
first pod starts the replica set and creates the administrator and the user of
the application, with the passwords of the Secret `mongo-auth`. No manual step
is necessary. A pod becomes ready only after the preparation.

```bash
kubectl -n pulga logs mongo-0 | grep -E "^(Replica set|Administrator|Application user|MongoDB)"
```

On the first start, the log must show `Replica set started.`,
`Administrator created.`, `Application user created.` and
`MongoDB is prepared.` On a later start, it shows only the last line.

Manual check, as the administrator:

```bash
kubectl -n pulga exec mongo-0 -- sh -c \
  'mongosh --quiet -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" --eval "rs.status().members[0].stateStr"'
```

The expected result is `PRIMARY`.

The passwords are used only when the database is empty. To change a password
later, change it in MongoDB first (`db.changeUserPassword`), and then in the
Secret.

**More members.** To keep the database available when a node stops, increase
`replicas` of the StatefulSet `mongo` to an odd number, for example 3. Each
new pod adds itself to the replica set, and the scheduler puts the members on
different nodes when it can. Then add every member to `DB_URI`, as the comment
at the top of `10-mongo.yaml` shows, and restart the application. Before you
decrease `replicas`, remove the member with `rs.remove()`.

### 7.3. Application services

```bash
kubectl apply -f deploy/k8s/20-backend.yaml
kubectl apply -f deploy/k8s/21-worker.yaml
kubectl apply -f deploy/k8s/22-gc.yaml
kubectl apply -f deploy/k8s/23-frontend.yaml

kubectl -n pulga rollout status deployment/backend
kubectl -n pulga rollout status deployment/frontend
```

On the first start, the application creates the buckets `uploads` and `hls`
in SeaweedFS.

### 7.4. Public routes

Edit `deploy/k8s/30-routes.yaml` and replace `pulga.example.com` with the real
domain.

```bash
kubectl apply -f deploy/k8s/30-routes.yaml
```

### 7.5. Network policies

MongoDB and Redis have a password. As a second barrier, the network policies
let only the application pods connect to them, and only the Gateway connect to the
backend, the frontend and the `/hls/` route.

The policies allow the Gateway by its namespace: `gateway` and
`nginx-gateway`. If the data plane pods of your Gateway are in another
namespace, change it in the file first.

```bash
kubectl apply -f deploy/k8s/40-network-policies.yaml
```

### 7.6. Transcoding node (optional)

To run the `worker` on one specific node only:

```bash
kubectl label node <node-name> pulga.example.com/transcoding=true
```

Then remove the comment marks from the `nodeSelector` block in
`21-worker.yaml` and apply the file again.

The same file contains a commented example that gives access to the
`/dev/dri` device. This is necessary for hardware acceleration with VAAPI.

## 8. Verification

1. Pod status:

   ```bash
   kubectl -n pulga get pods
   ```

   All pods must show `Running`.

2. Route status:

   ```bash
   kubectl -n pulga get httproute
   kubectl -n pulga describe httproute pulga-api
   ```

   The `Accepted` condition must be `True`.

3. Web application response:

   ```bash
   curl -I https://pulga.example.com/
   ```

   Expected result: `HTTP/2 200` with a valid certificate.

4. API response:

   ```bash
   curl -i https://pulga.example.com/api/movies
   ```

   Expected result: `401`, because the request has no session. A `404` or a
   `502` shows an error in the route or in the backend.

5. Storage protection:

   ```bash
   curl -i -X PUT https://pulga.example.com/hls/test
   ```

   Expected result: status `405`. The request must not reach SeaweedFS.

6. Sign in from the browser with an OAuth2 provider.

### 8.1. First administrator

New users have no permissions. Assign the first administrator manually in the
database, after that user signs in for the first time:

```bash
kubectl -n pulga exec -it mongo-0 -- sh -c \
  'mongosh --quiet -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin \
   "mongodb://localhost:27017/pulga" --eval \
   "db.user.updateOne({ email: \"<user-email>\" }, { \$set: { permissions: 3 } })"'
```

The value `3` is the sum of the `BASIC` and `ADMIN` permissions. Use `15` to
add the `UPLOADER` and `PROCESSOR` permissions.

The session of the user keeps the old permissions. The user must sign out and
sign in again. After this step, the administrator manages all other users
from the application.

## 9. Update procedure

1. Make sure that the continuous integration pipeline completed correctly for
   the commit to deploy.
2. Change the image tag:

   ```bash
   TAG=<commit-identifier>
   REPO=ghcr.io/example/pulga

   kubectl -n pulga set image deployment/backend  backend=$REPO/backend:$TAG
   kubectl -n pulga set image deployment/worker   worker=$REPO/worker:$TAG
   kubectl -n pulga set image deployment/gc       gc=$REPO/gc:$TAG
   kubectl -n pulga set image deployment/frontend frontend=$REPO/frontend:$TAG
   ```

3. Check the result:

   ```bash
   kubectl -n pulga rollout status deployment/backend
   ```

4. Update the tag in the manifests of the repository too, so that they agree
   with the real state of the cluster.

To go back to the previous version:

```bash
kubectl -n pulga rollout undo deployment/backend
```

An update of the `worker` stops the transcodings in progress. Update the
worker when no job is active.

## 10. Backups

The persistent data is in three volumes:

| Volume             | Content                                         |
| ------------------ | ----------------------------------------------- |
| `data-mongo-0`     | Users, movies, uploads and settings.            |
| `data-seaweedfs-0` | Upload parts and HLS segments.                  |
| `data-redis-0`     | Sessions and rooms. This data can be recreated. |

Database backup:

```bash
kubectl -n pulga exec mongo-0 -- mongodump --archive --gzip --db pulga > pulga-$(date +%F).archive.gz
```

With the default k3s storage class (`local-path`), the volumes are on the disk
of the node, in `/var/lib/rancher/k3s/storage/`. To use network storage (for
example, NFS), define a `PersistentVolume` and adapt the
`volumeClaimTemplates` of each `StatefulSet`.

## 11. Troubleshooting

| Symptom                                                                                    | Probable cause                                                                                     | Solution                                                                                                                       |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| The Gateway pod is never ready, with `failed to reload NGINX permission denied` in its log | AppArmor on Ubuntu with kernel 7.0 refuses signals between the processes of a container.           | See the note about AppArmor in section 3.1.                                                                                    |
| Pod in `ImagePullBackOff`                                                                  | Incorrect image tag, or the secret `ghcr-credentials` is missing.                                  | Check the image with `kubectl -n pulga describe pod <pod>` and see section 6.4.                                                |
| `backend` in `CrashLoopBackOff` with an environment validation error                       | A variable is missing in `pulga-config` or in `pulga-secrets`.                                     | Read the log with `kubectl -n pulga logs deployment/backend`.                                                                  |
| `mongo-0` is never ready, or a Prisma error about authentication or `replica set`          | The preparation of MongoDB failed, or `DB_URI` has a different password than `MONGO_APP_PASSWORD`. | Read the log of `mongo-0` (section 7.2) and compare the two values.                                                            |
| S3 `AccessDenied` error in the `backend` or the `worker`                                   | The keys in `pulga-secrets` are different from the keys in `seaweedfs-s3-config`.                  | Correct the secret and restart: `kubectl -n pulga rollout restart statefulset/seaweedfs deployment/backend deployment/worker`. |
| Error `413` during a video upload                                                          | The size limit is not applied to the route.                                                        | Check `kubectl -n pulga describe clientsettingspolicy pulga-api-body`.                                                         |
| The route `pulga-api` is not accepted                                                      | Snippets are not enabled in NGINX Gateway Fabric.                                                  | Install it again with `nginxGateway.snippets.enable=true` (section 3.3).                                                       |
| The sign-in returns to the login page                                                      | The OAuth2 callback address or `BACKEND_BASE_URL` is different from the domain.                    | Check section 2 and `01-config.yaml`.                                                                                          |
| The web loads, but requests go to another address                                          | The `frontend` image was built for a different `VITE_BACKEND_BASE_URL`.                            | Build the image with the correct value (section 12).                                                                           |
| Transcoding is slow, and the log says that an encoder is not usable                        | The pod has no access to the GPU.                                                                  | See the examples in `deploy/k8s/21-worker.yaml`.                                                                               |
| The certificate does not become `READY`                                                    | Port 80 is not reachable, or the DNS record is incorrect.                                          | `kubectl -n gateway describe certificate` and `kubectl get challenges -A`.                                                     |

General diagnostic commands:

```bash
kubectl -n pulga get pods -o wide
kubectl -n pulga describe pod <pod>
kubectl -n pulga logs <pod> --previous
kubectl -n pulga get events --sort-by=.lastTimestamp
kubectl -n nginx-gateway logs deployment/ngf-nginx-gateway-fabric
```

## 12. Known limitations

- **Backend address in the frontend.** The `frontend` image is built for one
  backend address. The build argument `VITE_BACKEND_BASE_URL` is required,
  and the build stops if it is empty. In the CI, set the repository variable
  `VITE_BACKEND_BASE_URL` to the same value as `BACKEND_BASE_URL`. A different
  domain needs a different image.
- **Hardware encoding.** NVENC needs the NVIDIA driver and the NVIDIA
  container runtime on the node. VAAPI needs the render device in the pod.
  The image has the Mesa and Intel VAAPI drivers for amd64. Neither encoder
  was tested when these manifests were written.
- **One member for each data service.** MongoDB, Redis and SeaweedFS run with
  one replica. Availability depends on the node that hosts them. MongoDB can
  run with more members (section 7.2). Redis and SeaweedFS cannot, with
  these manifests.
- **Temporary space of the `worker`.** Transcoding uses the `/tmp` directory
  of the pod (an `emptyDir` volume). The node needs sufficient free space for
  the original file and the generated segments.
