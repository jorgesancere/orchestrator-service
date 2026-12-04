const crypto = require("crypto");

const ACQUISITION_URL = process.env.ACQUISITION_URL || "http://localhost:3001";
const PREDICTION_URL = process.env.PREDICTION_URL || "http://localhost:3002";

async function executeFlow() {
    const correlationId = crypto.randomUUID();
    const inicio = performance.now();

    // 1. Solicitar la adquisición y preparación de la muestra
    const acqResponse = await fetch(`${ACQUISITION_URL}/samples`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-correlation-id": correlationId
        }
    });

    if (!acqResponse.ok) {
        const error = new Error(
            `Error en acquisition-service (${acqResponse.status})`
        );
        error.status = 502;
        throw error;
    }

    const sample = await acqResponse.json();

    // 2. Enviar las features al servicio de predicción
    const predResponse = await fetch(`${PREDICTION_URL}/predictions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-correlation-id": correlationId
        },
        body: JSON.stringify({
            features: sample.features,
            meta: {
                dataId: sample.dataId,
                source: "orchestrator-service",
                correlationId
            }
        })
    });

    if (!predResponse.ok) {
        const error = new Error(
            `Error en prediction-service (${predResponse.status})`
        );
        error.status = 502;
        throw error;
    }

    const predictionResult = await predResponse.json();

    const totalLatencyMs = Number(
        (performance.now() - inicio).toFixed(2)
    );

    // 3. Devolver el resultado unificado de la ejecución
    return {
        correlationId,
        dataId: sample.dataId,
        predictionId: predictionResult.predictionId,
        prediction: predictionResult.prediction,
        timestamp: predictionResult.timestamp,
        latencyMs: totalLatencyMs
    };
}

module.exports = {
    executeFlow
};