import { TwinForgeSimulatorService } from './server';

const port = Number(process.env.PORT ?? 4000);
const mqttBrokerUrl = process.env.MQTT_BROKER_URL;

const service = new TwinForgeSimulatorService({ port, mqttBrokerUrl });

service.start().then((boundPort) => {
  console.log(
    `[TwinForge Simulator] Listening on http://127.0.0.1:${boundPort} (WS: /ws, MQTT mode: ${service.mqtt.mode})`
  );
});
