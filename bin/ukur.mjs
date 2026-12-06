#!/usr/bin/env node
import { runUkurCli } from "../dist-cli/cli/main.js";

const exitCode = runUkurCli(process.argv.slice(2));
process.exit(exitCode);
