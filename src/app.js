const orchestratorRoutes = require("./routes/orchestrator.routes");

function app(req, res) {
    orchestratorRoutes(req, res);
}

module.exports = app;