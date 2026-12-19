const net = require("net");

const targetHost = "ep-green-mouse-bd0m0n4p.c-8.us-east-2.aws.neon.tech";

const server = net.createServer((clientSocket) => {
  const upstream = net.connect({ host: targetHost, port: 5432, family: 4 });
  clientSocket.pipe(upstream);
  upstream.pipe(clientSocket);

  upstream.on("error", (err) => {
    clientSocket.destroy();
  });
  clientSocket.on("error", (err) => {
    upstream.destroy();
  });
});

const PORT = 5433;
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Neon forwarder active on 127.0.0.1:${PORT} -> ${targetHost}:5432 (IPv4)`);
});
