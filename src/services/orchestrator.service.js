
const crypto = require("crypto");

const ACQUISITION_URL =
    process.env.ACQUISITION_URL || "http://localhost:3001/samples";

const PREDICTION_URL =
    process.env.PREDICTION_URL || "http://localhost:3002/predictions";

const REQUEST_TIMEOUT_MS = 10000;

/**
 * Realiza una petición a otro microservicio.
 * Gestiona errores de conexión, respuestas HTTP y tiempos de espera.
 */
async function requestService(url, options, serviceName) {
    let response;

    try {
        response = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
    } catch (error) {
        const isTimeout =
            error.name === "TimeoutError" ||
            error.name === "AbortError";

        const serviceError = new Error(
            isTimeout
                ? `${serviceName}_TIMEOUT`
                : `${serviceName}_UNAVAILABLE`
        );

        serviceError.status = isTimeout ? 504 : 502;
        throw serviceError;
    }

    if (!response.ok) {
        const error = new Error(
            `${serviceName}_BAD_STATUS:${response.status}`
        );

        error.status = 502;
        throw error;
    }

    try {
        return await response.json();
    } catch (error) {
        const serviceError = new Error(
            `${serviceName}_INVALID_JSON`
        );

        serviceError.status = 502;
        throw serviceError;
    }
}

/**
 * Llama a acquisition-service (POST /samples)
 * y devuelve { dataId, features }.
 */
async function fetchAcquisition(correlationId) {
    const url = ACQUISITION_URL;

    const headers = {
        "Content-Type": "application/json",
        "x-correlation-id": correlationId
    };

    const json = await requestService(
        url,
        {
            method: "POST",
            headers: headers,
            body: JSON.stringify({})
        },
        "ACQUISITION"
    );

    if (!json?.dataId || !Array.isArray(json?.features)) {
        const error = new Error("ACQUISITION_INVALID_RESULT");
        error.status = 502;
        throw error;
    }

    return {
        dataId: json.dataId,
        features: json.features
    };
}

/**
 * Llama a prediction-service (POST /predictions)
 * y devuelve { predictionId, prediction, timestamp }.
 */
async function fetchPrediction(features, meta, correlationId) {
    const url = PREDICTION_URL;

    const headers = {
        "Content-Type": "application/json",
        "x-correlation-id": correlationId
    };

    const body = {
        features: features,
        meta: meta
    };

    const json = await requestService(
        url,
        {
            method: "POST",
            headers: headers,
            body: JSON.stringify(body)
        },
        "PREDICTION"
    );

    if (!json?.predictionId || typeof json?.prediction !== "number") {
        const error = new Error("PREDICTION_INVALID_RESULT");
        error.status = 502;
        throw error;
    }

    return {
        predictionId: json.predictionId,
        prediction: json.prediction,
        timestamp: json.timestamp
    };
}

/**
 * Orquesta el flujo completo: adquisición -> predicción.
 */
async function executeFlow() {
    const correlationId = crypto.randomUUID();
    const inicio = performance.now();

    // 1. Obtener la muestra preparada desde acquisition-service
    const sample = await fetchAcquisition(correlationId);

    // 2. Enviar las features al servicio de predicción
    const predictionResult = await fetchPrediction(
        sample.features,
        {
            dataId: sample.dataId,
            source: "orchestrator-service",
            correlationId: correlationId
        },
        correlationId
    );

    const totalLatencyMs = Number(
        (performance.now() - inicio).toFixed(2)
    );

    // 3. Devolver el resultado unificado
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
    fetchAcquisition,
    fetchPrediction,
    executeFlow
};
