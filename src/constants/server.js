// Configuración del servidor
// Se puede cambiar la IP según el entorno de desarrollo

const CONFIG = {
  DEV: {
    HOST: "192.168.1.56",
    PORT: "3000",
  },
  EMU: {
    HOST: "192.168.1.56",
    PORT: "3000",
  },
  PROD: {
    HOST: "192.168.31.191",
    PORT: "80",
  }
};

// Seleccionar entorno actual
const ENV = "PROD";

const SERVER = CONFIG[ENV];

export default SERVER;