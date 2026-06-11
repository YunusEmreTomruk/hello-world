/**
 * MQTT topic constants. Hardware events flow edge→broker→bridge→Supabase;
 * commands flow app→broker→edge.
 */
export const mqttTopics = {
  telemetry: (orgId: string, machineId: string) => `nexomat/${orgId}/${machineId}/telemetry`,
  transaction: (orgId: string, machineId: string) => `nexomat/${orgId}/${machineId}/transaction`,
  anomaly: (orgId: string, machineId: string) => `nexomat/${orgId}/${machineId}/anomaly`,
  sentry: (orgId: string, machineId: string) => `nexomat/${orgId}/${machineId}/sentry`,
  commands: {
    sentry: (orgId: string, machineId: string) =>
      `nexomat/${orgId}/${machineId}/commands/sentry`,
    unlock: (orgId: string, machineId: string) =>
      `nexomat/${orgId}/${machineId}/commands/unlock`,
    planogramSync: (orgId: string, machineId: string) =>
      `nexomat/${orgId}/${machineId}/commands/planogram`,
    einkPrices: (orgId: string, machineId: string) =>
      `nexomat/${orgId}/${machineId}/commands/eink`,
  },
};
