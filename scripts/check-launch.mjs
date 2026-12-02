import 'dotenv/config';
import fs from 'node:fs';import path from 'node:path';
import {launchReadiness} from '../lib/launch-readiness.js';
const report=launchReadiness(process.env,{hasBuild:fs.existsSync('dist/index.html'),hasPersistentKeys:fs.existsSync(path.resolve(process.env.RADAR_DATA_DIR||'.radar-runtime','vapid-keys.json'))});
console.log(JSON.stringify(report,null,2));process.exitCode=report.configurationReady?0:1;
