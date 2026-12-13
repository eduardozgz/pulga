#!/usr/bin/env node
import http from "http";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import morgan from "morgan";
import QueryString from "qs";
import { WebSocketServer } from "ws";

import { auth } from "@app/auth";
import { KnownError } from "@app/common/errors";
import { gatewayRefusedCloseCodes } from "@app/common/schemas/geteway";
import logger from "@app/logger";
import { GatewayService } from "@app/services/gateway";
import { UserService } from "@app/services/user";

import { env } from "./env";
import { devLatency } from "./middlewares/devLatency";
import { errorHandler } from "./middlewares/errorHandler";
import { errorHandlerPrisma } from "./middlewares/errorHandlerPrisma";
import { errorHandlerZod } from "./middlewares/errorHandlerZod";
import { apiRouter } from "./routers";

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.set("trust proxy", true);

app.use(
  cors({
    origin: [new URL(env.FRONTEND_BASE_URL).origin],
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  }),
);

// Before the request log: Kubernetes asks every few seconds.
app.get("/health", (_req, res) => void res.json({ status: "ok" }));

app.use(morgan("short"));

app.all("/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.set("query parser", (str: string) =>
  QueryString.parse(str, {
    parseArrays: true,
    arrayLimit: Infinity,
    allowEmptyArrays: true,
  }),
);

app.use(devLatency);

app.use("/", apiRouter);

app.use(errorHandlerPrisma);
app.use(errorHandlerZod);
app.use(errorHandler);

server.listen(env.BACKEND_PORT, () => {
  console.log(`🚀 Server running on port ${env.BACKEND_PORT}`);
});

UserService.prepareAdminClaimToken()
  .then((token) => {
    if (!token) return;

    logger.warn(
      `No administrator exists. Open this link to become one, and sign in if asked: ${env.BACKEND_BASE_URL}/users/claim-admin?token=${token}`,
    );
  })
  .catch((error) => {
    logger.error("Failed to prepare the admin claim link:", error);
  });

wss.on(
  "connection",
  (socket, req) =>
    void GatewayService.getInstance()
      .onConnection(socket, req)
      .catch((error) => {
        logger.error("Failed to handle WebSocket connection:", error);
        if (
          error instanceof KnownError &&
          gatewayRefusedCloseCodes[error.message]
        ) {
          socket.close(gatewayRefusedCloseCodes[error.message], error.message);
        } else {
          socket.close();
        }
      }),
);

wss.on("error", (err) => {
  logger.error("wss error:", err);
});
