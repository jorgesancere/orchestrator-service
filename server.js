require("dotenv").config();

const http = require("http");
const app = require("./src/app");

const PORT = process.env.PORT || 8080;

const server = http.createServer(app);

server.listen(PORT, () => {
    console.log(`Servidor orchestrator-service en http://localhost:${PORT}`);
});