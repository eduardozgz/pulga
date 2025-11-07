#!/usr/bin/env node
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import morgan from "morgan";
import QueryString from "qs";

import { auth } from "@app/auth";

import { env } from "./env";
import { devLatency } from "./middlewares/devLatency";
import { errorHandler } from "./middlewares/errorHandler";
import { errorHandlerPrisma } from "./middlewares/errorHandlerPrisma";
import { errorHandlerZod } from "./middlewares/errorHandlerZod";
import { apiRouter } from "./routers";

const app = express();

app.set("trust proxy", true);

app.use(
  cors({
    origin: [env.FRONTEND_BASE_URL],
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  }),
);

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

app.listen(env.BACKEND_PORT, () => {
  console.log(`🚀 Server running on port ${env.BACKEND_PORT}`);
});
