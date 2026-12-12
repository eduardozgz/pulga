# Deploy PULGA on Kubernetes

The manifests in this folder are a reference. Adapt them to your cluster: the section
[Adapt the manifests](#adapt-the-manifests) lists the usual changes.

For one machine without Kubernetes, use the Docker Compose file
[`deploy/docker/docker-compose.yaml`](../docker/docker-compose.yaml). Its
comments explain how.

Run the commands of this guide from the root of the repository:

```bash
git clone https://github.com/eduardozgz/pulga.git
cd pulga
```

## What the manifests install

Everything runs in the `pulga` namespace.

| Service     | File                | Function                                             |
| ----------- | ------------------- | ---------------------------------------------------- |
| `frontend`  | `23-frontend.yaml`  | The web application, served by NGINX.                |
| `backend`   | `20-backend.yaml`   | REST API, OAuth2 sign-in and WebSocket.              |
| `worker`    | `21-worker.yaml`    | Analysis and transcoding of the videos, with FFmpeg. |
| `gc`        | `22-gc.yaml`        | Daily cleanup of incomplete uploads and old rooms.   |
| `mongo`     | `10-mongo.yaml`     | Database, as a replica set with authentication.      |
| `redis`     | `11-redis.yaml`     | Sessions, room state and job queues.                 |
| `seaweedfs` | `12-seaweedfs.yaml` | Object storage with an S3 API.                       |

One `Gateway` receives the traffic and `30-routes.yaml` routes it by path:

| Path    | Target      | Notes                                          |
| ------- | ----------- | ---------------------------------------------- |
| `/api/` | `backend`   | The prefix is removed. WebSocket, and uploads. |
| `/hls/` | `seaweedfs` | `GET` and `HEAD` only. The transcoded videos.  |
| `/`     | `frontend`  | Everything else.                               |

MongoDB, Redis and SeaweedFS are not published outside the cluster.

## Requirements

The cluster:

- A default storage class.
- A network plugin that enforces `NetworkPolicy`.
- NGINX Gateway Fabric, installed with `nginxGateway.snippets.enable=true`.
  The `/api/` route needs a snippet to send uploads without buffering.
- A `Gateway` with an HTTPS listener and a certificate for your domain. If you
  have none, step 1 creates one, and that example needs cert-manager with the
  Gateway API enabled.

You:

- A domain that points to the cluster, with ports 80 and 443 reachable.
  PULGA needs HTTPS: the upload does not work without it.
- A TMDB API Read Access Token.
- OAuth2 credentials of Discord, of Google, or of both. Register this callback
  address in the provider:

  ```
  https://pulga.example.com/api/auth/callback/<provider>
  ```

In the files, `pulga.example.com` and `CHANGE_ME` are placeholders.

## 1. Gateway and certificate

Skip this step if your cluster has a `Gateway` named `main` in the `gateway`
namespace, with an HTTPS listener named `https` for your domain.

1. In `deploy/k8s/gateway/`, set your email address in `cluster-issuer.yaml`,
   and your domain in `gateway.yaml` and `certificate.yaml`.
2. Apply the three files. `gateway.yaml` goes first, because it creates the
   namespace:

   ```bash
   kubectl apply -f deploy/k8s/gateway/gateway.yaml
   kubectl apply -f deploy/k8s/gateway/cluster-issuer.yaml
   kubectl apply -f deploy/k8s/gateway/certificate.yaml
   ```

3. Wait until the certificate is ready. It takes one or two minutes:

   ```bash
   kubectl -n gateway get certificate
   ```

The example asks Let's Encrypt for the certificate through port 80.

## 2. Settings

**The domain.** Replace `pulga.example.com` with your domain in
`deploy/k8s/01-config.yaml` and in `deploy/k8s/30-routes.yaml`.

**The secrets.** Copy the template and replace every `CHANGE_ME`:

```bash
cp deploy/k8s/secrets/pulga-secrets.example.yaml deploy/k8s/secrets/pulga-secrets.yaml
```

| Value                                             | What to put                                                    |
| ------------------------------------------------- | -------------------------------------------------------------- |
| `AUTH_SECRET`                                     | The output of `openssl rand -base64 32`.                       |
| `MONGO_ROOT_PASSWORD`, `MONGO_APP_PASSWORD`       | Two passwords that you invent.                                 |
| `keyfile` of `mongo-auth`                         | The output of `openssl rand -base64 756`.                      |
| `DB_URI`                                          | Put `MONGO_APP_PASSWORD` in place of `CHANGE_ME`.              |
| `REDIS_PASSWORD`, `REDIS_URL`                     | One password that you invent, the same in both.                |
| `accessKey`, `secretKey` of `seaweedfs-s3-config` | Two keys that you invent, with letters and digits only.        |
| `S3_UPLOADS_URL`, `S3_HLS_URL`                    | Put those two keys in place of `CHANGE_ME:CHANGE_ME`.          |
| `TMDB_API_KEY`                                    | The long API Read Access Token of TMDB, not the short API key. |
| `OAUTH2_DISCORD_*`, `OAUTH2_GOOGLE_*`             | The credentials of each provider.                              |

Delete the two lines of a provider that you do not use. With `CHANGE_ME`, the
login page shows a button that does not work.

`pulga-secrets.yaml` is excluded from version control.

## 3. Apply

In `12-seaweedfs.yaml`, set the size of the volume for your videos. The
default is `100Gi`.

```bash
kubectl apply -f deploy/k8s/00-namespace.yaml
kubectl apply -f deploy/k8s/01-config.yaml
kubectl apply -f deploy/k8s/secrets/pulga-secrets.yaml

kubectl apply -f deploy/k8s/10-mongo.yaml
kubectl apply -f deploy/k8s/11-redis.yaml
kubectl apply -f deploy/k8s/12-seaweedfs.yaml
kubectl -n pulga rollout status statefulset/mongo

kubectl apply -f deploy/k8s/20-backend.yaml
kubectl apply -f deploy/k8s/21-worker.yaml
kubectl apply -f deploy/k8s/22-gc.yaml
kubectl apply -f deploy/k8s/23-frontend.yaml

kubectl apply -f deploy/k8s/30-routes.yaml
kubectl apply -f deploy/k8s/40-network-policies.yaml
```

MongoDB prepares itself on its first start: the replica set, the
administrator and the user of the application. The buckets are created by the
application.

The four application files use the images that this repository publishes, in
`ghcr.io/eduardozgz/pulga`, with the `latest` tag.

## 4. Database indexes

The application does not create its database indexes. Create them now, and
again after an update that changes the database schema:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: pulga-db-push
  namespace: pulga
  labels:
    app: gc
spec:
  restartPolicy: Never
  enableServiceLinks: false
  containers:
    - name: db-push
      image: ghcr.io/eduardozgz/pulga/full:latest
      command: ["pnpm", "db:push"]
      envFrom:
        - configMapRef:
            name: pulga-config
        - secretRef:
            name: pulga-secrets
EOF

kubectl -n pulga logs -f pulga-db-push
kubectl -n pulga delete pod pulga-db-push
```

The image is large, so the first start takes a few minutes. The log must say
that the database is in sync with the Prisma schema.

The label `app: gc` lets the pod pass the network policy of MongoDB.

## 5. First administrator

Open `https://pulga.example.com` and sign in. A new user has no permissions,
so give them to yourself in the database. Open a database shell:

```bash
kubectl -n pulga exec -it mongo-0 -- sh -c \
  'mongosh -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin pulga'
```

Then run this in the shell, with your email address:

```js
db.user.updateOne({ email: "you@example.com" }, { $set: { permissions: 3 } });
```

Sign out and sign in again. From now on, manage the other users in the
application.

## Adapt the manifests

| If you want to                             | Change                                                                                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Use your own `Gateway`                     | In `30-routes.yaml`, the name and namespace of the Gateway, and `sectionName`, the name of its HTTPS listener.                         |
| Use another Gateway API implementation     | `30-routes.yaml` uses `SnippetsFilter` and `ClientSettingsPolicy` of NGINX Gateway Fabric. Replace them with the equivalent of yours.  |
| Have the Gateway pods in another namespace | `40-network-policies.yaml` admits the namespaces `gateway` and `nginx-gateway`.                                                        |
| Serve more than about 2 000 users at once  | Raise `nginx.config.workerConnections` of NGINX Gateway Fabric. Each user takes two connections. With 16384, a test held 15 000 users. |
| Run the worker on one node                 | Label the node and remove the comment marks from `nodeSelector` in `21-worker.yaml`. The file also has `tolerations`.                  |
| Use a GPU                                  | Give the worker pod the device. `21-worker.yaml` has commented examples. `FFMPEG_ENCODER` selects the encoder.                         |
| Run more workers, or more jobs in each one | `replicas` in `21-worker.yaml`, and `WORKER_MAX_TRANSCODING_JOBS_CONCURRENCY` in `01-config.yaml`.                                     |
| Keep the videos on an external S3 provider | Set `S3_HLS_URL` and `S3_HLS_BUCKET_PUBLIC_BASE_URL`, give the bucket public read access and CORS, and remove `/hls/` from the routes. |
| Run MongoDB with more members              | Raise `replicas` in `10-mongo.yaml` to an odd number and add each member to `DB_URI`. The comment at the top of the file shows how.    |
| Keep one version of the application        | Replace `latest` with the identifier of a commit in the four application files.                                                        |
| Serve PULGA under a path, such as `/pulga` | Add the path to the URLs of `01-config.yaml` and to `30-routes.yaml`. The routes to `backend` and `seaweedfs` must remove it.          |

## Update

Restart the services, so that they pull the new images:

```bash
kubectl -n pulga rollout restart deployment/backend deployment/worker deployment/gc deployment/frontend
```

If the update changes the database schema, repeat step 4.

A restart of the worker stops its running jobs. They go back to the queue and
start again from the beginning.

## Backups

| Volume             | Content                                | Back up |
| ------------------ | -------------------------------------- | ------- |
| `data-mongo-0`     | Users, movies and settings.            | Yes     |
| `data-seaweedfs-0` | The uploads and the transcoded videos. | Yes     |
| `data-redis-0`     | Sessions, rooms and waiting jobs.      | No      |

To back up the database:

```bash
kubectl -n pulga exec mongo-0 -- sh -c \
  'mongodump --archive --gzip --db pulga -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin' \
  > pulga-$(date +%F).archive.gz
```

## Troubleshooting

Start with `kubectl -n pulga get pods` and the log of the pod that fails.

| Symptom                                                        | Cause                                                              | Solution                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `backend` restarts with an environment validation error        | A value is missing in `pulga-config` or `pulga-secrets`.           | The log names the value.                                                        |
| `frontend` restarts with `BACKEND_BASE_URL is not set`         | The value is missing in `01-config.yaml`.                          | Set it and apply the file.                                                      |
| `mongo-0` is never ready, or an authentication error           | The password in `DB_URI` is not `MONGO_APP_PASSWORD`.              | Compare the two values. The passwords are read only when the database is empty. |
| S3 `AccessDenied` in the `backend` or the `worker`             | The keys in the S3 URLs are not the keys of `seaweedfs-s3-config`. | Correct the secret and restart `seaweedfs`, `backend`, `worker` and `gc`.       |
| The routes are not accepted, with `NoMatchingParent`           | The Gateway has no listener with the name in `sectionName`.        | Set the name of your HTTPS listener in `30-routes.yaml`.                        |
| The route `pulga-api` is not accepted                          | Snippets are not enabled in NGINX Gateway Fabric.                  | Install it with `nginxGateway.snippets.enable=true`.                            |
| The sign-in returns to the login page                          | The callback address or `BACKEND_BASE_URL` is not your domain.     | Check the provider and `01-config.yaml`.                                        |
| The web loads, but requests go to another address              | `BACKEND_BASE_URL` changed after the `frontend` pod started.       | Restart the `frontend` deployment.                                              |
| The login page has no button                                   | No provider has both of its values.                                | Check the `OAUTH2_*` values in the secret.                                      |
| Transcoding is slow, and the log says an encoder is not usable | The worker pod has no access to the GPU.                           | See the examples in `21-worker.yaml`.                                           |

## Known limitations

- **Hardware encoding.** NVENC needs the NVIDIA driver and the NVIDIA
  container runtime on the node. VAAPI needs the render device in the pod.
  Neither encoder was tested with these manifests.
- **One member for each data service.** MongoDB, Redis and SeaweedFS run with
  one replica. MongoDB can run with more. Redis and SeaweedFS cannot, with
  these manifests.
- **Temporary space of the worker.** Transcoding uses `/tmp` of the pod. The
  node needs free space for the original file and the generated segments.
