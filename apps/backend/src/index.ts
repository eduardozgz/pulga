#!/usr/bin/env node
import cookieParser from "cookie-parser";
import express from "express";
import morgan from "morgan";

import { env } from "./env";

const app = express();

// Middleware
app.use(morgan("short"));
app.use(cookieParser(env.SESSION_SECRET));

app.listen(env.BACKEND_PORT, () => {
  console.log(`🚀 Server running on port ${env.BACKEND_PORT}`);
});
