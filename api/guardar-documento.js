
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

    const {
      vehiculoId,
      categoria,
      nombre,
      public_id,
      resource_type
    } = req.body || {};

    const categorias = [
      "foto_vehiculo",
      "poliza",
      "tarjeta_circulacion",
      "identificacion",
      "foto_siniestro",
      "factura",
      "presupuesto",
      "comprobante_pago",
      "otro"
    ];

    if (
      typeof vehiculoId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,150}$/.test(vehiculoId) ||
      !categorias.includes(categoria) ||
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.length > 200 ||
      typeof public_id !== "string" ||
      !/^mi-asistente-asegurado\/[a-f0-9-]{36}$/
        .test(public_id) ||
      !["image", "raw"].includes(resource_type)
    ) {
      return res.status(400).json({
        error: "Datos invalidos"
      });
    }

    const db = admin.firestore();

    const vehiculoRef = db
      .collection("vehiculos")
      .doc(vehiculoId);

    const vehiculo = await vehiculoRef.get();

    if (!vehiculo.exists) {
      return res.status(404).json({
        error: "Vehiculo no encontrado"
      });
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });

    const archivo = await cloudinary.api.resource(
      public_id,
      {
        resource_type,
        type: "authenticated"
      }
    );

    const formatos = [
      "jpg", "jpeg", "png", "webp", "pdf"
    ];

    if (
      archivo.type !== "authenticated" ||
      archivo.public_id !== public_id ||
      archivo.resource_type !== resource_type ||
      !formatos.includes(archivo.format) ||
      !Number.isFinite(archivo.bytes) ||
      archivo.bytes <= 0 ||
      archivo.bytes > 10485760
    ) {
      return res.status(400).json({
        error: "Archivo no permitido"
      });
    }

    const documentoId = public_id.split("/").pop();

    const documentoRef = vehiculoRef
      .collection("documentos")
      .doc(documentoId);

    const registroRef = db
      .collection("documentosRegistrados")
      .doc(documentoId);

    await db.runTransaction(async transaction => {

      const registro = await transaction.get(registroRef);
      const unidad = await transaction.get(vehiculoRef);

      if (!unidad.exists) {
        throw new Error("VEHICULO_NO_EXISTE");
      }

      if (registro.exists) {
        throw new Error("DOCUMENTO_DUPLICADO");
      }

      transaction.create(documentoRef, {
        nombre: nombre.trim(),
        categoria,
        public_id: archivo.public_id,
        resource_type: archivo.resource_type,
        type: archivo.type,
        format: archivo.format,
        bytes: archivo.bytes,
        subidoPor: usuario.uid,
        fecha: admin.firestore.FieldValue.serverTimestamp()
      });

      transaction.create(registroRef, {
        vehiculoId,
        documentoId,
        fecha: admin.firestore.FieldValue.serverTimestamp()
      });

    });

    return res.status(200).json({
      estado: "OK",
      documentoId,
      mensaje: "Documento guardado correctamente"
    });

  } catch (error) {

    if (error.message === "DOCUMENTO_DUPLICADO") {
      return res.status(409).json({
        error: "El documento ya fue registrado"
      });
    }

    return res.status(500).json({
      error: "No fue posible guardar el documento"
    });
  }
};
