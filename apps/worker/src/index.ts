#!/usr/bin/env node
import { WorkerService } from "@app/services/worker";

import { performTranscoding } from "./lib/performTranscoding";
import { probeUpload } from "./lib/probeUpload";

await WorkerService.getInstance().setupServer({
  probeUpload,
  performTranscoding,
});
