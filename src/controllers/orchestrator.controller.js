const orchestratorService = require("../services/orchestrator.service");

function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
}

// Comprobar que el servicio está en funcionamiento
function getHealth(req, res) {
    sendJson(res, 200, {
        status: "ok",
        service: "orchestrator-service"
    });
}

// Procesar petición de ejecución completa (adquisición + predicción)
async function execute(req, res) {
    try {
        const resultado = await orchestratorService.executeFlow();
        sendJson(res, 201, resultado);
    } catch (error) {
        console.error(error);
        sendJson(res, error.status || 500, {
            error: error.status
                ? error.message
                : "Error al ejecutar la orquestación"
        });
    }
}

module.exports = {
    getHealth,
    execute
};