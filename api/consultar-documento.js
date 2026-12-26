
const admin = require("firebase-admin");
const cloudinary = require("cloudinary").v2;

module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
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

    const { vehiculoId, documentoId } = req.body || {};

    const idValido = id =>
      typeof id === "string" &&
      /^[a-zA-Z0-9_-]{1,150}$/.test(id);

    if (!idValido(vehiculoId) ||
        !idValido(documentoId)) {
      return res.status(400).json({
        error: "Identificadores invalidos"
      });
    }

    const db = admin.firestore();

    const vehiculo = await db
      .collection("vehiculos")
      .doc(vehiculoId)
      .get();

    if (!vehiculo.exists) {
      return res.status(404).json({
        error: "Vehiculo no encontrado"
      });
    }

    const documento = await vehiculo.ref
      .collection("documentos")
      .doc(documentoId)
      .get();

    if (!documento.exists) {
      return res.status(404).json({
        error: "Documento no encontrado"
      });
    }

    const datos = documento.data();

    if (
      datos.type !== "authenticated" ||
      typeof datos.public_id !== "string" ||
      !/^mi-asistente-asegurado\/[a-f0-9-]{36}$/
        .test(datos.public_id) ||
      !["image", "raw"].includes(datos.resource_type) ||
      !["jpg", "jpeg", "png", "webp", "pdf"]
        .includes(datos.format)
    ) {
      return res.status(403).json({
        error: "Documento no autorizado"
      });
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });

    const url = cloudinary.utils.private_download_url(
      datos.public_id,
      datos.format,
      {
        resource_type: datos.resource_type,
        type: "authenticated",
        expires_at: Math.floor(Date.now() / 1000) + 300,
        attachment: false
      }
    );

    return res.status(200).json({
      url,
      vigenciaSegundos: 300
    });

  } catch (error) {
    return res.status(500).json({
      error: "No fue posible consultar el documento"
    });
  }
};
