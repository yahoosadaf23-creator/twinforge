import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAwsIotConfigFromEnv } from './mqtt/mqttBridge';
import { TwinForgeSimulatorService } from './server';

try {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  process.loadEnvFile?.(path.resolve(currentDir, '../.env'));
} catch {
  // .env file optional if env vars are supplied externally
}

const port = Number(process.env.PORT ?? 4000);
const awsIot = loadAwsIotConfigFromEnv();
const mqttBrokerUrl = process.env.MQTT_BROKER_URL;

const service = new TwinForgeSimulatorService({
  port,
  mqttOptions: {
    awsIot,
    brokerUrl: mqttBrokerUrl,
  },
});

service.start().then((boundPort) => {
  console.log(
    `[TwinForge Edge Device Client] Listening on http://127.0.0.1:${boundPort} (WS: /ws, MQTT mode: ${service.mqtt.mode})`
  );
});
