
const admin = require("firebase-admin");
const cloudinary = require("cloudinary").v2;

module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Metodo no permitido"
    });
  }

  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(
          JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
        )
      });
    }

    const token = req.headers.authorization || "";

    if (!token.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Inicio de sesion requerido"
      });
    }

    let usuario;

    try {
      usuario = await admin.auth().verifyIdToken(
        token.slice(7), true
      );
    } catch {
      return res.status(401).json({
        error: "Sesion invalida"
      });
    }

    if (usuario.uid !== "HupXIR0PJ8Zdl8CtiCQpQfjNyg72") {
      return res.status(403).json({
        error: "Acceso no autorizado"
      });
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });

    await cloudinary.api.ping();

    return res.status(200).json({
      estado: "OK",
      firebase: "Conectado",
      cloudinary: "Conectado"
    });

  } catch (error) {
    return res.status(500).json({
      error: "Error de conexion"
    });
  }
};
